import { Inject, Injectable } from "@nestjs/common";
import { DEFAULT_USER_PREFERENCES } from "@repo/api/todex";
import type {
  UpdateUserPreferencesBody,
  UserPreferences,
} from "@repo/api/todex";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { DRIZZLE_DB } from "../../db/tokens";
import { spaces, userPreferences, workspaceMembers } from "../../db/schema";

@Injectable()
export class PreferencesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async get(userId: string): Promise<UserPreferences> {
    const [row] = await this.db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId))
      .limit(1);
    return toPreferences(row ?? DEFAULT_USER_PREFERENCES);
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
    return toPreferences(row ?? { ...DEFAULT_USER_PREFERENCES, ...body });
  }

  /** Where a Task made by an agent goes. The Inbox has none of the sections and epics it named. */
  async routeAgentTask<
    Body extends {
      spaceId: string;
      sectionId?: string | null;
      epicId?: string | null;
    },
  >(workspaceId: string, userId: string, body: Body): Promise<Body> {
    const { agentTaskTarget } = await this.get(userId);
    if (agentTaskTarget === "named") return body;
    const [inbox] = await this.db
      .select({ id: spaces.id })
      .from(spaces)
      .where(and(eq(spaces.workspaceId, workspaceId), eq(spaces.isInbox, true)))
      .limit(1);
    if (!inbox || inbox.id === body.spaceId) return body;
    return {
      ...body,
      spaceId: inbox.id,
      sectionId: undefined,
      epicId: undefined,
    };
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

function toPreferences({
  userId: _userId,
  ...preferences
}: UserPreferences & { userId?: string }): UserPreferences {
  return preferences;
}
