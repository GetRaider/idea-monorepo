import { randomUUID } from "crypto";
import { TaskStatus } from "@repo/api/todex";
import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { spaces, spaceSections, tasks } from "../../db/schema";
import { ExecutionService } from "./execution.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("execution session (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let execution: ExecutionService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    execution = new ExecutionService(database);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const start = (...taskIds: string[]) =>
    execution.execute(seeded.workspaceId, seeded.userId, taskIds);

  const running = (state: Awaited<ReturnType<ExecutionService["state"]>>) =>
    state.tasks
      .filter((task) => task.intervals.some((item) => item.endedAt == null))
      .map((task) => task.id);

  it("starts time for one task only", async () => {
    const first = await seeded.createTask("First");
    const second = await seeded.createTask("Second");
    await start(first.id, second.id);
    await execution.pause(seeded.workspaceId);

    const state = await execution.track(seeded.workspaceId, second.id);
    expect(running(state)).toEqual([second.id]);

    const [, again] = await Promise.all([
      execution.track(seeded.workspaceId, first.id),
      execution.track(seeded.workspaceId, first.id),
    ]);
    const intervals = again.tasks.find((task) => task.id === first.id);
    expect(
      intervals?.intervals.filter((item) => item.endedAt == null),
    ).toHaveLength(1);

    const released = await execution.release(seeded.workspaceId, second.id);
    expect(running(released)).toEqual([first.id]);
  });

  it("resumes the tasks that were running before the pause", async () => {
    const first = await seeded.createTask("First");
    const second = await seeded.createTask("Second");
    await start(first.id, second.id);
    await execution.release(seeded.workspaceId, first.id);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await execution.pause(seeded.workspaceId);

    const state = await execution.resume(seeded.workspaceId);
    expect(running(state)).toEqual([second.id]);
  });

  it("does not start time for a finished task", async () => {
    const first = await seeded.createTask("First");
    const second = await seeded.createTask("Second");
    await start(first.id, second.id);
    await execution.release(seeded.workspaceId, second.id);
    await seeded.tasks.update(seeded.workspaceId, second.id, {
      status: TaskStatus.DONE,
      version: second.version,
      transitionId: randomUUID(),
    });

    await expect(
      execution.track(seeded.workspaceId, second.id),
    ).rejects.toThrow("already finished");
  });

  it("adds a queued task of the same Space", async () => {
    const first = await seeded.createTask("First");
    const second = await seeded.createTask("Second");
    const third = await seeded.createTask("Third");
    await execution.enqueue(seeded.workspaceId, second.id);
    await start(first.id);

    const state = await execution.addTask(seeded.workspaceId, second.id);
    expect(state.queue).toEqual([]);
    expect(state.session?.tasks.map((task) => task.id)).toEqual([
      first.id,
      second.id,
    ]);
    expect(running(state)).toEqual([first.id, second.id]);
    await expect(
      execution.addTask(seeded.workspaceId, second.id),
    ).rejects.toThrow("already in this session");

    await execution.pause(seeded.workspaceId);
    const paused = await execution.addTask(seeded.workspaceId, third.id);
    expect(running(paused)).toEqual([]);
  });

  it("rejects a task of another Space", async () => {
    const first = await seeded.createTask("First");
    const other = await seeded.createTask("Other");
    const [space] = await database
      .select()
      .from(spaces)
      .where(eq(spaces.id, seeded.spaceId));
    const [section] = await database
      .select()
      .from(spaceSections)
      .where(eq(spaceSections.spaceId, seeded.spaceId));
    if (!space || !section) throw new Error("Space seed failed");
    const spaceId = randomUUID();
    const sectionId = randomUUID();
    await database
      .insert(spaces)
      .values({ ...space, id: spaceId, taskKeyPrefix: "OTH" });
    await database
      .insert(spaceSections)
      .values({ ...section, id: sectionId, spaceId });
    await database
      .update(tasks)
      .set({ spaceId, sectionId })
      .where(eq(tasks.id, other.id));
    await start(first.id);

    await expect(
      execution.addTask(seeded.workspaceId, other.id),
    ).rejects.toThrow("one Space");
  });

  it("suggests subtasks and shows them under a queued task", async () => {
    const parent = await seeded.createTask("Parent");
    const subtask = await seeded.createTask("Subtask");
    await seeded.tasks.update(seeded.workspaceId, subtask.id, {
      parentTaskId: parent.id,
      version: subtask.version,
    });
    const parentRef = {
      id: parent.id,
      taskKey: parent.taskKey,
      summary: "Parent",
    };

    const suggested = await execution.suggestions(seeded.workspaceId);
    expect(suggested.find((task) => task.id === parent.id)?.parent).toBeNull();
    expect(suggested.find((task) => task.id === subtask.id)?.parent).toEqual(
      parentRef,
    );

    const { queue } = await execution.enqueue(seeded.workspaceId, parent.id);
    expect(queue[0]?.task).toMatchObject({
      parent: null,
      subtasks: [{ id: subtask.id, summary: "Subtask" }],
    });
    expect(await execution.suggestions(seeded.workspaceId)).toEqual([]);

    const both = await execution.enqueue(seeded.workspaceId, subtask.id);
    expect(both.queue[1]?.task).toMatchObject({
      parent: parentRef,
      subtasks: [],
    });
  });

  it("suggests a task with the time it is planned for", async () => {
    const task = await seeded.createTask("Planned");
    const slot = {
      startAt: "2026-10-08T09:00:00.000Z",
      endAt: "2026-10-08T10:00:00.000Z",
    };
    await seeded.tasks.update(seeded.workspaceId, task.id, {
      scheduleSlots: [slot],
      version: task.version,
    });

    const [suggested] = await execution.suggestions(seeded.workspaceId);
    expect(suggested?.scheduleSlots).toMatchObject([slot]);
  });

  it("keeps notes on a running session", async () => {
    const task = await seeded.createTask("First");
    const { session } = await start(task.id);
    if (!session) throw new Error("No session");
    await execution.updateSession(
      seeded.workspaceId,
      seeded.userId,
      session.id,
      { notes: "<p>Decided</p><script>alert(1)</script>" },
    );

    const state = await execution.state(seeded.workspaceId);
    expect(state.session).toMatchObject({
      notes: "<p>Decided</p>",
      title: session.title,
      endedAt: null,
    });
    await execution.complete(seeded.workspaceId);
    const [past] = await execution.sessions(seeded.workspaceId);
    expect(past?.notes).toBe("<p>Decided</p>");
  });

  it("touches only this workspace", async () => {
    const other = await seedWorkspace(database);
    const task = await seeded.createTask("First");
    const queued = await seeded.createTask("Second");
    const { session } = await start(task.id);
    if (!session) throw new Error("No session");

    await expect(execution.track(other.workspaceId, task.id)).rejects.toThrow(
      "No active execution",
    );
    await expect(
      execution.updateSession(other.workspaceId, other.userId, session.id, {
        notes: "<p>Mine</p>",
      }),
    ).rejects.toThrow("Execution session");

    const foreign = await other.createTask("Foreign");
    await execution.execute(other.workspaceId, other.userId, [foreign.id]);
    await expect(
      execution.addTask(other.workspaceId, queued.id),
    ).rejects.toThrow("Task");
  });
});
