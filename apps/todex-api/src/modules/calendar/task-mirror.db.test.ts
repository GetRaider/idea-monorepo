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
import { CreateTaskBodySchema, type UpdateTaskBody } from "@repo/api/todex";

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
import { CalendarEventsService } from "./calendar-events.service";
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
        const [name, value] =
          input.query?.privateExtendedProperty?.split("=") ?? [];
        const items = [...google.events.values()].filter(
          (event) =>
            !name || event.extendedProperties?.private?.[name] === value,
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
      const current = google.events.get(key);
      const next = {
        ...current,
        // As JSON: a field left undefined is not sent.
        ...JSON.parse(JSON.stringify(input.body ?? {})),
        id: key,
        // Google merges these on a patch.
        extendedProperties: {
          private: {
            ...current?.extendedProperties?.private,
            ...input.body?.extendedProperties?.private,
          },
        },
      };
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
  let recurrence: RecurrenceService;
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
    recurrence = new RecurrenceService(database);
    tasksService = new TasksService(
      database,
      spacesService,
      new EpicsService(database, spacesService, relations),
      relations,
      workspaceService,
      undefined,
      recurrence,
    );
    calendar = new GoogleCalendarService(database);
    const connected = calendar as unknown as Record<string, unknown>;
    connected.status = async () => ({ enabled: true, needsConsent: false });
    connected.googleAccount = async () => ({
      id: "account",
      scope: "calendar",
    });
    connected.accessToken = async () => "token";
    connected.selfEmail = async () => "me@example.com";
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
    spaceId = (
      await spacesService.create(workspaceId, {
        name: "Personal",
        color: "#93B7CC",
      })
    ).id;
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

  function mirroredTaskIds() {
    return mirrors().map(
      (event) => event.extendedProperties.private.todexTaskId,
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
    expect(mirrors()[0]!.colorId).toBe("7");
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

  describe("clearing the schedule of a repeating task", () => {
    /** Two open occurrences, 3 and 4 January, both in Google. */
    async function twoOccurrences() {
      const created = await tasksService.create(
        workspaceId,
        CreateTaskBodySchema.parse({
          spaceId,
          summary: "Stand-up",
          estimation: 60,
          scheduleSlots: [
            {
              startAt: "2030-01-03T09:00:00.000Z",
              endAt: "2030-01-03T10:00:00.000Z",
            },
          ],
          recurrence: {
            frequency: "daily",
            interval: 1,
            timeZone: "UTC",
            end: { type: "never" },
          },
        }),
        userId,
      );
      const first = await tasksService.get(workspaceId, created.id);
      await recurrence.materializeNext(
        first.seriesId!,
        new Date("2030-01-03T09:00:00.000Z"),
      );
      const ids = await tasksService.changedOccurrenceIds(
        workspaceId,
        first.id,
        new Date(0),
      );
      await calendar.pushTasks(userId, workspaceId, ids);
      const nextId = ids.find((id) => id !== first.id)!;
      expect(mirroredTaskIds()).toEqual([first.id, nextId]);
      return { first, nextId };
    }

    /** As the controller does it: the change, then its Google events. */
    async function clear(
      task: Awaited<ReturnType<TasksService["get"]>>,
      body: Partial<UpdateTaskBody>,
    ) {
      const since = new Date();
      await tasksService.update(workspaceId, task.id, {
        version: task.version,
        scheduleSlots: [],
        ...body,
      });
      await calendar.pushTasks(
        userId,
        workspaceId,
        await tasksService.changedOccurrenceIds(workspaceId, task.id, since),
      );
    }

    it("keeps the following ones for this one only, also after a later move", async () => {
      const { first, nextId } = await twoOccurrences();
      await clear(first, { scheduleScope: "occurrence" });
      expect(mirroredTaskIds()).toEqual([nextId]);

      const next = await tasksService.get(workspaceId, nextId);
      expect(next.scheduleSlots).toHaveLength(1);
      await recurrence.updateSeries(workspaceId, first.id, {
        scope: "future",
        patch: {
          slotOffsets: [
            { dayOffset: 0, startLocal: "12:00", endLocal: "13:00" },
          ],
        },
      });
      const cleared = await tasksService.get(workspaceId, first.id);
      expect(cleared.scheduleSlots).toEqual([]);
      expect(cleared.recurrence).not.toBeNull();
    });

    it("touches only this one when no scope is given", async () => {
      const { first, nextId } = await twoOccurrences();
      await clear(first, {});
      expect(mirroredTaskIds()).toEqual([nextId]);
    });

    it("clears the following ones too and keeps the repeat", async () => {
      const { first, nextId } = await twoOccurrences();
      await clear(first, { scheduleScope: "following" });
      expect(mirroredTaskIds()).toEqual([]);
      const next = await tasksService.get(workspaceId, nextId);
      expect(next.scheduleSlots).toEqual([]);
      expect(next.recurrence).not.toBeNull();
    });

    it("stops the repeat and takes the coming ones out of Google", async () => {
      const { first, nextId } = await twoOccurrences();
      await clear(first, { scheduleScope: "occurrence", recurrence: null });
      expect(mirroredTaskIds()).toEqual([]);
      expect(
        (await tasksService.get(workspaceId, first.id)).recurrence,
      ).toBeNull();
      expect((await tasksService.get(workspaceId, nextId)).status).toBe(
        "cancelled",
      );
    });
  });

  it("gives an event the color of its Space and takes it back", async () => {
    const events = new CalendarEventsService(
      database,
      calendar,
      new RelationsService(database),
    );
    const times = {
      start: "2030-02-01T10:00:00.000Z",
      end: "2030-02-01T11:00:00.000Z",
      timeZone: "UTC",
    };
    const event = await events.create(workspaceId, userId, {
      title: "Colored",
      spaceId,
      ...times,
    });
    expect(mirrors()[0]!.colorId).toBe("7");
    await events.update(workspaceId, userId, event.id, { spaceId: null });
    expect(mirrors()[0]!.colorId).toBeNull();

    // A color picked in Google stays while the event has no Space.
    mirrors()[0]!.colorId = "11";
    await events.update(workspaceId, userId, event.id, { title: "Renamed" });
    expect(mirrors()[0]).toMatchObject({
      summary: "Renamed",
      colorId: "11",
    });
  });

  describe("upcoming repeats", () => {
    const hour = 60 * 60_000;
    const day = 24 * hour;

    /** A daily task that began an hour ago, and its Google events. */
    async function dailyTask() {
      const start = new Date(Date.now() - hour);
      start.setUTCSeconds(0, 0);
      const task = await tasksService.create(
        workspaceId,
        CreateTaskBodySchema.parse({
          spaceId,
          summary: "Read",
          estimation: 30,
          scheduleSlots: [
            {
              startAt: start.toISOString(),
              endAt: new Date(start.getTime() + hour / 2).toISOString(),
            },
          ],
          recurrence: {
            frequency: "daily",
            interval: 1,
            timeZone: "UTC",
            end: { type: "never" },
          },
        }),
        userId,
      );
      await calendar.pushTasks(userId, workspaceId, [task.id]);
      return { task: await tasksService.get(workspaceId, task.id), start };
    }

    function ofSeries(seriesId: string) {
      return mirrors().filter((event) =>
        event.extendedProperties.private.todexOccurrence?.startsWith(seriesId),
      );
    }

    it("sends the next 14 days once and removes them when the repeat stops", async () => {
      const { task, start } = await dailyTask();
      const upcoming = ofSeries(task.seriesId!);
      expect(upcoming).toHaveLength(14);
      expect(new Set(upcoming.map((event) => event.colorId))).toEqual(
        new Set(["7"]),
      );
      expect(upcoming[0]).toMatchObject({
        summary: "[Task] Read",
        start: { dateTime: new Date(start.getTime() + day).toISOString() },
      });
      const ids = upcoming.map((event) => event.id);
      await calendar.syncUpcoming(userId, workspaceId);
      expect(ofSeries(task.seriesId!).map((event) => event.id)).toEqual(ids);
      expect(await calendar.pull(userId, workspaceId)).toEqual({ changed: 0 });

      await recurrence.stop(workspaceId, task.seriesId!, task.id);
      await calendar.syncUpcoming(userId, workspaceId);
      expect(ofSeries(task.seriesId!)).toEqual([]);
      expect(mirroredTaskIds()).toEqual([task.id]);
    });

    it("hands the event to the task the repeat becomes", async () => {
      const { task } = await dailyTask();
      const [tomorrow] = ofSeries(task.seriesId!);
      const total = google.events.size;
      const since = new Date();
      await tasksService.move(workspaceId, task.id, {
        status: "done",
        version: task.version,
        transitionId: randomUUID(),
      });
      const ids = await tasksService.changedOccurrenceIds(
        workspaceId,
        task.id,
        since,
      );
      await calendar.pushTasks(userId, workspaceId, ids);
      const nextId = ids.find((id) => id !== task.id);
      expect(nextId).toBeDefined();
      expect(google.events.size).toBe(total);
      expect(
        google.events.get(tomorrow!.id)!.extendedProperties.private,
      ).toMatchObject({ todexTaskId: nextId, todexUpcoming: "" });
      await recurrence.stop(workspaceId, task.seriesId!, nextId);
    });

    it("puts back an upcoming event moved in Google", async () => {
      const { task } = await dailyTask();
      const [first] = ofSeries(task.seriesId!);
      google.events.set(first!.id, {
        ...first,
        start: { dateTime: "2030-01-04T14:00:00Z" },
        end: { dateTime: "2030-01-04T15:00:00Z" },
      });
      await calendar.syncUpcoming(userId, workspaceId);
      expect(google.events.get(first!.id)!.start).toEqual(first!.start);
      await recurrence.stop(workspaceId, task.seriesId!, task.id);
    });
  });
});
