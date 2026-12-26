import { NotFoundException } from "@nestjs/common";
import { DocType, GoalStatus } from "@repo/api/todex";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { DocsService } from "./docs.service";
import { GoalActivityService } from "./goal-activity.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("goal activity (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let docsService: DocsService;
  let activityService: GoalActivityService;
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
    activityService = new GoalActivityService(database);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const createGoal = () =>
    docsService.create(seeded.workspaceId, {
      type: DocType.GOAL,
      title: "Ship the beta",
      spaceId: seeded.spaceId,
    });

  it("records a status change once", async () => {
    const goal = await createGoal();
    for (let save = 0; save < 2; save += 1) {
      await docsService.update(seeded.workspaceId, goal.id, {
        body: { status: GoalStatus.ACTIVE },
      });
    }
    const activity = await activityService.list(seeded.workspaceId, goal.id);
    expect(activity).toMatchObject([
      { kind: "status", from: GoalStatus.TODO, to: GoalStatus.ACTIVE },
      { kind: "created" },
    ]);
  });

  it("records the period a deadline fills", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { deadline: "2027-02-15" },
    });
    const activity = await activityService.list(seeded.workspaceId, goal.id);
    expect(activity).toContainEqual(
      expect.objectContaining({ kind: "when", from: null, to: "Q1 2027" }),
    );
    expect(activity).toContainEqual(
      expect.objectContaining({ kind: "deadline", to: "2027-02-15" }),
    );
  });

  it("records nothing for a description change", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      title: "Ship it",
      body: {
        why: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Why" }] },
          ],
        },
      },
    });
    const activity = await activityService.list(seeded.workspaceId, goal.id);
    expect(activity.map((entry) => entry.kind)).toEqual(["created"]);
  });

  it("deletes comments but not history", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { status: GoalStatus.DONE },
    });
    const comment = await activityService.comment(
      seeded.workspaceId,
      goal.id,
      "Nearly there",
    );
    const [, change] = await activityService.list(seeded.workspaceId, goal.id);
    await expect(
      activityService.removeComment(seeded.workspaceId, goal.id, change!.id),
    ).rejects.toThrow(NotFoundException);
    await activityService.removeComment(
      seeded.workspaceId,
      goal.id,
      comment.id,
    );
    const activity = await activityService.list(seeded.workspaceId, goal.id);
    expect(activity.map((entry) => entry.kind)).toEqual(["status", "created"]);
  });

  it("keeps comments of another workspace out of reach", async () => {
    const goal = await createGoal();
    const comment = await activityService.comment(
      seeded.workspaceId,
      goal.id,
      "Private",
    );
    const other = await seedWorkspace(database);
    await expect(
      activityService.list(other.workspaceId, goal.id),
    ).rejects.toThrow(NotFoundException);
    await expect(
      activityService.comment(other.workspaceId, goal.id, "Hello"),
    ).rejects.toThrow(NotFoundException);
    await expect(
      activityService.removeComment(other.workspaceId, goal.id, comment.id),
    ).rejects.toThrow(NotFoundException);
  });
});
