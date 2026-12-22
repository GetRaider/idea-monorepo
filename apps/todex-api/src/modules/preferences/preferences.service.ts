import { Inject, Injectable } from "@nestjs/common";
import {
  DEFAULT_SLEEP_MIN_MINUTES,
  DEFAULT_TIME_FORMAT,
} from "@repo/api/todex";
import type {
  UpdateUserPreferencesBody,
  UserPreferences,
} from "@repo/api/todex";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { DRIZZLE_DB } from "../../db/tokens";
import { userPreferences, workspaceMembers } from "../../db/schema";

@Injectable()
export class PreferencesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async get(userId: string): Promise<UserPreferences> {
    const [row] = await this.db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return toPreferences(row ?? DEFAULTS);
  }

  async update(
    userId: string,
    body: UpdateUserPreferencesBody,
  ): Promise<UserPreferences> {
    const [row] = await this.db
      .insert(userPreferences)
      .values({ userId, ...body })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: body,
      })
      .returning();
    return toPreferences(row ?? { ...DEFAULTS, ...body });
  }

  async isAiEnabledForWorkspace(workspaceId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ userId: workspaceMembers.userId })
      .from(workspaceMembers)
      .innerJoin(
        userPreferences,
        eq(userPreferences.userId, workspaceMembers.userId),
      )
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.role, "owner"),
          eq(userPreferences.aiEnabled, true),
        ),
      )
      .limit(1);
    return row !== undefined;
  }
}

/** Calendar and Counters start on; AI stays off until the user turns it on. */
const DEFAULTS: UserPreferences = {
  calendarEnabled: true,
  countersEnabled: true,
  aiEnabled: false,
  sleepMode: "derived",
  sleepMinMinutes: DEFAULT_SLEEP_MIN_MINUTES,
  timeZone: "UTC",
  timeFormat: DEFAULT_TIME_FORMAT,
};

function toPreferences(row: UserPreferences): UserPreferences {
  return {
    calendarEnabled: row.calendarEnabled,
    countersEnabled: row.countersEnabled,
    aiEnabled: row.aiEnabled,
    sleepMode: row.sleepMode,
    sleepMinMinutes: row.sleepMinMinutes,
    timeZone: row.timeZone,
    timeFormat: row.timeFormat,
  };
}
