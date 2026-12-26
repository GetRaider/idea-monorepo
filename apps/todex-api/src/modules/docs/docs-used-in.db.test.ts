import { DocType } from "@repo/api/todex";
import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { tasks } from "../../db/schema";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { DocsService } from "./docs.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("tasks that use a doc (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let docsService: DocsService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    docsService = new DocsService(
      database,
      new WorkspaceService(database),
      new RelationsService(database),
    );
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const createDoc = (title: string) =>
    docsService.create(seeded.workspaceId, {
      type: DocType.COMMON,
      title,
      spaceId: seeded.spaceId,
    });

  const addReference = (taskId: string, docId: string) =>
    seeded.tasks.addReference(seeded.workspaceId, taskId, seeded.userId, {
      kind: "doc",
      docId,
    });

  const mention = (taskId: string, docId: string) =>
    new RelationsService(database).replaceReferences(
      database,
      seeded.workspaceId,
      "task",
      taskId,
      [{ targetType: "doc", targetId: docId }],
    );

  it("counts a task once", async () => {
    const [used, unused] = [await createDoc("Brief"), await createDoc("Notes")];
    const first = await seeded.createTask("Write it");
    const second = await seeded.createTask("Read it");
    await addReference(first.id, used.id);
    await mention(first.id, used.id);
    await mention(second.id, used.id);

    const docs = await docsService.list(seeded.workspaceId, {});
    const countOf = (docId: string) =>
      docs.find((doc) => doc.id === docId)?.usedInTasks;
    expect(countOf(used.id)).toBe(2);
    expect(countOf(unused.id)).toBe(0);
  });

  it("lists the tasks of a doc", async () => {
    const doc = await createDoc("Brief");
    const first = await seeded.createTask("Write it");
    const second = await seeded.createTask("Read it");
    await seeded.createTask("Unrelated");
    await mention(first.id, doc.id);
    await addReference(second.id, doc.id);
    await addReference(first.id, doc.id);
    await database
      .update(tasks)
      .set({ status: "done", completedAt: new Date() })
      .where(eq(tasks.id, first.id));

    const listed = await docsService.listTasks(seeded.workspaceId, doc.id);
    expect(listed.map((task) => task.summary)).toEqual(["Read it", "Write it"]);
    const other = await seedWorkspace(database);
    await expect(
      docsService.listTasks(other.workspaceId, doc.id),
    ).rejects.toThrow();
  });
});
