import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { spaces } from "../../db/schema";
import { CalendarEventsService } from "./calendar-events.service";
import { TimeDistributionService } from "./time-distribution.service";
import { TimeOverviewService } from "./time-overview.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("time overview (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let distribution: TimeDistributionService;
  let sessionQueries: { from: string; to: string; timeZone: string }[] = [];

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const noGoogle = {
      pushEvent: async () => {},
      pushTask: async () => {},
      syncUpcoming: async () => {},
      removeEvent: async () => {},
    };
    const noRelations = { deleteTouching: async () => {} };
    events = new CalendarEventsService(
      database,
      noGoogle as never,
      noRelations as never,
    );
    distribution = new TimeDistributionService(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  function overviewWith(
    sessions: {
      spaceId: string;
      slices: { startedAt: string; endedAt: string | null }[];
    }[],
  ) {
    const execution = {
      calendar: async (
        _workspaceId: string,
        query: { from: string; to: string; timeZone: string },
      ) => {
        sessionQueries.push(query);
        return { sessions };
      },
    };
    return new TimeOverviewService(database, events, execution as never);
  }

  it("returns allocated, planned and actual for the PRD default day", async () => {
    const { workspaceId, userId, spaceId } = await seed(database);
    await distribution.update(workspaceId, {
      spaces: [
        {
          spaceId,
          tier: "p1",
          allocations: [
            { weekday: 4, minutes: 300, minMinutes: 180, maxMinutes: 360 },
          ],
        },
      ],
      dayBounds: [],
    });
    await events.create(workspaceId, userId, {
      title: "Software Growth",
      start: "2026-12-01T11:30:00.000Z",
      end: "2026-12-01T16:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      recurrence: {
        frequency: "daily",
        interval: 1,
        timeZone: "UTC",
        end: { type: "never" },
      },
    });
    await events.create(workspaceId, userId, {
      title: "Evening review",
      start: "2026-12-03T19:00:00.000Z",
      end: "2026-12-03T20:00:00.000Z",
      timeZone: "UTC",
      spaceId,
    });
    sessionQueries = [];

    const overview = await overviewWith([
      {
        spaceId,
        slices: [
          {
            startedAt: "2026-12-03T11:30:00.000Z",
            endedAt: "2026-12-03T12:15:00.000Z",
          },
        ],
      },
    ]).overview(workspaceId, {
      from: "2026-12-03",
      to: "2026-12-03",
      timeZone: "UTC",
    });

    expect(overview.days).toEqual([
      {
        date: "2026-12-03",
        weekday: 4,
        spaces: [{ spaceId, allocated: 300, planned: 330, actual: 45 }],
      },
    ]);
    expect(sessionQueries).toEqual([
      {
        from: "2026-12-03T00:00:00.000Z",
        to: "2026-12-04T00:00:00.000Z",
        timeZone: "UTC",
      },
    ]);
  });

  it("does not count another workspace's events or allocations", async () => {
    const mine = await seed(database);
    const other = await seed(database);
    await distribution.update(other.workspaceId, {
      spaces: [
        {
          spaceId: other.spaceId,
          tier: null,
          allocations: [
            { weekday: 4, minutes: 60, minMinutes: 0, maxMinutes: 60 },
          ],
        },
      ],
      dayBounds: [],
    });
    await events.create(other.workspaceId, other.userId, {
      title: "Theirs",
      start: "2026-12-03T09:00:00.000Z",
      end: "2026-12-03T10:00:00.000Z",
      timeZone: "UTC",
      spaceId: other.spaceId,
    });

    const overview = await overviewWith([]).overview(mine.workspaceId, {
      from: "2026-12-03",
      to: "2026-12-03",
      timeZone: "UTC",
    });

    expect(overview.days[0]?.spaces).toEqual([]);
  });
});

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Overview tester",
    email: `overview-${userId}@example.com`,
    // A freshly migrated database has no defaults for these columns.
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(
    database,
    userId,
    "Overview tester",
  );
  if (!member) throw new Error("Workspace seed failed");
  const spaceId = randomUUID();
  await database.insert(spaces).values({
    id: spaceId,
    workspaceId: member.workspaceId,
    name: "Software Growth",
  });
  return { workspaceId: member.workspaceId, userId, spaceId };
}
