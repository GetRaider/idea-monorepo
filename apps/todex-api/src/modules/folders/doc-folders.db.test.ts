import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { eq, inArray, or } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DocType, RelationEntityType } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import {
  docFolders,
  docs,
  entityRelations,
  knowledgeDatabases,
  spaces,
} from "../../db/schema";
import { DocsService } from "../docs/docs.service";
import { KnowledgeDatabasesService } from "../knowledge-databases/knowledge-databases.service";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { DocFoldersService } from "./doc-folders.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Doc folder tree (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let docsService: DocsService;
  let folders: DocFoldersService;
  let databases: KnowledgeDatabasesService;
  let workspaceId: string;
  let spaceId: string;
  let inboxId: string;
  const removedFromIndex: string[] = [];

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const workspace = new WorkspaceService(database);
    const relations = new RelationsService(database);
    docsService = new DocsService(database, workspace, relations);
    databases = new KnowledgeDatabasesService(database, docsService);
    folders = new DocFoldersService(database, workspace, relations, {
      enqueue: async (job: { sourceId: string; removed?: boolean }) => {
        if (job.removed) removedFromIndex.push(job.sourceId);
      },
    } as never);
    const userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Folder tester",
      email: `folders-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    ({ workspaceId } = await ensureOwnerWorkspace(
      database,
      userId,
      "Folder tester",
    ));
    spaceId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: spaceId, workspaceId, name: "Research" });
    inboxId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: inboxId, workspaceId, name: "Inbox", isInbox: true });
  });

  it("puts a doc created without a Space in Inbox", async () => {
    const created = await docsService.create(workspaceId, {
      type: DocType.COMMON,
      title: "Loose note",
    });
    expect(created.spaceId).toBe(inboxId);
  });

  afterAll(async () => {
    await pool?.end();
  });

  function folder(name: string, parentId: string | null = null) {
    return folders.create(workspaceId, { name, spaceId, parentId });
  }

  function doc(title: string, folderId: string | null) {
    return docsService.create(workspaceId, {
      type: DocType.COMMON,
      title,
      spaceId,
      folderId,
    });
  }

  it("nests folders four levels deep", async () => {
    const one = await folder("One");
    const two = await folder("Two", one.id);
    const three = await folder("Three", two.id);
    const four = await folder("Four", three.id);
    expect(one.parentId).toBeNull();
    expect(four.parentId).toBe(three.id);
    const listed = await folders.list(workspaceId, spaceId);
    expect(listed.find((item) => item.id === four.id)?.parentId).toBe(three.id);
  });

  it("refuses a parent from another space and folders in Inbox", async () => {
    const otherSpaceId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: otherSpaceId, workspaceId, name: "Other" });
    const parent = await folder("Parent");
    await expect(
      folders.create(workspaceId, {
        name: "Child",
        spaceId: otherSpaceId,
        parentId: parent.id,
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      folders.create(workspaceId, { name: "Nope", spaceId: inboxId }),
    ).rejects.toThrow(BadRequestException);
  });

  it("deletes a folder with 2 subfolders and 5 docs, with their relations", async () => {
    const root = await folder("Projects");
    const left = await folder("Left", root.id);
    const right = await folder("Right", left.id);
    const inside = await Promise.all([
      doc("A", root.id),
      doc("B", root.id),
      doc("C", left.id),
      doc("D", right.id),
      doc("E", right.id),
    ]);
    const host = inside[0]!;
    const database_ = await databases.create(workspaceId, {
      hostDocId: host.id,
      name: "Table",
    });
    const withDoc = await databases.addDoc(workspaceId, database_.id);
    const databaseDocId = withDoc.docs[0]!.id;
    const outside = await doc("Outside", null);
    await database.insert(entityRelations).values([
      {
        id: randomUUID(),
        workspaceId,
        sourceType: RelationEntityType.DOC,
        sourceId: outside.id,
        targetType: RelationEntityType.DOC,
        targetId: inside[3]!.id,
        kind: "references",
        origin: "mention",
      },
      {
        id: randomUUID(),
        workspaceId,
        sourceType: RelationEntityType.DOC,
        sourceId: databaseDocId,
        targetType: RelationEntityType.DOC,
        targetId: outside.id,
        kind: "references",
        origin: "mention",
      },
    ] as (typeof entityRelations.$inferInsert)[]);

    expect(await folders.deletePreview(workspaceId, root.id)).toEqual({
      folders: 2,
      docs: 5,
    });

    await folders.remove(workspaceId, root.id);

    const removedIds = [...inside.map((item) => item.id), databaseDocId];
    expect(
      await database
        .select()
        .from(docFolders)
        .where(inArray(docFolders.id, [root.id, left.id, right.id])),
    ).toEqual([]);
    expect(
      await database.select().from(docs).where(inArray(docs.id, removedIds)),
    ).toEqual([]);
    expect(
      await database
        .select()
        .from(entityRelations)
        .where(
          or(
            inArray(entityRelations.sourceId, removedIds),
            inArray(entityRelations.targetId, removedIds),
          ),
        ),
    ).toEqual([]);
    expect(removedFromIndex).toEqual(expect.arrayContaining(removedIds));
    expect(await docsService.get(workspaceId, outside.id)).toMatchObject({
      id: outside.id,
    });
  });

  it("refuses moving a folder into itself or a descendant", async () => {
    const top = await folder("Top");
    const child = await folder("Child", top.id);
    await expect(
      folders.update(workspaceId, top.id, { parentId: top.id }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      folders.update(workspaceId, top.id, { parentId: child.id }),
    ).rejects.toThrow(BadRequestException);
  });

  it("moves a folder to another Space with its subtree and database docs", async () => {
    const targetSpaceId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: targetSpaceId, workspaceId, name: "Archive" });
    const parent = await folder("Parent");
    const moving = await folder("Moving", parent.id);
    const sub = await folder("Sub", moving.id);
    const host = await doc("Host", sub.id);
    const created = await databases.create(workspaceId, {
      hostDocId: host.id,
      name: "Table",
    });
    const rowDocId = (await databases.addDoc(workspaceId, created.id)).docs[0]!
      .id;

    const moved = await folders.update(workspaceId, moving.id, {
      spaceId: targetSpaceId,
    });

    expect(moved).toMatchObject({ spaceId: targetSpaceId, parentId: null });
    const [subRow] = await database
      .select()
      .from(docFolders)
      .where(eq(docFolders.id, sub.id));
    expect(subRow).toMatchObject({ spaceId: targetSpaceId, parentId: moving.id });
    const movedDocs = await database
      .select({ id: docs.id, spaceId: docs.spaceId })
      .from(docs)
      .where(inArray(docs.id, [host.id, rowDocId]));
    expect(movedDocs.every((row) => row.spaceId === targetSpaceId)).toBe(true);
    const [databaseRow] = await database
      .select()
      .from(knowledgeDatabases)
      .where(eq(knowledgeDatabases.id, created.id));
    expect(databaseRow?.spaceId).toBe(targetSpaceId);
  });
});
