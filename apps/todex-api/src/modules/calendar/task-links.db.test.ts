import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CreateTaskBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { seriesTemplateVersions, tasks } from "../../db/schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { EpicsService } from "../epics/epics.service";
import { SpaceFoldersService } from "../folders/space-folders.service";
import { RelationsService } from "../relations/relations.service";
import { SpacesService } from "../spaces/spaces.service";
import { RecurrenceService } from "../tasks/recurrence.service";
import { TasksService } from "../tasks/tasks.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { CalendarEventsService } from "./calendar-events.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("calendar task links (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let tasksService: TasksService;
  let workspaceId = "";
  let spaceId = "";
  let userId = "";
  const pushedTasks: string[] = [];
  let recurrence: RecurrenceService;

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
      (recurrence = new RecurrenceService(database)),
    );
    events = new CalendarEventsService(
      database,
      {
        pushEvent: async () => {},
        pushTask: async (_user: string, _workspace: string, taskId: string) =>
          void pushedTasks.push(taskId),
        syncUpcoming: async () => {},
        removeEvent: async () => {},
      } as never,
      { deleteTouching: async () => {} } as never,
    );
    userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Links tester",
      email: `links-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const member = await ensureOwnerWorkspace(database, userId, "Links tester");
    if (!member) throw new Error("Workspace seed failed");
    workspaceId = member.workspaceId;
    spaceId = (await spacesService.create(workspaceId, { name: "Work" })).id;
  });

  beforeEach(() => {
    pushedTasks.length = 0;
  });

  afterAll(async () => {
    await pool.end();
  });

  it("lists tomorrow's repeat while today's task is open", async () => {
    const hour = 60 * 60_000;
    const day = 24 * hour;
    const start = new Date(Date.now() - hour);
    const created = await tasksService.create(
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
    const tomorrow = await tasksService.listByScheduleRange(
      workspaceId,
      new Date(start.getTime() + day - hour),
      new Date(start.getTime() + day + hour),
    );
    expect(tomorrow.tasks).toEqual([]);
    expect(tomorrow.previews).toMatchObject([
      {
        title: "Read",
        spaceId,
        estimation: 30,
        openTask: { taskKey: created.taskKey, spaceId },
      },
    ]);
  });

  it("lists the coming dates of a repeat that starts later", async () => {
    const day = 24 * 60 * 60_000;
    const start = new Date(Date.now() + day);
    await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Starts tomorrow",
        estimation: 30,
        scheduleSlots: [
          {
            startAt: start.toISOString(),
            endAt: new Date(start.getTime() + day / 48).toISOString(),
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
    const range = await tasksService.listByScheduleRange(
      workspaceId,
      new Date(),
      new Date(start.getTime() + 2.5 * day),
    );
    expect(
      range.previews.filter((preview) => preview.title === "Starts tomorrow"),
    ).toHaveLength(2);
  });

  it("lists every task linked to a live event, in any week", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Write spec",
        estimation: 30,
      }),
      userId,
    );
    const planning = await events.create(workspaceId, userId, {
      title: "Planning",
      start: "2031-05-01T10:00:00.000Z",
      end: "2031-05-01T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    const cancelled = await events.create(workspaceId, userId, {
      title: "Dropped",
      start: "2031-05-02T10:00:00.000Z",
      end: "2031-05-02T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    await events.remove(workspaceId, userId, cancelled.id, {});

    expect(await events.taskLinks(workspaceId)).toEqual([
      {
        taskId: task.id,
        taskSeriesId: null,
        eventId: planning.id,
        title: "Planning",
        start: "2031-05-01T10:00:00.000Z",
        recurring: false,
      },
    ]);
  });

  it("moves a linked task onto its event's time", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Prep notes",
        estimation: 30,
        scheduleSlots: [
          {
            startAt: "2031-06-01T08:00:00.000Z",
            endAt: "2031-06-01T08:30:00.000Z",
          },
        ],
      }),
      userId,
    );
    const review = await events.create(workspaceId, userId, {
      title: "Review",
      start: "2031-06-03T14:00:00.000Z",
      end: "2031-06-03T15:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    const linked = await tasksService.get(workspaceId, task.id);
    expect(
      linked.scheduleSlots
        .filter((slot) => !slot.retiredAt)
        .map((slot) => [slot.startAt, slot.endAt]),
    ).toEqual([["2031-06-03T14:00:00.000Z", "2031-06-03T15:00:00.000Z"]]);
    expect(linked.version).toBeGreaterThan(task.version);

    await events.update(workspaceId, userId, review.id, {
      start: "2031-06-04T09:00:00.000Z",
      end: "2031-06-04T10:00:00.000Z",
    });
    const moved = await tasksService.get(workspaceId, task.id);
    expect(moved.scheduleSlots.map((slot) => slot.startAt)).toEqual([
      "2031-06-04T09:00:00.000Z",
    ]);
  });

  it("gives a deleted event's tasks back to Google", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({ spaceId, summary: "Retro", estimation: 30 }),
      userId,
    );
    const retro = await events.create(workspaceId, userId, {
      title: "Retro",
      start: "2031-07-01T10:00:00.000Z",
      end: "2031-07-01T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    pushedTasks.length = 0;
    await events.remove(workspaceId, userId, retro.id, {});
    expect(pushedTasks).toEqual([task.id]);
  });

  it("leaves a done task where it was", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Shipped",
        estimation: 30,
        scheduleSlots: [
          {
            startAt: "2031-08-01T08:00:00.000Z",
            endAt: "2031-08-01T08:30:00.000Z",
          },
        ],
      }),
      userId,
    );
    await database
      .update(tasks)
      // `tasks_completed_at_matches_status` holds for direct writes too.
      .set({ status: "done", completedAt: new Date() })
      .where(eq(tasks.id, task.id));
    await events.create(workspaceId, userId, {
      title: "Demo",
      start: "2031-08-02T10:00:00.000Z",
      end: "2031-08-02T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    const after = await tasksService.get(workspaceId, task.id);
    expect(after.scheduleSlots.map((slot) => slot.startAt)).toEqual([
      "2031-08-01T08:00:00.000Z",
    ]);
  });

  it("starts a new series when repeat is turned back on", async () => {
    const rule = {
      frequency: "daily" as const,
      interval: 1,
      timeZone: "UTC",
      end: { type: "never" as const },
    };
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Apply again",
        estimation: 60,
        recurrence: rule,
        scheduleSlots: [
          {
            startAt: "2031-09-01T10:00:00.000Z",
            endAt: "2031-09-01T11:00:00.000Z",
          },
        ],
      }),
      userId,
    );
    const repeating = await tasksService.get(workspaceId, created.id);
    const stopped = await tasksService.update(workspaceId, created.id, {
      version: repeating.version,
      recurrence: null,
    });
    expect(stopped.recurrence).toBeNull();
    const restarted = await tasksService.update(workspaceId, created.id, {
      version: (await tasksService.get(workspaceId, created.id)).version,
      recurrence: rule,
    });
    const after = await tasksService.get(workspaceId, restarted.id);
    expect(after.recurrence).toEqual(rule);
    expect(after.seriesId).not.toBeNull();
    expect(after.seriesId).not.toBe(repeating.seriesId);
  });

  it("returns the new schedule when a repeating task is moved", async () => {
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Weekly apply",
        estimation: 60,
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [
          {
            startAt: "2031-10-01T10:00:00.000Z",
            endAt: "2031-10-01T11:00:00.000Z",
          },
        ],
      }),
      userId,
    );
    const current = await tasksService.get(workspaceId, created.id);
    const moved = await tasksService.update(workspaceId, created.id, {
      version: current.version,
      scheduleSlots: [
        {
          id: current.scheduleSlots[0]!.id,
          startAt: "2031-10-02T14:00:00.000Z",
          endAt: "2031-10-02T15:00:00.000Z",
        },
      ],
    });
    const live = (task: typeof moved) =>
      task.scheduleSlots
        .filter((slot) => !slot.retiredAt)
        .map((slot) => slot.startAt);
    expect(live(moved)).toEqual(["2031-10-02T14:00:00.000Z"]);
    expect(live(await tasksService.get(workspaceId, created.id))).toEqual([
      "2031-10-02T14:00:00.000Z",
    ]);
  });

  it("takes one occurrence off the calendar and keeps the series scheduled", async () => {
    const slot = {
      startAt: "2031-12-01T10:00:00.000Z",
      endAt: "2031-12-01T11:00:00.000Z",
    };
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Daily review",
        estimation: 60,
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [slot],
      }),
      userId,
    );
    const current = await tasksService.get(workspaceId, created.id);
    const templates = () =>
      database
        .select({ template: seriesTemplateVersions.template })
        .from(seriesTemplateVersions)
        .where(eq(seriesTemplateVersions.seriesId, current.seriesId!));
    const before = await templates();
    const removed = await tasksService.update(workspaceId, created.id, {
      version: current.version,
      scheduleSlots: current.scheduleSlots.map((item) => ({
        ...item,
        retiredAt: "2031-11-30T10:00:00.000Z",
      })),
    });
    expect(removed.scheduleSlots).toHaveLength(1);
    expect(removed.scheduleSlots[0]!.retiredAt).not.toBeNull();
    expect(await templates()).toEqual(before);

    const restored = await tasksService.update(workspaceId, created.id, {
      version: removed.version,
      scheduleSlots: [...removed.scheduleSlots, slot],
    });
    expect(
      restored.scheduleSlots
        .filter((item) => !item.retiredAt)
        .map((item) => item.startAt),
    ).toEqual([slot.startAt]);
  });

  it("creates the next occurrence as soon as the current one is done", async () => {
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Daily outreach",
        estimation: 30,
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [
          {
            startAt: "2031-11-01T10:00:00.000Z",
            endAt: "2031-11-01T10:30:00.000Z",
          },
        ],
      }),
      userId,
    );
    const current = await tasksService.get(workspaceId, created.id);
    const seriesOf = async () =>
      (await tasksService.list(workspaceId, { spaceId })).filter(
        (task) => task.seriesId === current.seriesId,
      );
    expect(await seriesOf()).toHaveLength(1);

    await tasksService.update(workspaceId, created.id, {
      version: current.version,
      status: "done",
      transitionId: randomUUID(),
    });
    const after = await seriesOf();
    const next = after.find((task) => task.id !== created.id);
    expect(after).toHaveLength(2);
    expect(next?.status).toBe("todo");
    expect(next?.occurrenceAnchor).toBe("2031-11-02T10:00:00.000Z");
    expect(
      next?.scheduleSlots
        .filter((slot) => !slot.retiredAt)
        .map((slot) => slot.startAt),
    ).toEqual(["2031-11-02T10:00:00.000Z"]);
  });

  it("adds a task to edited occurrences from the chosen day on", async () => {
    const make = (summary: string) =>
      tasksService.create(
        workspaceId,
        CreateTaskBodySchema.parse({ spaceId, summary, estimation: 30 }),
        userId,
      );
    const first = await make("Scope A");
    const second = await make("Scope B");
    const series = await events.create(workspaceId, userId, {
      title: "Standup",
      start: "2031-12-01T09:00:00.000Z",
      end: "2031-12-01T09:30:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [first.id],
      recurrence: {
        frequency: "daily",
        interval: 1,
        timeZone: "UTC",
        end: { type: "never" },
      },
    });
    const edit = (day: string) =>
      events.update(workspaceId, userId, series.id, {
        scope: "instance",
        originalStart: `2031-12-0${day}T09:00:00.000Z`,
        title: `Standup ${day}`,
      });
    const early = await edit("1");
    const later = await edit("3");

    await events.update(workspaceId, userId, series.id, {
      scope: "series",
      originalStart: "2031-12-01T09:00:00.000Z",
      taskScope: [first.id, second.id],
    });
    expect((await events.get(workspaceId, later.id)).taskScope).toEqual([
      first.id,
      second.id,
    ]);
    expect((await events.get(workspaceId, early.id)).taskScope).toEqual([
      first.id,
      second.id,
    ]);
  });

  it("keeps a stopped series copy linked to its own event date", async () => {
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Apply to jobs",
        estimation: 15,
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [
          {
            startAt: "2032-02-01T10:00:00.000Z",
            endAt: "2032-02-01T10:15:00.000Z",
          },
        ],
      }),
      userId,
    );
    const event = await events.create(workspaceId, userId, {
      title: "Career",
      start: "2032-02-01T10:00:00.000Z",
      end: "2032-02-01T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [created.id],
      recurrence: {
        frequency: "daily",
        interval: 1,
        timeZone: "UTC",
        end: { type: "never" },
      },
    });
    const first = await tasksService.get(workspaceId, created.id);
    await tasksService.update(workspaceId, created.id, {
      version: first.version,
      status: "done",
      transitionId: randomUUID(),
    });
    const copy = (await tasksService.list(workspaceId, { spaceId })).find(
      (task) => task.seriesId === first.seriesId && task.id !== created.id,
    );
    if (!copy) throw new Error("next copy missing");
    await tasksService.update(workspaceId, copy.id, {
      version: copy.version,
      recurrence: null,
    });

    const links = (await events.taskLinks(workspaceId)).filter(
      (link) => link.eventId === event.id,
    );
    expect(links.find((link) => link.taskId === copy.id)).toMatchObject({
      start: "2032-02-02T10:00:00.000Z",
      recurring: false,
    });
    // A stopped series repeats nowhere: no copy claims it does any more.
    expect(
      (await tasksService.get(workspaceId, created.id)).recurrence,
    ).toBeNull();
    expect(links.every((link) => link.taskSeriesId === null)).toBe(true);
  });

  it("keeps a deleted repeating task deleted", async () => {
    const start = new Date(Date.now() - 60 * 60_000);
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Delete me",
        estimation: 15,
        recurrence: {
          frequency: "weekly",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [
          {
            startAt: start.toISOString(),
            endAt: new Date(start.getTime() + 15 * 60_000).toISOString(),
          },
        ],
      }),
      userId,
    );
    const current = await tasksService.get(workspaceId, created.id);
    await tasksService.remove(workspaceId, created.id, {
      version: current.version,
      transitionId: randomUUID(),
    });
    await recurrence.materializeDue(workspaceId);
    const left = (await tasksService.list(workspaceId, { spaceId })).filter(
      (task) => task.seriesId === current.seriesId,
    );
    expect(left).toEqual([]);
  });

  it("deletes the whole series and keeps done copies as history", async () => {
    const start = new Date(Date.now() - 2 * 24 * 60 * 60_000);
    const created = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Daily cleanup",
        estimation: 15,
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
        scheduleSlots: [
          {
            startAt: start.toISOString(),
            endAt: new Date(start.getTime() + 15 * 60_000).toISOString(),
          },
        ],
      }),
      userId,
    );
    const first = await tasksService.get(workspaceId, created.id);
    const seriesId = first.seriesId;
    await recurrence.materializeDue(workspaceId);
    await tasksService.update(workspaceId, created.id, {
      version: first.version,
      status: "done",
      transitionId: randomUUID(),
    });
    const open = (await tasksService.list(workspaceId, { spaceId })).filter(
      (task) => task.seriesId === seriesId && task.status === "todo",
    );
    expect(open.length).toBeGreaterThan(1);

    await tasksService.remove(workspaceId, open[0]!.id, {
      version: open[0]!.version,
      transitionId: randomUUID(),
      scope: "series",
    });
    await recurrence.materializeDue(workspaceId);
    const left = (await tasksService.list(workspaceId, { spaceId })).filter(
      (task) => task.summary === "Daily cleanup",
    );
    expect(left.map((task) => task.id)).toEqual([created.id]);
    expect(left[0]?.seriesId).toBeNull();
    expect(left[0]?.recurrence).toBeNull();
  });
});
