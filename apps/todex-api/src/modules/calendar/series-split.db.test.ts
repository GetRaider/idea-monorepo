import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { expandEventOccurrences } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { CalendarEventsService } from "./calendar-events.service";

const databaseUrl =
  process.env.TODEX_TEST_DATABASE_URL ?? process.env.COUNTERS_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)(
  "edit this and following events (database)",
  () => {
    let pool: Pool;
    let events: CalendarEventsService;
    let database: NodePgDatabase;

    beforeAll(async () => {
      pool = new Pool({ connectionString: databaseUrl });
      database = drizzle(pool);
      await migrateTestDatabase(pool);
      events = new CalendarEventsService(
        database,
        { pushEvent: async () => {}, pushTask: async () => {}, removeEvent: async () => {} } as never,
        { deleteTouching: async () => {} } as never,
      );
    });

    afterAll(async () => {
      await pool.end();
    });

    async function series(
      end: { type: "never" } | { type: "count"; count: number },
    ) {
      const { workspaceId, userId } = await seed(database);
      const master = await events.create(workspaceId, userId, {
        title: "Software Growth",
        start: "2030-01-01T11:30:00.000Z",
        end: "2030-01-01T16:00:00.000Z",
        timeZone: "UTC",
        recurrence: { frequency: "daily", interval: 1, timeZone: "UTC", end },
      });
      return { workspaceId, userId, master };
    }

    async function startsBetween(
      workspaceId: string,
      from: string,
      to: string,
    ) {
      const rows = await events.list(workspaceId, { from, to });
      return expandEventOccurrences(rows, new Date(from), new Date(to)).map(
        (occurrence) => [
          occurrence.event.title,
          occurrence.start.toISOString(),
        ],
      );
    }

    it("ends the series the day before and starts a new one with the change", async () => {
      const { workspaceId, userId, master } = await series({ type: "never" });
      // An edited occurrence after the split belonged to the old series.
      await events.update(workspaceId, userId, master.id, {
        scope: "instance",
        originalStart: "2030-01-04T11:30:00.000Z",
        title: "Moved",
      });

      const next = await events.update(workspaceId, userId, master.id, {
        scope: "following",
        originalStart: "2030-01-03T11:30:00.000Z",
        start: "2030-01-03T12:00:00.000Z",
        end: "2030-01-03T16:30:00.000Z",
      });

      expect(next.id).not.toBe(master.id);
      expect(next.recurrence?.end).toEqual({ type: "never" });
      expect(
        (await events.get(workspaceId, master.id)).recurrence?.end,
      ).toEqual({
        type: "until",
        until: "2030-01-02",
      });
      expect(
        await startsBetween(
          workspaceId,
          "2030-01-01T00:00:00.000Z",
          "2030-01-05T00:00:00.000Z",
        ),
      ).toEqual([
        ["Software Growth", "2030-01-01T11:30:00.000Z"],
        ["Software Growth", "2030-01-02T11:30:00.000Z"],
        ["Software Growth", "2030-01-03T12:00:00.000Z"],
        ["Software Growth", "2030-01-04T12:00:00.000Z"],
      ]);
    });

    it("keeps the remaining count on the new series", async () => {
      const { workspaceId, userId, master } = await series({
        type: "count",
        count: 5,
      });

      const next = await events.update(workspaceId, userId, master.id, {
        scope: "following",
        originalStart: "2030-01-03T11:30:00.000Z",
        title: "Renamed",
      });

      expect(next.recurrence?.end).toEqual({ type: "count", count: 3 });
      expect(next.start).toBe("2030-01-03T11:30:00.000Z");
      expect(next.title).toBe("Renamed");
    });
  },
);

async function seed(database: NodePgDatabase) {
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Split tester",
    email: `split-${userId}@example.com`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Split tester");
  if (!member) throw new Error("Workspace seed failed");
  return { workspaceId: member.workspaceId, userId };
}
