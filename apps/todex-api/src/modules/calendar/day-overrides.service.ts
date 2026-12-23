import { Inject, Injectable, Optional } from "@nestjs/common";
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
import { CalendarEventsService } from "./calendar-events.service";

const MINUTE = 60_000;
const LATEST_END_MINUTE = 1800;

/**
 * Start and end of one local date: its override, else the weekday default.
 * With a time zone, a weekday anchored to events (Wake Up, Sleep) takes that
 * day's occurrence times instead of its fixed ones.
 */
@Injectable()
export class DayOverridesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    @Optional() private readonly events?: CalendarEventsService,
  ) {}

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

  /** The date goes back to its weekday default. */
  async remove(workspaceId: string, date: string, timeZone?: string) {
    await this.db
      .delete(dayOverrides)
      .where(
        and(
          eq(dayOverrides.workspaceId, workspaceId),
          eq(dayOverrides.date, date),
        ),
      );
    return this.get(workspaceId, date, timeZone);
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
    const found = await this.anchorOccurrences(
      workspaceId,
      date,
      timeZone,
      anchors,
    );
    return {
      start: found.start?.minute ?? null,
      end: found.end?.minute ?? null,
    };
  }

  private async anchorOccurrences(
    workspaceId: string,
    date: string,
    timeZone: string,
    anchors: { start: string | null; end: string | null },
  ) {
    const ids = [anchors.start, anchors.end].filter(
      (id): id is string => Boolean(id),
    );
    const dayStart = localDayStart(date, timeZone);
    if (ids.length === 0) return { dayStart, start: null, end: null };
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
    const at = (minute: number) => new Date(dayStart.getTime() + minute * MINUTE);
    const occurrences = expandEventOccurrences(
      rows.map((row) => mapCalendarEvent(row)),
      dayStart,
      at(LATEST_END_MINUTE),
    ).map((occurrence) => ({
      occurrence,
      minute: Math.round(
        (occurrence.start.getTime() - dayStart.getTime()) / MINUTE,
      ),
    }));
    const first = (id: string | null, from: number, to: number) => {
      if (!id) return null;
      return (
        occurrences
          .filter(
            (item) =>
              (item.occurrence.master?.id ?? item.occurrence.event.id) === id &&
              item.minute >= from &&
              item.minute < to,
          )
          .sort((left, right) => left.minute - right.minute)[0] ?? null
      );
    };
    return {
      dayStart,
      start: first(anchors.start, 0, 24 * 60),
      end: first(anchors.end, 12 * 60, LATEST_END_MINUTE + 1),
    };
  }

  /**
   * Moves the date's anchor occurrences (Wake Up, Sleep) to its new start and
   * end, keeping their length, so the calendar matches the day.
   */
  private async moveAnchors(
    workspaceId: string,
    date: string,
    body: UpdateDayOverrideBody,
    move: { userId: string; timeZone: string },
  ) {
    if (!this.events) return;
    const bounds = await this.weekdayBounds(workspaceId, date);
    if (!bounds) return;
    const found = await this.anchorOccurrences(workspaceId, date, move.timeZone, {
      start: bounds.startAnchorEventId,
      end: bounds.endAnchorEventId,
    });
    const targets = [
      { item: found.start, minute: body.startMinute },
      { item: found.end, minute: body.endMinute },
    ];
    for (const { item, minute } of targets) {
      if (!item || item.minute === minute) continue;
      const { occurrence } = item;
      const start = new Date(found.dayStart.getTime() + minute * MINUTE);
      const end = new Date(
        start.getTime() + (occurrence.end.getTime() - occurrence.start.getTime()),
      );
      const times = { start: start.toISOString(), end: end.toISOString() };
      if (occurrence.master && occurrence.originalStart && !occurrence.event.seriesEventId) {
        await this.events.update(workspaceId, move.userId, occurrence.master.id, {
          ...times,
          scope: "instance",
          originalStart: occurrence.originalStart,
        });
      } else {
        await this.events.update(workspaceId, move.userId, occurrence.event.id, {
          ...times,
          scope: "series",
        });
      }
    }
  }

  /**
   * Saves the date's bounds; it doesn't rescale anything. With `move`, that
   * day's anchor events follow the new start and end.
   */
  async update(
    workspaceId: string,
    date: string,
    body: UpdateDayOverrideBody,
    move?: { userId: string; timeZone: string },
  ): Promise<DayForDate> {
    await this.db
      .insert(dayOverrides)
      .values({ workspaceId, date, ...body })
      .onConflictDoUpdate({
        target: [dayOverrides.workspaceId, dayOverrides.date],
        set: body,
      });
    if (move) await this.moveAnchors(workspaceId, date, body, move);
    return { date, ...body, overridden: true };
  }
}
