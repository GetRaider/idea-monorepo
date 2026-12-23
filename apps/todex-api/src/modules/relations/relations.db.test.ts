import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TaskStatus, UpdateTaskBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { RelationsService } from "./relations.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("blocked tasks (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let relations: RelationsService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    relations = new RelationsService(database);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const dependOn = (sourceId: string, targetId: string) =>
    relations.create(seeded.workspaceId, {
      kind: "depends_on",
      source: { type: "task", id: sourceId },
      target: { type: "task", id: targetId },
    });

  const setStatus = async (taskId: string, status: TaskStatus) => {
    const { version } = await seeded.tasks.get(seeded.workspaceId, taskId);
    await seeded.tasks.update(
      seeded.workspaceId,
      taskId,
      UpdateTaskBodySchema.parse({
        status,
        version,
        transitionId: randomUUID(),
      }),
    );
  };

  it("lists tasks with open blockers", async () => {
    const launch = await seeded.createTask("Launch");
    const copy = await seeded.createTask("Copy");
    const design = await seeded.createTask("Design");
    await dependOn(launch.id, copy.id);
    await dependOn(launch.id, design.id);

    expect(await relations.listBlockedTasks(seeded.workspaceId)).toEqual([
      {
        taskId: launch.id,
        blockers: [
          { id: copy.id, taskKey: copy.taskKey },
          { id: design.id, taskKey: design.taskKey },
        ],
      },
    ]);
    const [neighbor] = await relations.list(
      seeded.workspaceId,
      "task",
      copy.id,
    );
    expect(neighbor).toMatchObject({
      direction: "incoming",
      task: { taskKey: launch.taskKey, status: TaskStatus.TODO },
    });
  });

  it("ignores done and cancelled blockers", async () => {
    const launch = await seeded.createTask("Launch");
    const copy = await seeded.createTask("Copy");
    const design = await seeded.createTask("Design");
    await dependOn(launch.id, copy.id);
    await dependOn(launch.id, design.id);
    await setStatus(copy.id, TaskStatus.DONE);
    await setStatus(design.id, TaskStatus.CANCELLED);

    expect(await relations.listBlockedTasks(seeded.workspaceId)).toEqual([]);
    const neighbors = await relations.list(
      seeded.workspaceId,
      "task",
      launch.id,
    );
    expect(neighbors.map((neighbor) => neighbor.task?.status).sort()).toEqual([
      TaskStatus.CANCELLED,
      TaskStatus.DONE,
    ]);

    await setStatus(copy.id, TaskStatus.TODO);
    expect(await relations.listBlockedTasks(seeded.workspaceId)).toHaveLength(
      1,
    );
  });

  it("returns only this workspace", async () => {
    const launch = await seeded.createTask("Launch");
    const copy = await seeded.createTask("Copy");
    await dependOn(launch.id, copy.id);
    const other = await seedWorkspace(database);

    expect(await relations.listBlockedTasks(other.workspaceId)).toEqual([]);
  });
});
