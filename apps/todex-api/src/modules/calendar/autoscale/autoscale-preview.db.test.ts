import "reflect-metadata";
import { randomUUID } from "crypto";
import { asc, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RescaleRequestSchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../../test/migrate-test-database";
import { users } from "../../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../../db/ensure-workspace";
import { calendarEvents, spaces } from "../../../db/schema";
import { CalendarEventsService } from "../calendar-events.service";
import { DayOverridesService } from "../day-overrides.service";
import { TimeDistributionService } from "../time-distribution.service";
import { AutoscaleLocksService } from "./autoscale-locks.service";
import { AutoscaleService } from "./autoscale.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

// A Thursday far enough ahead that `now` is before the whole day.
const DATE = "2030-01-03";
const THURSDAY = 4;

describe("rescale request contract", () => {
  it("takes both bounds or neither, with the end after the start", () => {
    const parse = (extra: object) =>
      RescaleRequestSchema.safeParse({ date: DATE, timeZone: "UTC", ...extra })
        .success;

    expect(parse({})).toBe(true);
    expect(parse({ startMinute: 630, endMinute: 1440 })).toBe(true);
    expect(parse({ startMinute: 630 })).toBe(false);
    expect(parse({ startMinute: 900, endMinute: 900 })).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("rescale preview (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let distribution: TimeDistributionService;
  let days: DayOverridesService;
  let autoscale: AutoscaleService;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const noGoogle = { pushEvent: async () => {}, pushTask: async () => {}, removeEvent: async () => {} };
    const noRelations = { deleteTouching: async () => {} };
    events = new CalendarEventsService(
      database,
      noGoogle as never,
      noRelations as never,
    );
    distribution = new TimeDistributionService(database);
    days = new DayOverridesService(database);
    autoscale = new AutoscaleService(
      database,
      events,
      new AutoscaleLocksService(database),
      days,
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  /** Growth (P1, 4:30 flexible from 11:30) and Side (P3, 2:00 flexible from 16:00). */
  async function seedDay() {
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
    await events.create(workspaceId, userId, {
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
    return { workspaceId, growth, side, sideEvent };
  }

  async function eventRows(workspaceId: string) {
    return database
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.workspaceId, workspaceId))
      .orderBy(asc(calendarEvents.id));
  }

  it("changes nothing when the day already fits", async () => {
    const { workspaceId } = await seedDay();

    const preview = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
      startMinute: 690,
      endMinute: 1080,
    });

    expect(preview.changes).toEqual([]);
    expect(preview.deficit).toBeNull();
    expect(preview.dayStart).toBe(`${DATE}T00:00:00.000Z`);
    expect(
      preview.blocks.map((block) => [block.title, block.start, block.end]),
    ).toEqual([
      ["Software Growth", 690, 960],
      ["Side Product", 960, 1080],
    ]);
  });

  it("cuts the P3 Space first when the day ends earlier, writing nothing", async () => {
    const { workspaceId, side, sideEvent } = await seedDay();
    const before = await eventRows(workspaceId);

    const preview = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
      startMinute: 690,
      endMinute: 1020,
    });

    expect(preview.deficit).toBeNull();
    expect(preview.changes).toContainEqual({
      kind: "resized",
      key: sideEvent.id,
      from: { start: 960, end: 1080 },
      to: { start: 960, end: 1020 },
    });
    expect(preview.perSpace.find((row) => row.spaceId === side)).toEqual({
      spaceId: side,
      allocated: 120,
      before: 120,
      after: 60,
    });
    expect(await eventRows(workspaceId)).toEqual(before);
  });

  it("returns a deficit when even the floors don't fit, writing nothing", async () => {
    const { workspaceId } = await seedDay();
    const before = await eventRows(workspaceId);

    const preview = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
      startMinute: 690,
      endMinute: 900,
    });

    expect(preview.deficit).not.toBeNull();
    expect(preview.deficit?.minutes).toBeGreaterThan(0);
    expect(await eventRows(workspaceId)).toEqual(before);
  });

  it("still counts blocks that sit wholly after an earlier end", async () => {
    const { workspaceId, side } = await seedDay();

    const preview = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
      startMinute: 690,
      endMinute: 960,
    });

    expect(preview.blocks.map((block) => block.title)).toContain(
      "Side Product",
    );
    expect(preview.perSpace.find((row) => row.spaceId === side)?.before).toBe(
      120,
    );
    expect(preview.deficit?.bySpace.map((row) => row.spaceId)).toContain(side);
  });

  it("uses the saved bounds for the date and gives the same hash for the same plan", async () => {
    const { workspaceId } = await seedDay();
    await days.update(workspaceId, DATE, { startMinute: 690, endMinute: 1020 });

    const first = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
    });
    const second = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
    });
    const wider = await autoscale.preview(workspaceId, {
      date: DATE,
      timeZone: "UTC",
      startMinute: 690,
      endMinute: 1080,
    });

    expect(first.window).toEqual({ start: 690, end: 1020 });
    expect(second.planHash).toBe(first.planHash);
    expect(wider.planHash).not.toBe(first.planHash);
  });
});

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Rescale tester",
    email: `rescale-${userId}@example.com`,
    // A freshly migrated database has no defaults for these columns.
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Rescale tester");
  if (!member) throw new Error("Workspace seed failed");
  const growth = randomUUID();
  const side = randomUUID();
  await database.insert(spaces).values([
    { id: growth, workspaceId: member.workspaceId, name: "Software Growth" },
    { id: side, workspaceId: member.workspaceId, name: "Side Product" },
  ]);
  return { workspaceId: member.workspaceId, userId, growth, side };
}
