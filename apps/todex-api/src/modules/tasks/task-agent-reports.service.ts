import { Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import { and, desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { taskAgentReports } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

@Injectable()
export class TaskAgentReportsService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async insert(input: InsertTaskAgentReport): Promise<TaskAgentReport> {
    const [row] = await this.db
      .insert(taskAgentReports)
      .values({
        id: randomUUID(),
        workspaceId: input.workspaceId,
        taskId: input.taskId,
        userId: input.userId,
        summary: input.summary,
        status: input.outcome,
        artifactUrls: input.artifactUrls,
        decisions: input.decisions,
      })
      .returning();
    if (!row) throw new Error("Execution result insert returned no row");
    return mapResult(row);
  }

  async listRecent(
    workspaceId: string,
    taskId: string,
    limit = 5,
  ): Promise<TaskAgentReport[]> {
    const rows = await this.db
      .select()
      .from(taskAgentReports)
      .where(
        and(
          eq(taskAgentReports.workspaceId, workspaceId),
          eq(taskAgentReports.taskId, taskId),
        ),
      )
      .orderBy(desc(taskAgentReports.createdAt))
      .limit(limit);
    return rows.map(mapResult);
  }
}

function mapResult(row: typeof taskAgentReports.$inferSelect): TaskAgentReport {
  return {
    id: row.id,
    summary: row.summary,
    // The MCP tool calls it `outcome`; the column is `status`.
    outcome: row.status,
    artifactUrls: row.artifactUrls,
    decisions: row.decisions,
    createdAt: row.createdAt.toISOString(),
    userId: row.userId,
  };
}

interface InsertTaskAgentReport {
  workspaceId: string;
  taskId: string;
  userId: string;
  summary: string;
  outcome: "implemented" | "blocked" | "partial";
  artifactUrls: string[];
  decisions: string;
}

export interface TaskAgentReport {
  id: string;
  summary: string;
  outcome: "implemented" | "blocked" | "partial";
  artifactUrls: string[];
  decisions: string;
  createdAt: string;
  userId: string;
}
