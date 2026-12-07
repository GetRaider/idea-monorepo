import "reflect-metadata";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CreateCalendarEventBody, TaskRecurrence } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../../test/migrate-test-database";
import { users } from "../../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../../db/ensure-workspace";
import { calendarEvents, spaces } from "../../../db/schema";
import { CalendarEventsService } from "../calendar-events.service";
import { AutoscaleLocksService } from "./autoscale-locks.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

const DAILY: TaskRecurrence = {
  frequency: "daily",
  interval: 1,
  timeZone: "UTC",
  end: { type: "never" },
};

describe.skipIf(!databaseUrl)("autoscale modes and locks (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let locks: AutoscaleLocksService;
  let workspaceId = "";
  let userId = "";
  let spaceId = "";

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
    locks = new AutoscaleLocksService(database);
    ({ workspaceId, userId, spaceId } = await seed(database));
  });

  afterAll(async () => {
    await pool.end();
  });

  function createSeries(body: Partial<CreateCalendarEventBody> = {}) {
    return events.create(workspaceId, userId, {
      title: "Software Growth",
      start: "2026-12-01T11:30:00.000Z",
      end: "2026-12-01T16:00:00.000Z",
      timeZone: "UTC",
      recurrence: DAILY,
      spaceId,
      ...body,
    });
  }

  async function exceptionsOf(masterId: string) {
    return database
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.seriesEventId, masterId));
  }

  it("reads events that were never marked as inheriting (Flexible)", async () => {
    const series = await createSeries();
    expect(series.autoscaleMode).toBeNull();
  });

  it("stores the mode an event is created or edited with", async () => {
    const series = await createSeries({ autoscaleMode: "fixed_length" });
    expect(series.autoscaleMode).toBe("fixed_length");

    const updated = await events.update(workspaceId, userId, series.id, {
      autoscaleMode: "locked",
      scope: "series",
    });
    expect(updated.autoscaleMode).toBe("locked");
  });

  it("locks an occurrence that is dragged to another time", async () => {
    const series = await createSeries();
    const moved = await events.update(workspaceId, userId, series.id, {
      scope: "instance",
      originalStart: "2026-12-03T11:30:00.000Z",
      start: "2026-12-03T12:30:00.000Z",
      end: "2026-12-03T17:00:00.000Z",
    });

    expect(moved.seriesEventId).toBe(series.id);
    expect(moved.autoscaleMode).toBe("locked");
  });

  it("does not lock an occurrence whose time is saved unchanged", async () => {
    const series = await createSeries();
    const renamed = await events.update(workspaceId, userId, series.id, {
      scope: "instance",
      originalStart: "2026-12-04T11:30:00.000Z",
      start: "2026-12-04T11:30:00.000Z",
      end: "2026-12-04T16:00:00.000Z",
      title: "Deep work",
    });

    expect(renamed.autoscaleMode).toBeNull();
  });

  it("locks an already-edited occurrence when it is dragged", async () => {
    const series = await createSeries();
    const renamed = await events.update(workspaceId, userId, series.id, {
      scope: "instance",
      originalStart: "2026-12-05T11:30:00.000Z",
      title: "Deep work",
    });
    expect(renamed.autoscaleMode).toBeNull();

    const dragged = await events.update(workspaceId, userId, renamed.id, {
      scope: "series",
      start: "2026-12-05T13:00:00.000Z",
      end: "2026-12-05T17:30:00.000Z",
    });

    expect(dragged.autoscaleMode).toBe("locked");
    expect(await exceptionsOf(series.id)).toHaveLength(1);
  });

  it("keeps a mode sent with the move instead of locking", async () => {
    const series = await createSeries();
    const moved = await events.update(workspaceId, userId, series.id, {
      scope: "instance",
      originalStart: "2026-12-06T11:30:00.000Z",
      start: "2026-12-06T12:00:00.000Z",
      end: "2026-12-06T16:30:00.000Z",
      autoscaleMode: "flexible",
    });

    expect(moved.autoscaleMode).toBe("flexible");
  });

  it("does not lock a one-off event that is moved", async () => {
    const single = await createSeries({ recurrence: null });
    const moved = await events.update(workspaceId, userId, single.id, {
      scope: "series",
      start: "2026-12-01T12:30:00.000Z",
      end: "2026-12-01T17:00:00.000Z",
    });

    expect(moved.autoscaleMode).toBeNull();
  });

  it("adds, lists and removes locks on a series", async () => {
    const series = await createSeries();
    const occurrence = await locks.create(workspaceId, series.id, {
      fromDate: "2026-12-10",
      untilDate: "2026-12-10",
    });
    const range = await locks.create(workspaceId, series.id, {
      fromDate: "2026-12-20",
      untilDate: null,
    });

    expect(occurrence).toMatchObject({
      eventId: series.id,
      fromDate: "2026-12-10",
      untilDate: "2026-12-10",
    });
    const listed = await locks.list(workspaceId);
    expect(listed.map((lock) => lock.id)).toEqual(
      expect.arrayContaining([occurrence.id, range.id]),
    );

    await locks.remove(workspaceId, occurrence.id);
    expect(
      (await locks.list(workspaceId)).map((lock) => lock.id),
    ).not.toContain(occurrence.id);
  });

  it("refuses a lock on a one-off event or on another workspace's series", async () => {
    const single = await createSeries({ recurrence: null });
    await expect(
      locks.create(workspaceId, single.id, {
        fromDate: "2026-12-10",
        untilDate: null,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const other = await seed(database);
    await expect(
      locks.create(other.workspaceId, (await createSeries()).id, {
        fromDate: "2026-12-10",
        untilDate: null,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("does not remove another workspace's lock", async () => {
    const lock = await locks.create(workspaceId, (await createSeries()).id, {
      fromDate: "2026-12-11",
      untilDate: null,
    });
    const other = await seed(database);

    await expect(
      locks.remove(other.workspaceId, lock.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Autoscale tester",
    email: `autoscale-${userId}@example.com`,
    // A freshly migrated database has no defaults for these columns.
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(
    database,
    userId,
    "Autoscale tester",
  );
  if (!member) throw new Error("Workspace seed failed");
  const spaceId = randomUUID();
  await database
    .insert(spaces)
    .values({
      id: spaceId,
      workspaceId: member.workspaceId,
      name: "Software Growth",
    });
  return { workspaceId: member.workspaceId, userId, spaceId };
}
