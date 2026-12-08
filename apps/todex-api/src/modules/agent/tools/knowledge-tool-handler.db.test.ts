import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DocType, applyKnowledgeView } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../../test/migrate-test-database";
import { users } from "../../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../../db/ensure-workspace";
import { spaces } from "../../../db/schema";
import { DocsService } from "../../docs/docs.service";
import { DocFoldersService } from "../../folders/doc-folders.service";
import { SpaceFoldersService } from "../../folders/space-folders.service";
import { KnowledgeDatabasesService } from "../../knowledge-databases/knowledge-databases.service";
import { callMcpTool, type McpToolDeps } from "../../mcp/mcp-tools";
import { RelationsService } from "../../relations/relations.service";
import { SpacesService } from "../../spaces/spaces.service";
import { WorkspaceService } from "../../workspace/workspace.service";
import { KnowledgeToolHandler } from "./knowledge-tool-handler";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("Knowledge tools (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let docs: DocsService;
  let databases: KnowledgeDatabasesService;
  let deps: McpToolDeps;
  let workspaceId: string;
  let spaceId: string;
  let databaseId: string;

  const call = async (name: string, args: unknown) => {
    const result = await callMcpTool(
      deps,
      {
        userId: "user",
        workspaceId,
        scopes: new Set(["todex:read", "todex:write"]),
      },
      name,
      args,
    );
    return result as { isError: boolean; data: any };
  };

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const workspace = new WorkspaceService(database);
    const relations = new RelationsService(database);
    docs = new DocsService(database, workspace, relations);
    databases = new KnowledgeDatabasesService(database, docs);
    const handler = new KnowledgeToolHandler(
      docs,
      new DocFoldersService(database, workspace, relations),
      databases,
      new SpacesService(
        database,
        workspace,
        new SpaceFoldersService(database, workspace),
        relations,
      ),
      relations,
    );
    deps = { knowledgeTools: handler.handlers() } as McpToolDeps;
    const userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Tool tester",
      email: `tools-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    ({ workspaceId } = await ensureOwnerWorkspace(
      database,
      userId,
      "Tool tester",
    ));
    spaceId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: spaceId, workspaceId, name: "Research" });
    const host = await docs.create(workspaceId, {
      type: DocType.COMMON,
      title: "Competitors",
      spaceId,
    });
    databaseId = (
      await databases.create(workspaceId, {
        hostDocId: host.id,
        name: "Companies",
      })
    ).id;
    await databases.addProperty(workspaceId, databaseId, {
      name: "Status",
      type: "select",
      options: ["Active", "Lost"],
    });
    await databases.addProperty(workspaceId, databaseId, {
      name: "Founded",
      type: "date",
      options: [],
    });
    const rows: [string, string, string][] = [
      ["Acme", "Active", "2019-01-01"],
      ["Globex", "Lost", "2021-01-01"],
      ["Initech", "Active", "2023-01-01"],
      ["Umbrella", "Active", "2020-01-01"],
    ];
    for (const [title, status, founded] of rows) {
      const created = await call("create_database_doc", {
        databaseId,
        title,
        properties: { status, FOUNDED: founded },
      });
      expect(created.isError).toBe(false);
    }
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("query_database returns what applyKnowledgeView returns for the same view", async () => {
    const result = await call("query_database", {
      databaseId,
      filters: [{ property: "Status", operator: "equals", value: "Active" }],
      sorts: [{ property: "founded", direction: "desc" }],
    });
    expect(result.isError).toBe(false);
    const data = await databases.get(workspaceId, databaseId);
    const status = data.properties.find((p) => p.name === "Status")!;
    const founded = data.properties.find((p) => p.name === "Founded")!;
    const expected = applyKnowledgeView(data.docs, data.properties, {
      filters: [{ propertyId: status.id, operator: "equals", value: "Active" }],
      sorts: [{ propertyId: founded.id, direction: "desc" }],
    });
    expect(result.data.docs.map((doc: { id: string }) => doc.id)).toEqual(
      expected.map((doc) => doc.id),
    );
    expect(result.data.docs.map((doc: { title: string }) => doc.title)).toEqual(
      ["Initech", "Umbrella", "Acme"],
    );
  });

  it("create_database_doc lists valid property names for an unknown one", async () => {
    const result = await call("create_database_doc", {
      databaseId,
      title: "Hooli",
      properties: { Stage: "Active" },
    });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.data)).toContain("Name, Status, Founded");
  });

  it("get_document returns a database doc's properties and search finds it by value", async () => {
    const search = await call("search_knowledge", { query: "2021-01-01" });
    expect(search.isError).toBe(false);
    const hit = search.data.find(
      (item: { title: string }) => item.title === "Globex",
    );
    expect(hit).toBeDefined();
    const doc = await call("get_document", { docId: hit.sourceId });
    expect(doc.data).toMatchObject({
      title: "Globex",
      path: "Research / Competitors / Companies / Globex",
      properties: { Status: "Lost", Founded: "2021-01-01" },
    });
    const index = await docs.readIndexText(workspaceId, hit.sourceId);
    expect(index?.text).toContain("Status: Lost");
  });

  it("puts a doc created without a Space in Inbox", async () => {
    const inboxId = randomUUID();
    await database
      .insert(spaces)
      .values({ id: inboxId, workspaceId, name: "Inbox", isInbox: true });
    const created = await call("create_document", { title: "Loose" });
    expect(created.isError).toBe(false);
    expect(created.data.spaceId).toBe(inboxId);
  });
});
