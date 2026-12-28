import { randomUUID } from "node:crypto";
import { DocType, GoalStatus, TaskPriority, TaskStatus } from "@repo/api/todex";
import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { spaces, tasks } from "../../db/schema";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { DocsService } from "./docs.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("goal period (database)", () => {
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

  const createGoal = (linkedTaskIds: string[] = []) =>
    docsService.create(seeded.workspaceId, {
      type: DocType.GOAL,
      title: "Ship the beta",
      spaceId: seeded.spaceId,
      linkedTaskIds,
    });

  const summaryOf = async (goalId: string) => {
    const goals = await docsService.list(seeded.workspaceId, {
      type: DocType.GOAL,
    });
    return goals.find((goal) => goal.id === goalId);
  };

  it("starts a goal as To Do in Backlog", async () => {
    const goal = await createGoal();
    expect(goal.body).toMatchObject({
      status: GoalStatus.TODO,
      year: null,
      quarter: null,
    });
  });

  it("starts with medium priority and changes only what is sent", async () => {
    const goal = await createGoal();
    expect(goal.body).toMatchObject({ priority: TaskPriority.MEDIUM });
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { priority: TaskPriority.CRITICAL },
    });
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { status: GoalStatus.WONT_DO },
    });
    expect(await summaryOf(goal.id)).toMatchObject({
      goalStatus: GoalStatus.WONT_DO,
      goalPriority: TaskPriority.CRITICAL,
    });
  });

  it("fills year and quarter from a deadline", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { deadline: "2027-02-15" },
    });
    expect(await summaryOf(goal.id)).toMatchObject({
      goalDeadline: "2027-02-15",
      goalYear: 2027,
      goalQuarter: 1,
    });
  });

  it("keeps the period when the same change sets it", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { deadline: "2027-02-15", year: 2028, quarter: null },
    });
    expect(await summaryOf(goal.id)).toMatchObject({
      goalYear: 2028,
      goalQuarter: null,
    });
  });

  it("clears the quarter with the year", async () => {
    const goal = await createGoal();
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { year: 2027, quarter: 3 },
    });
    await docsService.update(seeded.workspaceId, goal.id, {
      body: { year: null },
    });
    expect(await summaryOf(goal.id)).toMatchObject({
      goalYear: null,
      goalQuarter: null,
    });
  });

  it("counts linked tasks", async () => {
    const copy = await seeded.createTask("Copy");
    const design = await seeded.createTask("Design");
    await database
      .update(tasks)
      .set({ status: TaskStatus.DONE, completedAt: new Date() })
      .where(eq(tasks.id, copy.id));
    const goal = await createGoal([copy.id, design.id]);
    expect(await summaryOf(goal.id)).toMatchObject({
      goalTasks: { total: 2, done: 1 },
      progressPercent: 50,
    });
  });

  it("keeps goals out of Inbox", async () => {
    const inboxId = randomUUID();
    await database.insert(spaces).values({
      id: inboxId,
      workspaceId: seeded.workspaceId,
      name: "Inbox",
      isInbox: true,
      position: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const inInbox = { type: DocType.GOAL, title: "Goal", linkedTaskIds: [] };
    await expect(
      docsService.create(seeded.workspaceId, inInbox),
    ).rejects.toThrow("other than Inbox");
    const goal = await createGoal();
    await expect(
      docsService.update(seeded.workspaceId, goal.id, { spaceId: inboxId }),
    ).rejects.toThrow("other than Inbox");
  });
});
