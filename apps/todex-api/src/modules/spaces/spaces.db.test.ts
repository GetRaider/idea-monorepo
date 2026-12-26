import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CreateSpaceBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { SpaceFoldersService } from "../folders/space-folders.service";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { SpacesService } from "./spaces.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("spaces (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let service: SpacesService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const workspaceService = new WorkspaceService(database);
    service = new SpacesService(
      database,
      workspaceService,
      new SpaceFoldersService(database, workspaceService),
      new RelationsService(database),
    );
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("creates a Space with its sections", async () => {
    const space = await service.create(
      seeded.workspaceId,
      CreateSpaceBodySchema.parse({
        name: "Studio",
        icon: "heart",
        sections: ["Engineering", " Product "],
      }),
    );

    expect(space.icon).toBe("heart");
    expect(await sectionsOf(space.id)).toEqual([
      ["Engineering", true],
      ["Product", false],
    ]);
    expect(await sectionsOf(seeded.spaceId)).toEqual([["General", true]]);
  });

  it("rejects the same section twice", () => {
    const body = { name: "Studio", sections: ["Product", "product"] };
    expect(CreateSpaceBodySchema.safeParse(body).success).toBe(false);
  });

  it("changes the icon", async () => {
    const change = (icon: "rocket" | null) =>
      service.update(seeded.workspaceId, seeded.spaceId, { icon });

    expect((await change("rocket")).icon).toBe("rocket");
    expect((await change(null)).icon).toBeNull();
  });

  async function sectionsOf(spaceId: string) {
    const detail = await service.get(seeded.workspaceId, spaceId);
    return detail.sections.map((section) => [section.name, section.isDefault]);
  }
});
