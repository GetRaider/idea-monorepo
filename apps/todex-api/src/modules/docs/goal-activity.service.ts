import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  DocType,
  GoalActivitySchema,
  GoalCommentSchema,
} from "@repo/api/todex";
import type { GoalActivity, GoalComment } from "@repo/api/todex";

import { docs, goalActivity } from "../../db/schema";
import type { GoalActivityRow } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

/** Comments on a goal and the history of its status, deadline and period. */
@Injectable()
export class GoalActivityService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async list(workspaceId: string, goalId: string): Promise<GoalActivity[]> {
    const goal = await this.requireGoal(workspaceId, goalId);
    const rows = await this.db
      .select()
      .from(goalActivity)
      .where(eq(goalActivity.goalId, goalId))
      .orderBy(desc(goalActivity.createdAt));
    return [
      ...rows.map((row) => GoalActivitySchema.parse(wireEntry(row))),
      {
        kind: "created",
        id: goalId,
        createdAt: goal.createdAt.toISOString(),
      },
    ];
  }

  async comment(
    workspaceId: string,
    goalId: string,
    text: string,
  ): Promise<GoalComment> {
    await this.requireGoal(workspaceId, goalId);
    const [row] = await this.db
      .insert(goalActivity)
      .values({ id: randomUUID(), goalId, kind: "comment", text })
      .returning();
    return GoalCommentSchema.parse(wireEntry(row!));
  }

  async removeComment(workspaceId: string, goalId: string, commentId: string) {
    await this.requireGoal(workspaceId, goalId);
    const removed = await this.db
      .delete(goalActivity)
      .where(
        and(
          eq(goalActivity.id, commentId),
          eq(goalActivity.goalId, goalId),
          eq(goalActivity.kind, "comment"),
        ),
      )
      .returning({ id: goalActivity.id });
    if (removed.length === 0) throw new NotFoundException("No such comment");
  }

  private async requireGoal(workspaceId: string, goalId: string) {
    const [goal] = await this.db
      .select({ createdAt: docs.createdAt })
      .from(docs)
      .where(
        and(
          eq(docs.id, goalId),
          eq(docs.workspaceId, workspaceId),
          eq(docs.type, DocType.GOAL),
        ),
      )
      .limit(1);
    if (!goal) throw new NotFoundException("No such goal");
    return goal;
  }
}

function wireEntry(row: GoalActivityRow) {
  return {
    id: row.id,
    kind: row.kind,
    text: row.text,
    from: row.fromValue,
    to: row.toValue,
    createdAt: row.createdAt.toISOString(),
  };
}
