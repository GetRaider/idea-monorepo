import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CreateDocTemplateBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { DocTemplatesService } from "./doc-templates.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("doc templates (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let service: DocTemplatesService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    service = new DocTemplatesService(database);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const create = (body: Record<string, unknown>) =>
    service.create(
      seeded.workspaceId,
      CreateDocTemplateBodySchema.parse({ name: "Interview", ...body }),
    );

  it("keeps templates inside a workspace", async () => {
    const template = await create({ spaceId: seeded.spaceId });
    const other = await seedWorkspace(database);

    expect(await service.list(other.workspaceId)).toEqual([]);
    await expect(
      service.update(other.workspaceId, template.id, { name: "Taken" }),
    ).rejects.toThrow();
    await expect(
      service.remove(other.workspaceId, template.id),
    ).rejects.toThrow();
    await expect(create({ spaceId: other.spaceId })).rejects.toThrow();

    await service.update(seeded.workspaceId, template.id, { name: "Hiring" });
    expect(await service.list(seeded.workspaceId)).toMatchObject([
      { name: "Hiring", spaceId: seeded.spaceId, description: "" },
    ]);
  });

  it("removes mentions and databases", async () => {
    const text = { type: "text", text: "Ask about " };
    const template = await create({
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              text,
              {
                type: "mention",
                attrs: { targetType: "task", targetId: "task-1" },
              },
            ],
          },
          { type: "databaseView", attrs: { databaseId: "database-1" } },
        ],
      },
    });
    expect(template.content.content).toEqual([
      { type: "paragraph", content: [text] },
    ]);
  });
});
