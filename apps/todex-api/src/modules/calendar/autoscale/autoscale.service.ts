import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "crypto";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { localDayStart } from "@repo/api/todex";
import type { RescalePreview, RescaleRequest } from "@repo/api/todex";

import { spaces, timeAllocations } from "../../../db/schema";
import { DRIZZLE_DB } from "../../../db/tokens";
import { CalendarEventsService } from "../calendar-events.service";
import { DayOverridesService } from "../day-overrides.service";
import {
  buildDayInput,
  dayRangeMinutes,
  toEventChanges,
} from "./autoscale-day";
import { rescaleDay } from "./autoscale-engine";
import { AutoscaleLocksService } from "./autoscale-locks.service";

const MINUTE = 60_000;

/** Rescales the rest of one day. Preview only reads; it never writes events. */
@Injectable()
export class AutoscaleService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly events: CalendarEventsService,
    private readonly locks: AutoscaleLocksService,
    private readonly days: DayOverridesService,
  ) {}

  async preview(
    workspaceId: string,
    request: RescaleRequest,
  ): Promise<RescalePreview> {
    const bounds =
      request.startMinute !== undefined && request.endMinute !== undefined
        ? { startMinute: request.startMinute, endMinute: request.endMinute }
        : await this.days.get(workspaceId, request.date, request.timeZone);
    const dayStart = localDayStart(request.date, request.timeZone);
    const rangeEnd = new Date(
      dayStart.getTime() + dayRangeMinutes(bounds) * MINUTE,
    );
    const weekday = new Date(`${request.date}T00:00:00.000Z`).getUTCDay();
    const [events, locks, spaceRows, anchorEventIds] = await Promise.all([
      this.events.list(workspaceId, {
        from: dayStart.toISOString(),
        to: rangeEnd.toISOString(),
      }),
      this.locks.list(workspaceId),
      this.db
        .select({
          spaceId: spaces.id,
          tier: spaces.allocationTier,
          minutes: timeAllocations.minutes,
          minMinutes: timeAllocations.minMinutes,
          maxMinutes: timeAllocations.maxMinutes,
        })
        .from(spaces)
        .leftJoin(
          timeAllocations,
          and(
            eq(timeAllocations.spaceId, spaces.id),
            eq(timeAllocations.weekday, weekday),
          ),
        )
        .where(eq(spaces.workspaceId, workspaceId)),
      this.days.anchorEventIds(workspaceId, request.date),
    ]);
    const day = buildDayInput({
      date: request.date,
      timeZone: request.timeZone,
      bounds,
      now: new Date(),
      events,
      locks,
      anchorEventIds,
      spaces: spaceRows.map((row) => ({
        spaceId: row.spaceId,
        tier: row.tier,
        allocation:
          row.minutes === null
            ? null
            : {
                minutes: row.minutes,
                minMinutes: row.minMinutes ?? 0,
                maxMinutes: row.maxMinutes ?? row.minutes,
              },
      })),
    });
    const result = rescaleDay(day.engine);
    return {
      date: request.date,
      timeZone: request.timeZone,
      dayStart: day.dayStart.toISOString(),
      window: day.engine.window,
      planHash: planHash(day.engine),
      blocks: day.blocks,
      changes: toEventChanges(result.changes, day.buffers),
      perSpace: result.perSpace,
      deficit: result.deficit,
    };
  }
}

/** Hash of what the plan depends on except `now`, so a preview and its apply match. */
function planHash(engine: ReturnType<typeof buildDayInput>["engine"]) {
  const { blocks, spaces: spaceRows, window } = engine;
  return createHash("sha256")
    .update(JSON.stringify({ blocks, spaces: spaceRows, window }))
    .digest("hex");
}
