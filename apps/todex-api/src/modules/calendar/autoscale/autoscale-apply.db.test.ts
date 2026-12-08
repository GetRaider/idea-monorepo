import "reflect-metadata";
import { ConflictException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { asc, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RescaleRequest } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../../test/migrate-test-database";
import { users } from "../../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../../db/ensure-workspace";
import { autoscalePieces, calendarEvents, spaces } from "../../../db/schema";
import { CalendarEventsService } from "../calendar-events.service";
import { DayOverridesService } from "../day-overrides.service";
import { TimeDistributionService } from "../time-distribution.service";
import { AutoscaleApplyService } from "./autoscale-apply.service";
import { AutoscaleLocksService } from "./autoscale-locks.service";
import { AutoscaleService } from "./autoscale.service";
import type { CalendarPushJob } from "./calendar-push.queue";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

// A Thursday far enough ahead that `now` is before the whole day.
const DATE = "2030-01-03";
const THURSDAY = 4;

describe.skipIf(!databaseUrl)("rescale apply and undo (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let distribution: TimeDistributionService;
  let autoscale: AutoscaleService;
  let apply: AutoscaleApplyService;
  let jobs: CalendarPushJob[];

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const noGoogle = {
      pushEvent: async () => {},
      pushTask: async () => {},
      removeEvent: async () => {},
    };
    const noRelations = { deleteTouching: async () => {} };
    events = new CalendarEventsService(
      database,
      noGoogle as never,
      noRelations as never,
    );
    distribution = new TimeDistributionService(database);
    const days = new DayOverridesService(database);
    autoscale = new AutoscaleService(
      database,
      events,
      new AutoscaleLocksService(database),
      days,
    );
    const queue = {
      enqueue: async (job: CalendarPushJob) => {
        jobs.push(job);
      },
    };
    apply = new AutoscaleApplyService(
      database,
      autoscale,
      queue as never,
      noGoogle as never,
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  /** Growth (P1 series, 11:30-16:00) and Side (P3 one-off, 16:00-18:00), both Flexible. */
  async function seedDay() {
    jobs = [];
    const { workspaceId, userId, growth, side } = await seed(database);
    await distribution.update(workspaceId, {
      spaces: [
        {
          spaceId: growth,
          tier: "p1",
          allocations: [
            {
              weekday: THURSDAY,
              minutes: 300,
              minMinutes: 240,
              maxMinutes: 360,
            },
          ],
        },
        {
          spaceId: side,
          tier: "p3",
          allocations: [
            {
              weekday: THURSDAY,
              minutes: 120,
              minMinutes: 60,
              maxMinutes: 120,
            },
          ],
        },
      ],
      dayBounds: [],
    });
    const series = await events.create(workspaceId, userId, {
      title: "Software Growth",
      start: "2030-01-01T11:30:00.000Z",
      end: "2030-01-01T16:00:00.000Z",
      timeZone: "UTC",
      spaceId: growth,
      recurrence: {
        frequency: "daily",
        interval: 1,
        timeZone: "UTC",
        end: { type: "never" },
      },
    });
    const sideEvent = await events.create(workspaceId, userId, {
      title: "Side Product",
      start: `${DATE}T16:00:00.000Z`,
      end: `${DATE}T18:00:00.000Z`,
      timeZone: "UTC",
      spaceId: side,
    });
    return { workspaceId, userId, series, sideEvent };
  }

  async function eventRows(workspaceId: string) {
    return database
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.workspaceId, workspaceId))
      .orderBy(asc(calendarEvents.id));
  }

  async function previewAndApply(
    workspaceId: string,
    userId: string,
    request: RescaleRequest,
  ) {
    const preview = await autoscale.preview(workspaceId, request);
    const applied = await apply.apply(workspaceId, userId, {
      ...request,
      planHash: preview.planHash,
    });
    return { preview, applied };
  }

  const bounds = (startMinute: number, endMinute: number): RescaleRequest => ({
    date: DATE,
    timeZone: "UTC",
    startMinute,
    endMinute,
  });

  it("refuses a stale plan with 409 and writes nothing", async () => {
    const { workspaceId, userId } = await seedDay();
    const before = await eventRows(workspaceId);

    await expect(
      apply.apply(workspaceId, userId, {
        ...bounds(690, 1020),
        planHash: "0".repeat(64),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(await eventRows(workspaceId)).toEqual(before);
    expect(jobs).toEqual([]);
  });

  it("writes the change, queues one push of the changed ids, and undo restores the exact rows", async () => {
    const { workspaceId, userId, sideEvent } = await seedDay();
    const before = await eventRows(workspaceId);

    const { preview, applied } = await previewAndApply(
      workspaceId,
      userId,
      bounds(690, 1020),
    );

    expect(applied.changes).toEqual(preview.changes);
    const [side] = (await eventRows(workspaceId)).filter(
      (row) => row.id === sideEvent.id,
    );
    expect(side?.endAt.toISOString()).toBe(`${DATE}T17:00:00.000Z`);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.eventIds).toEqual([sideEvent.id]);

    await apply.undo(workspaceId, userId, { date: DATE, timeZone: "UTC" });

    expect(await eventRows(workspaceId)).toEqual(before);
    expect(jobs).toHaveLength(2);
  });

  it("moves a series occurrence through an exception, which undo removes", async () => {
    const { workspaceId, userId, series } = await seedDay();
    const before = await eventRows(workspaceId);

    const { preview } = await previewAndApply(
      workspaceId,
      userId,
      bounds(720, 1080),
    );

    const key = `${series.id}@2030-01-03T11:30:00.000Z`;
    const change = preview.changes.find((row) => row.key === key);
    expect(change?.kind).toMatch(/moved|resized/);
    const exception = (await eventRows(workspaceId)).find(
      (row) => row.seriesEventId === series.id,
    );
    expect(exception?.originalStartAt?.toISOString()).toBe(
      "2030-01-03T11:30:00.000Z",
    );
    expect(exception?.startAt.toISOString()).toBe("2030-01-03T12:00:00.000Z");
    expect(jobs[0]?.eventIds).toContain(exception?.id);

    await apply.undo(workspaceId, userId, { date: DATE, timeZone: "UTC" });

    expect(await eventRows(workspaceId)).toEqual(before);
  });

  it("splits around a locked block into a tracked piece, which undo deletes", async () => {
    const { workspaceId, userId, sideEvent } = await seedDay();
    await events.create(workspaceId, userId, {
      title: "Call",
      start: `${DATE}T16:40:00.000Z`,
      end: `${DATE}T17:00:00.000Z`,
      timeZone: "UTC",
    });
    const before = await eventRows(workspaceId);

    const { preview } = await previewAndApply(
      workspaceId,
      userId,
      bounds(690, 1080),
    );

    const split = preview.changes.find((row) => row.kind === "split");
    expect(split?.key).toBe(sideEvent.id);
    const pieces = await database
      .select()
      .from(autoscalePieces)
      .where(eq(autoscalePieces.workspaceId, workspaceId));
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toMatchObject({
      sourceEventId: sideEvent.id,
      date: DATE,
    });
    const piece = (await eventRows(workspaceId)).find(
      (row) => row.id === pieces[0]?.eventId,
    );
    expect(piece?.title).toBe("Side Product");

    await apply.undo(workspaceId, userId, { date: DATE, timeZone: "UTC" });

    expect(await eventRows(workspaceId)).toEqual(before);
    expect(
      await database
        .select()
        .from(autoscalePieces)
        .where(eq(autoscalePieces.workspaceId, workspaceId)),
    ).toEqual([]);
  });

  it("builds a second apply on the first, and undo only reverts the last one", async () => {
    const { workspaceId, userId } = await seedDay();
    await previewAndApply(workspaceId, userId, bounds(690, 1020));
    const afterFirst = await eventRows(workspaceId);

    const again = await autoscale.preview(workspaceId, bounds(690, 1020));
    expect(again.changes).toEqual([]);
    await previewAndApply(workspaceId, userId, bounds(720, 1020));
    expect(await eventRows(workspaceId)).not.toEqual(afterFirst);

    await apply.undo(workspaceId, userId, { date: DATE, timeZone: "UTC" });

    expect(await eventRows(workspaceId)).toEqual(afterFirst);
  });
});

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Apply tester",
    email: `apply-${userId}@example.com`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Apply tester");
  if (!member) throw new Error("Workspace seed failed");
  const growth = randomUUID();
  const side = randomUUID();
  await database.insert(spaces).values([
    { id: growth, workspaceId: member.workspaceId, name: "Software Growth" },
    { id: side, workspaceId: member.workspaceId, name: "Side Product" },
  ]);
  return { workspaceId: member.workspaceId, userId, growth, side };
}
