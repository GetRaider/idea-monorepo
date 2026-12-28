import "reflect-metadata";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { calendarEvents } from "../../db/schema";
import { GoogleCalendarService } from "./google-calendar.service";

/** A Google list endpoint that hands out one page of items and records each query. */
const google = vi.hoisted(() => ({
  items: [] as Record<string, unknown>[],
  queries: [] as Record<string, string>[],
}));

vi.mock("./google-calendar.map", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./google-calendar.map")>();
  return {
    ...actual,
    googleCalendarRequest: async (input: {
      query?: Record<string, string>;
    }) => {
      google.queries.push(input.query ?? {});
      const items = google.items;
      google.items = [];
      return {
        status: 200,
        data: { items, nextSyncToken: `token-${google.queries.length}` },
        etag: null,
      };
    },
  };
});

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Google background pull (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let calendar: GoogleCalendarService;
  let workspaceId = "";
  let userId = "";
  let syncToken: string | null = null;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    calendar = new GoogleCalendarService(database);
    const connected = calendar as unknown as Record<string, unknown>;
    connected.status = async () => ({ enabled: true, needsConsent: false });
    connected.googleAccount = async () => ({
      id: "account",
      scope: "calendar",
    });
    connected.accessToken = async () => "token";
    connected.syncUpcoming = async () => {};
    connected.ensureIntegration = async () => ({
      calendarId: "primary",
      syncToken,
    });
    userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Pull tester",
      email: `pull-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const member = await ensureOwnerWorkspace(database, userId, "Pull tester");
    if (!member) throw new Error("Workspace seed failed");
    workspaceId = member.workspaceId;
  });

  beforeEach(() => {
    google.items = [];
    google.queries = [];
  });

  afterAll(async () => {
    await pool.end();
  });

  it("imports changed Google events, skipping task mirrors", async () => {
    const googleId = `g-${randomUUID()}`;
    google.items = [
      {
        id: googleId,
        summary: "Dentist",
        start: { dateTime: "2030-02-01T09:00:00Z", timeZone: "UTC" },
        end: { dateTime: "2030-02-01T10:00:00Z", timeZone: "UTC" },
      },
      {
        id: `g-${randomUUID()}`,
        summary: "[Task] Write spec",
        start: { dateTime: "2030-02-01T11:00:00Z", timeZone: "UTC" },
        end: { dateTime: "2030-02-01T12:00:00Z", timeZone: "UTC" },
        extendedProperties: {
          private: { todexKind: "task", todexTaskId: "t" },
        },
      },
    ];

    expect(await calendar.pull(userId, workspaceId)).toEqual({ changed: 1 });

    const rows = await database
      .select({ title: calendarEvents.title })
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.googleEventId, googleId),
        ),
      );
    expect(rows).toEqual([{ title: "Dentist" }]);
  });

  it("asks Google only for changes since the last sync token", async () => {
    syncToken = "token-previous";
    await calendar.pull(userId, workspaceId);
    expect(google.queries[0]?.syncToken).toBe("token-previous");
  });

  it("runs one pull at a time per user", async () => {
    syncToken = null;
    const [first, second] = await Promise.all([
      calendar.pull(userId, workspaceId),
      calendar.pull(userId, workspaceId),
    ]);
    expect(google.queries).toHaveLength(1);
    expect([first, second]).toContainEqual({ changed: 0 });
  });
});
