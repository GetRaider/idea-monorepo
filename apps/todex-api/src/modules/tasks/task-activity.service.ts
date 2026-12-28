import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { and, desc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { sumIntervalSeconds, type TaskActivity } from "@repo/api/todex";

import {
  executionSessions,
  executionSessionTasks,
  tasks,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { TaskAgentReportsService } from "./task-agent-reports.service";

@Injectable()
export class TaskActivityService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly reports: TaskAgentReportsService,
  ) {}

  /** What was done on a task, newest first. */
  async list(workspaceId: string, taskId: string): Promise<TaskActivity> {
    const [task] = await this.db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId)))
      .limit(1);
    if (!task) throw new ForbiddenException();
    const [sessions, reports] = await Promise.all([
      this.listSessions(workspaceId, taskId),
      this.reports.listRecent(workspaceId, taskId, MAX_ITEMS),
    ]);
    return {
      sessions,
      agentReports: reports.map((report) => ({
        id: report.id,
        summary: report.summary,
        outcome: report.outcome,
        createdAt: report.createdAt,
      })),
    };
  }

  private async listSessions(workspaceId: string, taskId: string) {
    const rows = await this.db
      .select({
        id: executionSessions.id,
        title: executionSessions.title,
        startedAt: executionSessions.startedAt,
        intervals: executionSessionTasks.intervals,
      })
      .from(executionSessionTasks)
      .innerJoin(
        executionSessions,
        eq(executionSessions.id, executionSessionTasks.sessionId),
      )
      .where(
        and(
          eq(executionSessions.workspaceId, workspaceId),
          eq(executionSessionTasks.taskId, taskId),
          sql`jsonb_array_length(${executionSessionTasks.intervals}) > 0`,
        ),
      )
      .orderBy(desc(executionSessions.startedAt))
      .limit(MAX_ITEMS);
    const now = new Date();
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      startedAt: row.startedAt.toISOString(),
      seconds: Math.floor(sumIntervalSeconds(row.intervals, now)),
    }));
  }
}

const MAX_ITEMS = 50;
