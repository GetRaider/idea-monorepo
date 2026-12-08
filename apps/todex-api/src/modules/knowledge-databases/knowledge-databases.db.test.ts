import "reflect-metadata";
import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { eq, inArray } from "drizzle-orm";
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
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { KnowledgeDatabasesService } from "./knowledge-databases.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)(
  "Knowledge databases hold docs (database)",
  () => {
    let pool: Pool;
    let database: NodePgDatabase;
    let docsService: DocsService;
    let databases: KnowledgeDatabasesService;
    let workspaceId: string;
    let spaceId: string;

    beforeAll(async () => {
      pool = new Pool({ connectionString: databaseUrl });
      database = drizzle(pool);
      await migrateTestDatabase(pool);
      docsService = new DocsService(
        database,
        new WorkspaceService(database),
        new RelationsService(database),
      );
      databases = new KnowledgeDatabasesService(database, docsService);
      const userId = randomUUID();
      await database.insert(users).values({
        id: userId,
        name: "Knowledge tester",
        email: `knowledge-${userId}@example.com`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      ({ workspaceId } = await ensureOwnerWorkspace(
        database,
        userId,
        "Knowledge tester",
      ));
      spaceId = randomUUID();
      await database
        .insert(spaces)
        .values({ id: spaceId, workspaceId, name: "Research" });
    });

    afterAll(async () => {
      await pool?.end();
    });

    async function hostWithDatabase() {
      const host = await docsService.create(workspaceId, {
        type: DocType.COMMON,
        title: "Competitors",
        spaceId,
      });
      const created = await databases.create(workspaceId, {
        hostDocId: host.id,
        name: "Companies",
      });
      const withDoc = await databases.addDoc(workspaceId, created.id);
      const row = withDoc.docs[0]!;
      return { host, databaseId: created.id, docId: row.id, data: withDoc };
    }

    it("adds a row as a real doc that lists only under its database", async () => {
      const { databaseId, docId, data } = await hostWithDatabase();
      expect(data.docs).toHaveLength(1);
      const doc = await docsService.get(workspaceId, docId);
      expect(doc).toMatchObject({
        databaseId,
        folderId: null,
        spaceId,
        title: "Untitled",
      });
      const inDatabase = await docsService.list(workspaceId, { databaseId });
      expect(inDatabase.map((item) => item.id)).toEqual([docId]);
    });

    it("keeps Name and title the same thing", async () => {
      const { databaseId, docId, data } = await hostWithDatabase();
      const title = data.properties.find((p) => p.type === "title")!;
      await docsService.update(workspaceId, docId, { title: "Acme" });
      const after = await databases.get(workspaceId, databaseId);
      expect(after.docs[0]).toMatchObject({
        title: "Acme",
        cells: { [title.id]: "Acme" },
      });
      await expect(
        docsService.update(workspaceId, docId, {
          properties: { [title.id]: "Other" },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it("stores property values on the doc and validates them", async () => {
      const { databaseId, docId } = await hostWithDatabase();
      const withStatus = await databases.addProperty(workspaceId, databaseId, {
        name: "Status",
        type: "select",
        options: ["Active", "Closed"],
      });
      const status = withStatus.properties.find((p) => p.name === "Status")!;
      const doc = await docsService.update(workspaceId, docId, {
        properties: { [status.id]: "Active" },
      });
      expect(doc.properties).toEqual({ [status.id]: "Active" });
      const after = await databases.get(workspaceId, databaseId);
      expect(after.docs[0]!.cells[status.id]).toBe("Active");
      await expect(
        docsService.update(workspaceId, docId, {
          properties: { [status.id]: "Unknown" },
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        docsService.update(workspaceId, docId, {
          properties: { "no-such-property": "x" },
        }),
      ).rejects.toThrow(BadRequestException);
      await databases.deleteProperty(workspaceId, databaseId, status.id);
      expect((await docsService.get(workspaceId, docId)).properties).toEqual(
        {},
      );
    });

    it("refuses a database inside a database doc and folders for database docs", async () => {
      const { docId } = await hostWithDatabase();
      await expect(
        databases.create(workspaceId, { hostDocId: docId, name: "Nested" }),
      ).rejects.toThrow(BadRequestException);
      const folderId = randomUUID();
      await database
        .insert(docFolders)
        .values({ id: folderId, workspaceId, spaceId, name: "Notes" });
      await expect(
        docsService.update(workspaceId, docId, { folderId }),
      ).rejects.toThrow(BadRequestException);
    });

    it("deleting a row's doc removes the row", async () => {
      const { databaseId, docId } = await hostWithDatabase();
      await docsService.remove(workspaceId, docId);
      expect((await databases.get(workspaceId, databaseId)).docs).toEqual([]);
    });

    it("deleting the host doc deletes its databases, their docs and their relations", async () => {
      const { host, databaseId, docId } = await hostWithDatabase();
      const other = await docsService.create(workspaceId, {
        type: DocType.COMMON,
        title: "Mentions Acme",
        spaceId,
      });
      await database.insert(entityRelations).values({
        id: randomUUID(),
        workspaceId,
        sourceType: RelationEntityType.DOC,
        sourceId: other.id,
        targetType: RelationEntityType.DOC,
        targetId: docId,
        kind: "references",
        origin: "mention",
      } as typeof entityRelations.$inferInsert);
      await docsService.remove(workspaceId, host.id);
      expect(
        await database
          .select()
          .from(knowledgeDatabases)
          .where(eq(knowledgeDatabases.id, databaseId)),
      ).toEqual([]);
      expect(
        await database
          .select()
          .from(docs)
          .where(inArray(docs.id, [host.id, docId])),
      ).toEqual([]);
      expect(
        await database
          .select()
          .from(entityRelations)
          .where(eq(entityRelations.targetId, docId)),
      ).toEqual([]);
    });

    it("deletes a database with its docs and keeps the host doc", async () => {
      const { host, databaseId, docId } = await hostWithDatabase();
      await databases.remove(workspaceId, databaseId);
      expect(
        await database
          .select()
          .from(knowledgeDatabases)
          .where(eq(knowledgeDatabases.id, databaseId)),
      ).toEqual([]);
      expect(
        await database.select().from(docs).where(eq(docs.id, docId)),
      ).toEqual([]);
      expect(await docsService.get(workspaceId, host.id)).toMatchObject({
        id: host.id,
      });
    });
  },
);
