import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  addDaysToDate,
  buildTimeOverview,
  localDayStart,
  plannedIntervals,
  type SpaceInterval,
  type TimeOverview,
  type TimeOverviewQuery,
} from "@repo/api/todex";

import { timeAllocations } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { ExecutionService } from "../execution/execution.service";
import { CalendarEventsService } from "./calendar-events.service";

/** Allocated, planned and actual minutes per Space for a range of local days. */
@Injectable()
export class TimeOverviewService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly events: CalendarEventsService,
    private readonly execution: ExecutionService,
  ) {}

  async overview(
    workspaceId: string,
    query: TimeOverviewQuery,
  ): Promise<TimeOverview> {
    const rangeStart = localDayStart(query.from, query.timeZone);
    const rangeEnd = localDayStart(addDaysToDate(query.to, 1), query.timeZone);
    const range = { from: rangeStart.toISOString(), to: rangeEnd.toISOString() };
    const [events, allocations, calendar] = await Promise.all([
      this.events.list(workspaceId, range),
      this.db
        .select({
          spaceId: timeAllocations.spaceId,
          weekday: timeAllocations.weekday,
          minutes: timeAllocations.minutes,
        })
        .from(timeAllocations)
        .where(eq(timeAllocations.workspaceId, workspaceId)),
      this.execution.calendar(workspaceId, {
        ...range,
        timeZone: query.timeZone,
      }),
    ]);
    const actual: SpaceInterval[] = calendar.sessions.flatMap((session) =>
      session.slices.map((slice) => ({
        spaceId: session.spaceId,
        start: new Date(slice.startedAt),
        end: slice.endedAt ? new Date(slice.endedAt) : null,
      })),
    );
    return buildTimeOverview({
      ...query,
      now: new Date(),
      allocations,
      planned: plannedIntervals(events, rangeStart, rangeEnd),
      actual,
    });
  }
}
