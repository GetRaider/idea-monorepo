import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UpdateDayOverrideBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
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

  it("keeps each workspace's overrides apart", async () => {
    const mine = await seedWorkspace(database);
    const other = await seedWorkspace(database);
    await days.update(other, "2026-12-03", {
      startMinute: 700,
      endMinute: 1000,
    });

    expect((await days.get(mine, "2026-12-03")).overridden).toBe(false);
  });
});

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
