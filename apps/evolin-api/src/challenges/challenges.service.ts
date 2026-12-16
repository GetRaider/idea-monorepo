import { Inject, Injectable } from "@nestjs/common";
import { and, asc, count, eq, sql } from "drizzle-orm";

import {
  CHALLENGE_MEMBER_LIMIT,
  completionRateFromCounts,
  sharedHabitDefinitionSchema,
  type ChallengeDetail,
  type ChallengeSummary,
} from "@repo/evolin-shared";

import { checkInCounts } from "../database/check-in-counts";
import { DATABASE, type Database } from "../database/database.module";
import { challenges, checkIns, habits, users } from "../database/schema";
import { ApiError } from "../http/api-error";

@Injectable()
export class ChallengesService {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async list(userId: string): Promise<ChallengeSummary[]> {
    const rows = await this.summaries(this.database, userId).having(
      sql`count(${habits.id}) < ${CHALLENGE_MEMBER_LIMIT}
          or bool_or(${habits.userId} = ${userId})`,
    );
    return rows.map(({ definition, ...row }) => ({ ...definition, ...row }));
  }

  async detail(userId: string, challengeId: string): Promise<ChallengeDetail> {
    return this.database.transaction(
      async (transaction) => {
        const [row] = await this.summaries(transaction, userId).where(
          eq(challenges.id, challengeId),
        );
        if (!row) throwNotFound();

        const { definition, ...summary } = row;
        if (!summary.myHabitId)
          return { ...definition, ...summary, members: null };

        const members = await transaction
          .select({
            userId: habits.userId,
            displayName: users.displayName,
            ...checkInCounts,
          })
          .from(habits)
          .innerJoin(users, eq(users.id, habits.userId))
          .leftJoin(checkIns, eq(checkIns.habitId, habits.id))
          .where(eq(habits.challengeId, challengeId))
          .groupBy(habits.id, users.displayName)
          .orderBy(asc(users.displayName), asc(habits.id));

        return {
          ...definition,
          ...summary,
          members: members.map(
            ({ userId: memberId, displayName, ...counts }) => ({
              displayName,
              isMe: memberId === userId,
              counts,
              completionRate: completionRateFromCounts(counts),
            }),
          ),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }

  async create(userId: string, habitId: string): Promise<{ id: string }> {
    return this.database.transaction(async (transaction) => {
      const [habit] = await transaction
        .select()
        .from(habits)
        .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
        .for("update");
      if (!habit)
        throw new ApiError(404, "HABIT_NOT_FOUND", "Habit not found.");
      if (habit.challengeId) {
        throw new ApiError(
          409,
          "HABIT_IN_CHALLENGE",
          "This habit is already in a challenge.",
        );
      }

      const id = crypto.randomUUID();
      await transaction.insert(challenges).values({
        id,
        ownerId: userId,
        definition: sharedHabitDefinitionSchema.parse(habit),
      });
      await transaction
        .update(habits)
        .set({ challengeId: id, updatedAt: new Date() })
        .where(eq(habits.id, habitId));
      return { id };
    });
  }

  async join(
    userId: string,
    challengeId: string,
    why: string,
  ): Promise<{ habitId: string }> {
    return this.database.transaction(async (transaction) => {
      const challenge = await this.lockChallenge(transaction, challengeId);
      if (!challenge) throwNotFound();

      const participants = await transaction
        .select({ id: habits.id, userId: habits.userId })
        .from(habits)
        .where(eq(habits.challengeId, challengeId));
      const existing = participants.find(
        (participant) => participant.userId === userId,
      );
      if (existing) return { habitId: existing.id };
      if (participants.length >= CHALLENGE_MEMBER_LIMIT) {
        throw new ApiError(409, "CHALLENGE_FULL", "This challenge is full.");
      }

      const habitId = crypto.randomUUID();
      const { weekdays, ...definition } = challenge.definition;
      await transaction.insert(habits).values({
        ...definition,
        weekdays,
        id: habitId,
        userId,
        challengeId,
        why,
      });
      return { habitId };
    });
  }

  async leave(userId: string, challengeId: string): Promise<void> {
    await this.database.transaction(async (transaction) => {
      if (!(await this.lockChallenge(transaction, challengeId))) return;
      const detached = await transaction
        .update(habits)
        .set({ challengeId: null, updatedAt: new Date() })
        .where(
          and(eq(habits.challengeId, challengeId), eq(habits.userId, userId)),
        )
        .returning({ id: habits.id });
      if (!detached.length) return;

      const [remaining] = await transaction
        .select({ id: habits.id })
        .from(habits)
        .where(eq(habits.challengeId, challengeId))
        .limit(1);
      if (!remaining)
        await transaction
          .delete(challenges)
          .where(eq(challenges.id, challengeId));
    });
  }

  private summaries(executor: ReadExecutor, userId: string) {
    return executor
      .select({
        id: challenges.id,
        definition: challenges.definition,
        authorName: users.displayName,
        memberCount: count(habits.id),
        myHabitId: sql<
          string | null
        >`max(${habits.id}) filter (where ${habits.userId} = ${userId})`,
      })
      .from(challenges)
      .innerJoin(users, eq(users.id, challenges.ownerId))
      .innerJoin(habits, eq(habits.challengeId, challenges.id))
      .groupBy(challenges.id, users.displayName)
      .orderBy(sql`${challenges.createdAt} desc`, asc(challenges.id))
      .$dynamic();
  }

  private async lockChallenge(executor: ReadExecutor, challengeId: string) {
    const [challenge] = await executor
      .select({ definition: challenges.definition })
      .from(challenges)
      .where(eq(challenges.id, challengeId))
      .for("update");
    return challenge;
  }
}

function throwNotFound(): never {
  throw new ApiError(404, "CHALLENGE_NOT_FOUND", "Challenge not found.");
}

type ReadExecutor = Pick<Database, "select">;
