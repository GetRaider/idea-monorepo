import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  IMAGE_DATA_URL_MAX_LENGTH,
  UpdateWorkspaceBodySchema,
} from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { users } from "../../db/auth-schema";
import { spaces, tasks, workspaceMembers, workspaces } from "../../db/schema";
import { PreferencesService } from "../preferences/preferences.service";
import { WorkspaceService } from "./workspace.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;
const LOGO = "data:image/png;base64,iVBORw0KGgo=";

describe.skipIf(!databaseUrl)("workspace (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let service: WorkspaceService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    service = new WorkspaceService(database);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("starts with a capitalized name", async () => {
    const { workspace } = await service.listForUser(
      seeded.userId,
      seeded.workspaceId,
    );
    expect(workspace).toMatchObject({
      name: "Tester’s Workspace",
      logo: null,
      goalYears: [],
    });
  });

  it("changes the name, the logo and the goal years on their own", async () => {
    await service.update(seeded.workspaceId, { name: "Studio" });
    await service.update(seeded.workspaceId, { logo: LOGO });
    const saved = await service.update(seeded.workspaceId, {
      goalYears: [2027],
    });
    expect(saved).toMatchObject({
      name: "Studio",
      logo: LOGO,
      goalYears: [2027],
    });
  });

  it("hides built-in templates and rejects unknown ones", async () => {
    const saved = await service.update(seeded.workspaceId, {
      hiddenTemplates: ["case-study"],
    });
    expect(saved.hiddenTemplates).toEqual(["case-study"]);
    expect(
      UpdateWorkspaceBodySchema.safeParse({ hiddenTemplates: ["nope"] })
        .success,
    ).toBe(false);
  });

  it("rejects a logo that is no small image", () => {
    const isValid = (logo: string) =>
      UpdateWorkspaceBodySchema.safeParse({ logo }).success;
    expect(isValid(LOGO)).toBe(true);
    expect(isValid("https://example.com/logo.png")).toBe(false);
    expect(isValid("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false);
    expect(
      isValid(`data:image/png;base64,${"A".repeat(IMAGE_DATA_URL_MAX_LENGTH)}`),
    ).toBe(false);
  });

  it("deletes the workspace with its content, and nothing of others", async () => {
    const other = await seedWorkspace(database);
    await seeded.createTask("Goes away");
    await other.createTask("Stays");

    await service.remove(seeded.workspaceId);

    const left = async (workspaceId: string) => [
      await database.$count(workspaces, eq(workspaces.id, workspaceId)),
      await database.$count(spaces, eq(spaces.workspaceId, workspaceId)),
      await database.$count(tasks, eq(tasks.workspaceId, workspaceId)),
      await database.$count(
        workspaceMembers,
        eq(workspaceMembers.workspaceId, workspaceId),
      ),
    ];
    expect(await left(seeded.workspaceId)).toEqual([0, 0, 0, 0]);
    expect((await left(other.workspaceId)).every((count) => count > 0)).toBe(
      true,
    );
    await expect(
      database.delete(users).where(eq(users.id, seeded.userId)),
    ).resolves.toBeDefined();
  });

  it("sends tasks of agents to the Inbox when the user asks for it", async () => {
    const preferences = new PreferencesService(database);
    const body = { spaceId: seeded.spaceId, sectionId: "section-1" };
    const route = () =>
      preferences.routeAgentTask(seeded.workspaceId, seeded.userId, body);
    expect(await route()).toEqual(body);

    await preferences.update(seeded.userId, { agentTaskTarget: "inbox" });
    const inboxId = `inbox-${seeded.workspaceId}`;
    await database.insert(spaces).values({
      id: inboxId,
      workspaceId: seeded.workspaceId,
      name: "Inbox",
      isInbox: true,
    });
    const routed = await route();
    expect(routed.spaceId).toBe(inboxId);
    expect(routed.sectionId).toBeUndefined();
  });
});
