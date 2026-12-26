import "reflect-metadata";
import { randomUUID } from "crypto";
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
import { CreateTaskBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { EpicsService } from "../epics/epics.service";
import { SpaceFoldersService } from "../folders/space-folders.service";
import { RelationsService } from "../relations/relations.service";
import { SpacesService } from "../spaces/spaces.service";
import { RecurrenceService } from "../tasks/recurrence.service";
import { TasksService } from "../tasks/tasks.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { GoogleCalendarService } from "./google-calendar.service";

/** An in-memory Google calendar: events keyed by id, filtered by the private task property. */
const google = vi.hoisted(() => ({
  events: new Map<string, Record<string, any>>(),
}));

vi.mock("./google-calendar.map", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./google-calendar.map")>();
  return {
    ...actual,
    googleCalendarRequest: async (input: {
      method: string;
      path: string;
      query?: Record<string, string>;
      body?: Record<string, any>;
    }) => {
      const id = /\/events\/([^/]+)$/.exec(input.path)?.[1];
      if (input.method === "get") {
        const taskId = input.query?.privateExtendedProperty?.split("=")[1];
        const items = [...google.events.values()].filter(
          (event) =>
            !taskId ||
            event.extendedProperties?.private?.todexTaskId === taskId,
        );
        return {
          status: 200,
          data: { items, timeZone: "Europe/Kyiv" },
          etag: null,
        };
      }
      if (input.method === "delete") {
        google.events.delete(decodeURIComponent(id!));
        return { status: 204, data: {}, etag: null };
      }
      const key = id ? decodeURIComponent(id) : randomUUID();
      const next = { ...google.events.get(key), ...input.body, id: key };
      google.events.set(key, next);
      return { status: 200, data: next, etag: null };
    },
  };
});

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Google task mirrors (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let tasksService: TasksService;
  let calendar: GoogleCalendarService;
  let workspaceId = "";
  let spaceId = "";
  let userId = "";

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const workspaceService = new WorkspaceService(database);
    const relations = new RelationsService(database);
    const spacesService = new SpacesService(
      database,
      workspaceService,
      new SpaceFoldersService(database, workspaceService),
      relations,
    );
    tasksService = new TasksService(
      database,
      spacesService,
      new EpicsService(database, spacesService, relations),
      relations,
      workspaceService,
      undefined,
      new RecurrenceService(database),
    );
    calendar = new GoogleCalendarService(database);
    const connected = calendar as unknown as Record<string, unknown>;
    connected.status = async () => ({ enabled: true, needsConsent: false });
    connected.googleAccount = async () => ({
      id: "account",
      scope: "calendar",
    });
    connected.accessToken = async () => "token";
    connected.ensureIntegration = async () => ({ calendarId: "primary" });
    userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Mirror tester",
      email: `mirror-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const member = await ensureOwnerWorkspace(
      database,
      userId,
      "Mirror tester",
    );
    if (!member) throw new Error("Workspace seed failed");
    workspaceId = member.workspaceId;
    spaceId = (await spacesService.create(workspaceId, { name: "Personal" }))
      .id;
  });

  beforeEach(() => google.events.clear());

  afterAll(async () => {
    await pool.end();
  });

  function mirrors() {
    return [...google.events.values()].sort((left, right) =>
      String(left.start.dateTime).localeCompare(String(right.start.dateTime)),
    );
  }

  it("adds, moves and deletes one [Task] event per scheduled slot", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Write spec",
        estimation: 60,
        scheduleSlots: [
          {
            startAt: "2030-01-03T09:00:00.000Z",
            endAt: "2030-01-03T10:00:00.000Z",
          },
          {
            startAt: "2030-01-04T09:00:00.000Z",
            endAt: "2030-01-04T10:00:00.000Z",
          },
        ],
      }),
      userId,
    );

    await calendar.pushTask(userId, workspaceId, task.id);
    expect(mirrors().map((event) => event.summary)).toEqual([
      "[Task] Write spec",
      "[Task] Write spec",
    ]);
    expect(mirrors()[0]!.description).toContain(`Key: ${task.taskKey}`);
    expect(mirrors()[0]!.description).toContain("Space: Personal");
    const firstId = mirrors()[0]!.id;

    await tasksService.update(workspaceId, task.id, {
      version: task.version,
      scheduleSlots: [
        {
          startAt: "2030-01-05T09:00:00.000Z",
          endAt: "2030-01-05T11:00:00.000Z",
        },
      ],
    });
    await calendar.pushTask(userId, workspaceId, task.id);
    expect(mirrors()).toHaveLength(1);
    expect(mirrors()[0]!.id).toBe(firstId);
    expect(mirrors()[0]!.start).toMatchObject({
      dateTime: "2030-01-05T09:00:00.000Z",
    });

    await tasksService.remove(workspaceId, task.id, {
      version: task.version + 1,
      transitionId: randomUUID(),
    });
    await calendar.pushTask(userId, workspaceId, task.id);
    expect(mirrors()).toHaveLength(0);
  });

  async function scheduledTask(startAt: string, endAt: string) {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Write spec",
        estimation: 60,
        scheduleSlots: [{ startAt, endAt }],
      }),
      userId,
    );
    await calendar.pushTask(userId, workspaceId, task.id);
    return tasksService.get(workspaceId, task.id);
  }

  function moveInGoogle(start: object, end: object) {
    const event = mirrors()[0]!;
    google.events.set(event.id, { ...event, start, end });
  }

  it("moves the task when its event was moved in Google", async () => {
    const task = await scheduledTask(
      "2030-01-03T09:00:00.000Z",
      "2030-01-03T10:00:00.000Z",
    );
    expect(await calendar.pull(userId, workspaceId)).toEqual({ changed: 0 });

    for (const hour of ["14", "16"]) {
      moveInGoogle(
        { dateTime: `2030-01-04T${hour}:00:00Z` },
        { dateTime: `2030-01-04T${hour}:45:00Z` },
      );
      expect(await calendar.pull(userId, workspaceId)).toEqual({ changed: 1 });
      const moved = await tasksService.get(workspaceId, task.id);
      expect(moved.scheduleSlots).toMatchObject([
        {
          startAt: `2030-01-04T${hour}:00:00.000Z`,
          endAt: `2030-01-04T${hour}:45:00.000Z`,
        },
      ]);
      expect(await calendar.pull(userId, workspaceId)).toEqual({ changed: 0 });
    }
  });

  it("keeps a Google move that was not pulled before the next push", async () => {
    const task = await scheduledTask(
      "2030-01-03T09:00:00.000Z",
      "2030-01-03T10:00:00.000Z",
    );
    moveInGoogle(
      { dateTime: "2030-01-04T14:00:00Z" },
      { dateTime: "2030-01-04T15:00:00Z" },
    );
    await calendar.pushTask(userId, workspaceId, task.id);
    expect(
      (await tasksService.get(workspaceId, task.id)).scheduleSlots,
    ).toMatchObject([{ startAt: "2030-01-04T14:00:00.000Z" }]);
  });

  it("prefers the time set in Todex when both sides moved", async () => {
    const task = await scheduledTask(
      "2030-01-03T09:00:00.000Z",
      "2030-01-03T10:00:00.000Z",
    );
    moveInGoogle(
      { dateTime: "2030-01-04T14:00:00Z" },
      { dateTime: "2030-01-04T15:00:00Z" },
    );
    await tasksService.update(workspaceId, task.id, {
      version: task.version,
      scheduleSlots: [
        {
          id: task.scheduleSlots[0]!.id,
          startAt: "2030-01-06T09:00:00.000Z",
          endAt: "2030-01-06T10:00:00.000Z",
        },
      ],
    });
    await calendar.pull(userId, workspaceId);
    expect(mirrors()[0]!.start).toMatchObject({
      dateTime: "2030-01-06T09:00:00.000Z",
    });
  });

  it("shows a day without a time as an all-day event, both ways", async () => {
    const task = await scheduledTask(
      "2030-01-02T22:00:00.000Z",
      "2030-01-03T22:00:00.000Z",
    );
    expect(mirrors()[0]).toMatchObject({
      start: { date: "2030-01-03", dateTime: null },
      end: { date: "2030-01-04", dateTime: null },
    });
    moveInGoogle({ date: "2030-01-05" }, { date: "2030-01-06" });
    await calendar.pull(userId, workspaceId);
    expect(
      (await tasksService.get(workspaceId, task.id)).scheduleSlots,
    ).toMatchObject([
      {
        startAt: "2030-01-04T22:00:00.000Z",
        endAt: "2030-01-05T22:00:00.000Z",
      },
    ]);
  });
});
