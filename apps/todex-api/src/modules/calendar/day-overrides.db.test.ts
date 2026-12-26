import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  expandEventOccurrences,
  UpdateDayOverrideBodySchema,
} from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { CalendarEventsService } from "./calendar-events.service";
import { DayOverridesService } from "./day-overrides.service";
import { TimeDistributionService } from "./time-distribution.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

describe("day override contract", () => {
  it("needs the end after the start and no later than 06:00 next day", () => {
    const parse = (startMinute: number, endMinute: number) =>
      UpdateDayOverrideBodySchema.safeParse({ startMinute, endMinute }).success;

    expect(parse(630, 1440)).toBe(true);
    expect(parse(630, 1530)).toBe(true);
    expect(parse(630, 630)).toBe(false);
    expect(parse(630, 1801)).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("day overrides (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let days: DayOverridesService;
  let distribution: TimeDistributionService;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    days = new DayOverridesService(database);
    distribution = new TimeDistributionService(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("reads the weekday's default bounds until the day is overridden", async () => {
    const workspaceId = await seedWorkspace(database);
    await distribution.update(workspaceId, {
      spaces: [],
      dayBounds: [{ weekday: 4, startMinute: 480, endMinute: 1410 }],
    });

    expect(await days.get(workspaceId, "2026-12-03")).toEqual({
      date: "2026-12-03",
      startMinute: 480,
      endMinute: 1410,
      overridden: false,
    });
    expect(await days.get(workspaceId, "2026-12-04")).toEqual({
      date: "2026-12-04",
      startMinute: 510,
      endMinute: 1440,
      overridden: false,
    });
  });

  it("saves an override for one date and replaces it on the next save", async () => {
    const workspaceId = await seedWorkspace(database);

    await days.update(workspaceId, "2026-12-03", {
      startMinute: 630,
      endMinute: 1440,
    });
    const saved = await days.update(workspaceId, "2026-12-03", {
      startMinute: 690,
      endMinute: 1500,
    });

    expect(saved).toEqual({
      date: "2026-12-03",
      startMinute: 690,
      endMinute: 1500,
      overridden: true,
    });
    expect(await days.get(workspaceId, "2026-12-03")).toEqual(saved);
    expect((await days.get(workspaceId, "2026-12-10")).overridden).toBe(false);
  });

  it("returns to the weekday default when the override is removed", async () => {
    const workspaceId = await seedWorkspace(database);
    await days.update(workspaceId, "2026-12-03", {
      startMinute: 630,
      endMinute: 1440,
    });

    expect(await days.remove(workspaceId, "2026-12-03")).toMatchObject({
      startMinute: 510,
      overridden: false,
    });
  });

  it("keeps each workspace's overrides apart", async () => {
    const mine = await seedWorkspace(database);
    const other = await seedWorkspace(database);
    await days.update(other, "2026-12-03", {
      startMinute: 700,
      endMinute: 1000,
    });

    expect((await days.get(mine, "2026-12-03")).overridden).toBe(false);
  });

  describe("anchored to events", () => {
    const daily = {
      frequency: "daily" as const,
      interval: 1,
      timeZone: "UTC",
      end: { type: "never" as const },
    };

    async function seedAnchors() {
      const { workspaceId, userId } = await seedWorkspaceWithUser(database);
      const noGoogle = { pushEvent: async () => {}, pushTask: async () => {}, removeEvent: async () => {} };
      const events = new CalendarEventsService(
        database,
        noGoogle as never,
        { deleteTouching: async () => {} } as never,
      );
      const wake = await events.create(workspaceId, userId, {
        title: "Wake Up",
        start: "2030-01-01T07:00:00.000Z",
        end: "2030-01-01T07:15:00.000Z",
        timeZone: "UTC",
        recurrence: daily,
      });
      const sleep = await events.create(workspaceId, userId, {
        title: "Sleep",
        start: "2030-01-01T23:30:00.000Z",
        end: "2030-01-02T07:00:00.000Z",
        timeZone: "UTC",
        recurrence: daily,
      });
      await distribution.update(workspaceId, {
        spaces: [],
        dayBounds: [
          {
            weekday: 4,
            startMinute: 480,
            endMinute: 1410,
            startAnchorEventId: wake.id,
            endAnchorEventId: sleep.id,
          },
        ],
      });
      return { workspaceId, userId, events, wake, sleep };
    }

    it("takes the day's start and end from that day's anchor occurrences", async () => {
      const { workspaceId, events, userId, wake } = await seedAnchors();
      // Thursday 2030-01-03: Wake Up moved to 07:45 that day.
      await events.update(workspaceId, userId, wake.id, {
        scope: "instance",
        originalStart: "2030-01-03T07:00:00.000Z",
        start: "2030-01-03T07:45:00.000Z",
        end: "2030-01-03T08:00:00.000Z",
      });

      expect(await days.get(workspaceId, "2030-01-03", "UTC")).toEqual({
        date: "2030-01-03",
        startMinute: 465,
        endMinute: 1410,
        overridden: false,
      });
      expect(
        (await distribution.get(workspaceId)).dayBounds.find(
          (row) => row.weekday === 4,
        ),
      ).toMatchObject({ startAnchorEventId: wake.id });
    });

    it("uses the fixed times without a time zone, and an override over anchors", async () => {
      const { workspaceId } = await seedAnchors();

      expect(await days.get(workspaceId, "2030-01-03")).toMatchObject({
        startMinute: 480,
        endMinute: 1410,
      });
      await days.update(workspaceId, "2030-01-03", {
        startMinute: 600,
        endMinute: 1380,
      });
      expect(await days.get(workspaceId, "2030-01-03", "UTC")).toMatchObject({
        startMinute: 600,
        endMinute: 1380,
        overridden: true,
      });
    });

    it("moves that day's anchor events to a saved start and end", async () => {
      const { workspaceId, userId, events, wake, sleep } = await seedAnchors();
      const movingDays = new DayOverridesService(database, events);

      await movingDays.update(
        workspaceId,
        "2030-01-03",
        { startMinute: 600, endMinute: 1380 },
        { userId, timeZone: "UTC" },
      );

      const rows = await events.list(workspaceId, {
        from: "2030-01-02T00:00:00.000Z",
        to: "2030-01-05T00:00:00.000Z",
      });
      const startsOn = (seriesId: string, day: string) =>
        expandEventOccurrences(
          rows,
          new Date(`${day}T00:00:00.000Z`),
          new Date(new Date(`${day}T00:00:00.000Z`).getTime() + 86_400_000),
        )
          .filter((item) => (item.master?.id ?? item.event.id) === seriesId)
          .map((item) => item.start.toISOString());
      expect(startsOn(wake.id, "2030-01-03")).toEqual(["2030-01-03T10:00:00.000Z"]);
      expect(startsOn(sleep.id, "2030-01-03")).toContain("2030-01-03T23:00:00.000Z");
      // Other days keep their times.
      expect(startsOn(wake.id, "2030-01-04")).toEqual(["2030-01-04T07:00:00.000Z"]);
    });

    it("refuses an anchor that isn't a repeating event of the workspace", async () => {
      const { workspaceId } = await seedAnchors();

      await expect(
        distribution.update(workspaceId, {
          spaces: [],
          dayBounds: [
            {
              weekday: 4,
              startMinute: 480,
              endMinute: 1410,
              startAnchorEventId: randomUUID(),
            },
          ],
        }),
      ).rejects.toThrow(/repeating event/);
    });
  });
});

async function seedWorkspaceWithUser(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Anchor tester",
    email: `anchor-${userId}@example.com`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Anchor tester");
  if (!member) throw new Error("Workspace seed failed");
  return { workspaceId: member.workspaceId, userId };
}

async function seedWorkspace(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Day tester",
    email: `day-${userId}@example.com`,
    // A freshly migrated database has no defaults for these columns.
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Day tester");
  if (!member) throw new Error("Workspace seed failed");
  return member.workspaceId;
}
