import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { CalendarEventsService } from "./calendar-events.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("guest notifications (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let pushed: unknown[] = [];
  let removed: unknown[] = [];

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    events = new CalendarEventsService(
      database,
      {
        pushEvent: async (...args: unknown[]) => void pushed.push(args[3]),
        pushTask: async () => {},
        syncUpcoming: async () => {},
        removeEvent: async (...args: unknown[]) => void removed.push(args[3]),
      } as never,
      { deleteTouching: async () => {} } as never,
    );
  });

  beforeEach(() => {
    pushed = [];
    removed = [];
  });

  afterAll(async () => {
    await pool.end();
  });

  async function meeting() {
    const { workspaceId, userId } = await seed(database);
    const event = await events.create(workspaceId, userId, {
      title: "Planning",
      start: "2030-01-01T10:00:00.000Z",
      end: "2030-01-01T11:00:00.000Z",
      timeZone: "UTC",
    });
    pushed = [];
    return { workspaceId, userId, event };
  }

  it("emails guests about a move only when asked", async () => {
    const { workspaceId, userId, event } = await meeting();

    await events.update(workspaceId, userId, event.id, {
      start: "2030-01-01T12:00:00.000Z",
      end: "2030-01-01T13:00:00.000Z",
    });
    await events.update(workspaceId, userId, event.id, {
      start: "2030-01-01T14:00:00.000Z",
      end: "2030-01-01T15:00:00.000Z",
      notifyGuests: true,
    });

    expect(pushed).toEqual([{ notify: false }, { notify: true }]);
  });

  it("cancels the meeting with the guests when asked", async () => {
    const { workspaceId, userId, event } = await meeting();

    await events.remove(workspaceId, userId, event.id, { notifyGuests: true });

    expect(removed).toEqual([{ notify: true }]);
  });
});

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Guest tester",
    email: `guests-${userId}@example.com`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Guest tester");
  if (!member) throw new Error("Workspace seed failed");
  return { workspaceId: member.workspaceId, userId };
}
