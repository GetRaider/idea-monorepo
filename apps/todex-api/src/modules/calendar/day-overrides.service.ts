import { Inject, Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { DEFAULT_DAY_BOUNDS } from "@repo/api/todex";
import type { DayForDate, UpdateDayOverrideBody } from "@repo/api/todex";

import { dayBounds, dayOverrides } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

/** Start and end of one local date: its override, else the weekday default. */
@Injectable()
export class DayOverridesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async get(workspaceId: string, date: string): Promise<DayForDate> {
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
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    const [bounds] = await this.db
      .select()
      .from(dayBounds)
      .where(
        and(eq(dayBounds.workspaceId, workspaceId), eq(dayBounds.weekday, weekday)),
      );
    return {
      date,
      startMinute: bounds?.defaultStartMinute ?? DEFAULT_DAY_BOUNDS.startMinute,
      endMinute: bounds?.defaultEndMinute ?? DEFAULT_DAY_BOUNDS.endMinute,
      overridden: false,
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
