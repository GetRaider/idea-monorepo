import { randomUUID } from "crypto";
import { ForbiddenException } from "@nestjs/common";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import {
  seedWorkspace,
  type SeededWorkspace,
} from "../../../test/seed-workspace";
import { executionSessions, executionSessionTasks } from "../../db/schema";
import { TaskActivityService } from "./task-activity.service";
import { TaskAgentReportsService } from "./task-agent-reports.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("task activity (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let reports: TaskAgentReportsService;
  let activity: TaskActivityService;
  let seeded: SeededWorkspace;

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    reports = new TaskAgentReportsService(database);
    activity = new TaskActivityService(database, reports);
  });

  beforeEach(async () => {
    seeded = await seedWorkspace(database);
  });

  afterAll(async () => {
    await pool.end();
  });

  const addSession = async (
    title: string,
    startedAt: string,
    minutesByTask: Record<string, number>,
  ) => {
    const sessionId = randomUUID();
    const start = new Date(startedAt);
    await database.insert(executionSessions).values({
      id: sessionId,
      workspaceId: seeded.workspaceId,
      spaceId: seeded.spaceId,
      title,
      startedAt: start,
      endedAt: new Date(start.getTime() + 3_600_000),
      durationSeconds: 3600,
    });
    await database.insert(executionSessionTasks).values(
      Object.entries(minutesByTask).map(([taskId, minutes], position) => ({
        id: randomUUID(),
        sessionId,
        taskId,
        position,
        intervals:
          minutes === 0
            ? []
            : [
                {
                  startedAt: start.toISOString(),
                  endedAt: new Date(
                    start.getTime() + minutes * 60_000,
                  ).toISOString(),
                },
              ],
      })),
    );
  };

  it("sums only this task's intervals", async () => {
    const copy = await seeded.createTask("Copy");
    const design = await seeded.createTask("Design");
    await addSession("Morning", "2031-05-01T09:00:00.000Z", {
      [copy.id]: 10,
      [design.id]: 25,
    });
    await addSession("Evening", "2031-05-01T18:00:00.000Z", { [copy.id]: 5 });
    await addSession("Planned only", "2031-05-02T09:00:00.000Z", {
      [copy.id]: 0,
      [design.id]: 5,
    });
    await reports.insert({
      workspaceId: seeded.workspaceId,
      taskId: copy.id,
      userId: seeded.userId,
      summary: "Wrote the first draft",
      outcome: "partial",
      artifactUrls: [],
      decisions: "",
    });

    const result = await activity.list(seeded.workspaceId, copy.id);
    expect(
      result.sessions.map(({ title, seconds }) => ({ title, seconds })),
    ).toEqual([
      { title: "Evening", seconds: 300 },
      { title: "Morning", seconds: 600 },
    ]);
    expect(result.agentReports).toMatchObject([
      { summary: "Wrote the first draft", outcome: "partial" },
    ]);
  });

  it("returns only this workspace", async () => {
    const copy = await seeded.createTask("Copy");
    const other = await seedWorkspace(database);

    await expect(
      activity.list(other.workspaceId, copy.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
