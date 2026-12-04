import { Inject, Injectable } from "@nestjs/common";
import { and, eq, inArray, or } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  DEFAULT_DAY_BOUNDS,
  expandEventOccurrences,
  localDayStart,
} from "@repo/api/todex";
import type { DayForDate, UpdateDayOverrideBody } from "@repo/api/todex";

import { mapCalendarEvent } from "../../db/mappers";
import { calendarEvents, dayBounds, dayOverrides } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

const MINUTE = 60_000;
const LATEST_END_MINUTE = 1800;

/**
 * Start and end of one local date: its override, else the weekday default.
 * With a time zone, a weekday anchored to events (Wake Up, Sleep) takes that
 * day's occurrence times instead of its fixed ones.
 */
@Injectable()
export class DayOverridesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async get(
    workspaceId: string,
    date: string,
    timeZone?: string,
  ): Promise<DayForDate> {
    const [override] = await this.db
      .select()
      .from(dayOverrides)
      .where(
        and(eq(dayOverrides.workspaceId, workspaceId), eq(dayOverrides.date, date)),
      );
    if (override) {
      return {
        date,
        startMinute: override.startMinute,
        endMinute: override.endMinute,
        overridden: true,
      };
    }
    const bounds = await this.weekdayBounds(workspaceId, date);
    const fixed = {
      startMinute: bounds?.defaultStartMinute ?? DEFAULT_DAY_BOUNDS.startMinute,
      endMinute: bounds?.defaultEndMinute ?? DEFAULT_DAY_BOUNDS.endMinute,
    };
    const anchored =
      timeZone && bounds
        ? await this.anchoredMinutes(workspaceId, date, timeZone, {
            start: bounds.startAnchorEventId,
            end: bounds.endAnchorEventId,
          })
        : { start: null, end: null };
    const startMinute = anchored.start ?? fixed.startMinute;
    const endMinute = anchored.end ?? fixed.endMinute;
    return {
      date,
      ...(endMinute > startMinute ? { startMinute, endMinute } : fixed),
      overridden: false,
    };
  }

  /** The weekday's anchor events, which the rescale always keeps Locked. */
  async anchorEventIds(workspaceId: string, date: string) {
    const bounds = await this.weekdayBounds(workspaceId, date);
    return [bounds?.startAnchorEventId, bounds?.endAnchorEventId].filter(
      (id): id is string => Boolean(id),
    );
  }

  private async weekdayBounds(workspaceId: string, date: string) {
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const [bounds] = await this.db
      .select()
      .from(dayBounds)
      .where(
        and(eq(dayBounds.workspaceId, workspaceId), eq(dayBounds.weekday, weekday)),
      );
    return bounds;
  }

  /**
   * Minutes from local midnight of the start anchor's occurrence that day and
   * of the end anchor's occurrence that night (from noon to 06:00 next day).
   */
  private async anchoredMinutes(
    workspaceId: string,
    date: string,
    timeZone: string,
    anchors: { start: string | null; end: string | null },
  ) {
    const ids = [anchors.start, anchors.end].filter(
      (id): id is string => Boolean(id),
    );
    if (ids.length === 0) return { start: null, end: null };
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          or(
            inArray(calendarEvents.id, ids),
            inArray(calendarEvents.seriesEventId, ids),
          ),
        ),
      );
    const dayStart = localDayStart(date, timeZone);
    const at = (minute: number) => new Date(dayStart.getTime() + minute * MINUTE);
    const occurrences = expandEventOccurrences(
      rows.map(mapCalendarEvent),
      dayStart,
      at(LATEST_END_MINUTE),
    );
    const firstStart = (id: string | null, from: number, to: number) => {
      if (!id) return null;
      const minutes = occurrences
        .filter((occurrence) => (occurrence.master?.id ?? occurrence.event.id) === id)
        .map((occurrence) =>
          Math.round((occurrence.start.getTime() - dayStart.getTime()) / MINUTE),
        )
        .filter((minute) => minute >= from && minute < to)
        .sort((left, right) => left - right);
      return minutes[0] ?? null;
    };
    return {
      start: firstStart(anchors.start, 0, 24 * 60),
      end: firstStart(anchors.end, 12 * 60, LATEST_END_MINUTE + 1),
    };
  }

  /** Saves the date's bounds; it doesn't rescale anything. */
  async update(
    workspaceId: string,
    date: string,
    body: UpdateDayOverrideBody,
  ): Promise<DayForDate> {
    await this.db
      .insert(dayOverrides)
      .values({ workspaceId, date, ...body })
      .onConflictDoUpdate({
        target: [dayOverrides.workspaceId, dayOverrides.date],
        set: body,
      });
    return { date, ...body, overridden: true };
  }
}
