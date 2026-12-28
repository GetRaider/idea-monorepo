import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import { DEFAULT_DAY_BOUNDS } from "@repo/api/todex";
import type {
  DayBounds,
  TimeDistribution,
  UpdateTimeDistributionBody,
} from "@repo/api/todex";

import {
  calendarEvents,
  dayBounds,
  spaces,
  timeAllocations,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

@Injectable()
export class TimeDistributionService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async get(workspaceId: string): Promise<TimeDistribution> {
    const [spaceRows, allocationRows, boundRows] = await Promise.all([
      this.db
        .select({ id: spaces.id, tier: spaces.allocationTier })
        .from(spaces)
        .where(eq(spaces.workspaceId, workspaceId))
        .orderBy(asc(spaces.position), asc(spaces.createdAt)),
      this.db
        .select()
        .from(timeAllocations)
        .where(eq(timeAllocations.workspaceId, workspaceId))
        .orderBy(asc(timeAllocations.weekday)),
      this.db
        .select()
        .from(dayBounds)
        .where(eq(dayBounds.workspaceId, workspaceId)),
    ]);
    return {
      spaces: spaceRows.map((space) => ({
        spaceId: space.id,
        tier: space.tier,
        allocations: allocationRows
          .filter((row) => row.spaceId === space.id)
          .map((row) => ({
            weekday: row.weekday,
            minutes: row.minutes,
            minMinutes: row.minMinutes,
            maxMinutes: row.maxMinutes,
          })),
      })),
      dayBounds: WEEKDAYS.map((weekday) => readBounds(weekday, boundRows)),
    };
  }

  /** Replaces the listed Spaces and weekday bounds in one transaction. */
  async update(
    workspaceId: string,
    body: UpdateTimeDistributionBody,
  ): Promise<TimeDistribution> {
    const spaceIds = body.spaces.map((space) => space.spaceId);
    await this.db.transaction(async (tx) => {
      if (spaceIds.length > 0) {
        const owned = await tx
          .select({ id: spaces.id })
          .from(spaces)
          .where(
            and(
              eq(spaces.workspaceId, workspaceId),
              inArray(spaces.id, spaceIds),
            ),
          )
          .for("update");
        if (owned.length !== spaceIds.length)
          throw new NotFoundException("Space");
        await tx
          .delete(timeAllocations)
          .where(
            and(
              eq(timeAllocations.workspaceId, workspaceId),
              inArray(timeAllocations.spaceId, spaceIds),
            ),
          );
      }
      for (const space of body.spaces) {
        await tx
          .update(spaces)
          .set({ allocationTier: space.tier, updatedAt: new Date() })
          .where(
            and(eq(spaces.id, space.spaceId), eq(spaces.workspaceId, workspaceId)),
          );
      }
      const allocations = body.spaces.flatMap((space) =>
        space.allocations.map((allocation) => ({
          id: randomUUID(),
          workspaceId,
          spaceId: space.spaceId,
          ...allocation,
        })),
      );
      if (allocations.length > 0) {
        await tx.insert(timeAllocations).values(allocations);
      }
      await assertAnchors(tx, workspaceId, body.dayBounds);
      for (const bounds of body.dayBounds) {
        const values = {
          defaultStartMinute: bounds.startMinute,
          defaultEndMinute: bounds.endMinute,
          startAnchorEventId: bounds.startAnchorEventId ?? null,
          endAnchorEventId: bounds.endAnchorEventId ?? null,
          executionMinutes: bounds.executionMinutes ?? null,
        };
        await tx
          .insert(dayBounds)
          .values({ workspaceId, weekday: bounds.weekday, ...values })
          .onConflictDoUpdate({
            target: [dayBounds.workspaceId, dayBounds.weekday],
            set: values,
          });
      }
    });
    return this.get(workspaceId);
  }
}

function readBounds(
  weekday: number,
  rows: (typeof dayBounds.$inferSelect)[],
): DayBounds {
  const row = rows.find((entry) => entry.weekday === weekday);
  if (!row) return { weekday, ...DEFAULT_DAY_BOUNDS };
  return {
    weekday,
    startMinute: row.defaultStartMinute,
    endMinute: row.defaultEndMinute,
    ...(row.startAnchorEventId
      ? { startAnchorEventId: row.startAnchorEventId }
      : {}),
    ...(row.endAnchorEventId ? { endAnchorEventId: row.endAnchorEventId } : {}),
    ...(row.executionMinutes ? { executionMinutes: row.executionMinutes } : {}),
  };
}

/** An anchor must be a repeating event (series master) of the workspace. */
async function assertAnchors(
  db: Pick<NodePgDatabase, "select">,
  workspaceId: string,
  rows: DayBounds[],
) {
  const ids = [
    ...new Set(
      rows.flatMap((row) =>
        [row.startAnchorEventId, row.endAnchorEventId].filter(
          (id): id is string => Boolean(id),
        ),
      ),
    ),
  ];
  if (ids.length === 0) return;
  const found = await db
    .select({ id: calendarEvents.id })
    .from(calendarEvents)
    .where(
      and(
        eq(calendarEvents.workspaceId, workspaceId),
        inArray(calendarEvents.id, ids),
        isNull(calendarEvents.seriesEventId),
        isNotNull(calendarEvents.recurrence),
      ),
    );
  if (found.length !== ids.length) {
    throw new BadRequestException(
      "A day can only start or end with a repeating event",
    );
  }
}
