import "reflect-metadata";
import { NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DayBoundsSchema,
  TimeAllocationSchema,
  UpdateTimeDistributionBodySchema,
} from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { spaces } from "../../db/schema";
import { TimeDistributionService } from "./time-distribution.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

describe("time distribution contract", () => {
  it("rejects a floor above the allocation or an allocation above the cap", () => {
    const base = { weekday: 4, minutes: 300, minMinutes: 180, maxMinutes: 360 };
    expect(TimeAllocationSchema.safeParse(base).success).toBe(true);
    expect(
      TimeAllocationSchema.safeParse({ ...base, minMinutes: 301 }).success,
    ).toBe(false);
    expect(
      TimeAllocationSchema.safeParse({ ...base, maxMinutes: 299 }).success,
    ).toBe(false);
  });

  it("lets a day end after midnight but not before it starts", () => {
    expect(
      DayBoundsSchema.safeParse({
        weekday: 4,
        startMinute: 510,
        endMinute: 1530,
      }).success,
    ).toBe(true);
    expect(
      DayBoundsSchema.safeParse({
        weekday: 4,
        startMinute: 600,
        endMinute: 600,
      }).success,
    ).toBe(false);
  });

  it("rejects the same weekday twice for one Space", () => {
    const allocation = {
      weekday: 1,
      minutes: 60,
      minMinutes: 0,
      maxMinutes: 60,
    };
    const parsed = UpdateTimeDistributionBodySchema.safeParse({
      spaces: [
        { spaceId: "s", tier: "p1", allocations: [allocation, allocation] },
      ],
      dayBounds: [],
    });
    expect(parsed.success).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("TimeDistributionService (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let service: TimeDistributionService;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    service = new TimeDistributionService(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("lists every Space untiered with no allocations, and the default day for each weekday", async () => {
    const { workspaceId, spaceIds } = await seed(database, ["Software Growth"]);

    const distribution = await service.get(workspaceId);

    expect(distribution.spaces).toContainEqual({
      spaceId: spaceIds[0],
      tier: null,
      allocations: [],
    });
    expect(distribution.dayBounds).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        startMinute: 510,
        endMinute: 1440,
      })),
    );
  });

  it("replaces the tier and allocations of listed Spaces only", async () => {
    const { workspaceId, spaceIds } = await seed(database, [
      "Software Growth",
      "Side Product",
    ]);
    const [software, side] = spaceIds as [string, string];
    await service.update(workspaceId, {
      spaces: [
        {
          spaceId: side,
          tier: "p2",
          allocations: [
            { weekday: 4, minutes: 180, minMinutes: 60, maxMinutes: 180 },
          ],
        },
      ],
      dayBounds: [],
    });

    const distribution = await service.update(workspaceId, {
      spaces: [
        {
          spaceId: software,
          tier: "p1",
          allocations: [
            { weekday: 1, minutes: 300, minMinutes: 180, maxMinutes: 360 },
            { weekday: 4, minutes: 300, minMinutes: 180, maxMinutes: 360 },
          ],
        },
      ],
      dayBounds: [],
    });

    expect(
      distribution.spaces.find((space) => space.spaceId === software),
    ).toEqual({
      spaceId: software,
      tier: "p1",
      allocations: [
        { weekday: 1, minutes: 300, minMinutes: 180, maxMinutes: 360 },
        { weekday: 4, minutes: 300, minMinutes: 180, maxMinutes: 360 },
      ],
    });
    expect(distribution.spaces.find((space) => space.spaceId === side)).toEqual(
      {
        spaceId: side,
        tier: "p2",
        allocations: [
          { weekday: 4, minutes: 180, minMinutes: 60, maxMinutes: 180 },
        ],
      },
    );
  });

  it("drops weekdays a later update no longer sends", async () => {
    const { workspaceId, spaceIds } = await seed(database, ["Career Growth"]);
    const [career] = spaceIds as [string];
    const allocation = (weekday: number) => ({
      weekday,
      minutes: 60,
      minMinutes: 30,
      maxMinutes: 90,
    });
    await service.update(workspaceId, {
      spaces: [
        {
          spaceId: career,
          tier: "p1",
          allocations: [allocation(1), allocation(2)],
        },
      ],
      dayBounds: [],
    });

    const distribution = await service.update(workspaceId, {
      spaces: [{ spaceId: career, tier: null, allocations: [allocation(2)] }],
      dayBounds: [],
    });

    expect(
      distribution.spaces.find((space) => space.spaceId === career),
    ).toEqual({
      spaceId: career,
      tier: null,
      allocations: [allocation(2)],
    });
  });

  it("changes only the weekday bounds it is sent", async () => {
    const { workspaceId } = await seed(database, []);
    await service.update(workspaceId, {
      spaces: [],
      dayBounds: [{ weekday: 6, startMinute: 600, endMinute: 1500 }],
    });

    const distribution = await service.update(workspaceId, {
      spaces: [],
      dayBounds: [{ weekday: 4, startMinute: 540, endMinute: 1440 }],
    });

    expect(distribution.dayBounds[4]).toEqual({
      weekday: 4,
      startMinute: 540,
      endMinute: 1440,
    });
    expect(distribution.dayBounds[6]).toEqual({
      weekday: 6,
      startMinute: 600,
      endMinute: 1500,
    });
    expect(distribution.dayBounds[0]).toEqual({
      weekday: 0,
      startMinute: 510,
      endMinute: 1440,
    });
  });

  it("saves execution hours per weekday and clears them", async () => {
    const { workspaceId } = await seed(database, []);
    const monday = { weekday: 1, startMinute: 540, endMinute: 1080 };

    const saved = await service.update(workspaceId, {
      spaces: [],
      dayBounds: [{ ...monday, executionMinutes: 300 }],
    });
    expect(saved.dayBounds[1]).toEqual({ ...monday, executionMinutes: 300 });
    expect(saved.dayBounds[2]).not.toHaveProperty("executionMinutes");

    const cleared = await service.update(workspaceId, {
      spaces: [],
      dayBounds: [{ ...monday, executionMinutes: null }],
    });
    expect(cleared.dayBounds[1]).toEqual(monday);
  });

  it("refuses a Space from another workspace and writes nothing", async () => {
    const { workspaceId, spaceIds } = await seed(database, ["Mine"]);
    const { spaceIds: foreign } = await seed(database, ["Theirs"]);
    const [mine] = spaceIds as [string];

    await expect(
      service.update(workspaceId, {
        spaces: [
          { spaceId: mine, tier: "p1", allocations: [] },
          { spaceId: foreign[0]!, tier: "p1", allocations: [] },
        ],
        dayBounds: [{ weekday: 1, startMinute: 600, endMinute: 1400 }],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const distribution = await service.get(workspaceId);
    expect(
      distribution.spaces.find((space) => space.spaceId === mine)?.tier,
    ).toBeNull();
    expect(distribution.dayBounds[1]).toEqual({
      weekday: 1,
      startMinute: 510,
      endMinute: 1440,
    });
  });
});

async function seed(database: NodePgDatabase, names: string[]) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Distribution tester",
    email: `distribution-${userId}@example.com`,
    // A freshly migrated database has no defaults for these columns.
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(
    database,
    userId,
    "Distribution tester",
  );
  if (!member) throw new Error("Workspace seed failed");
  const spaceIds = names.map(() => randomUUID());
  if (names.length > 0) {
    await database.insert(spaces).values(
      names.map((name, index) => ({
        id: spaceIds[index]!,
        workspaceId: member.workspaceId,
        name,
        position: index + 1,
      })),
    );
  }
  return { workspaceId: member.workspaceId, spaceIds };
}
