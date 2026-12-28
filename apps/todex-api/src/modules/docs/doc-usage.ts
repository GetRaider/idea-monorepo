import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { union } from "drizzle-orm/pg-core";
import { RelationEntityType, RelationKind, TaskStatus } from "@repo/api/todex";
import type { DocTask } from "@repo/api/todex";

import { entityRelations, taskReferences, tasks } from "../../db/schema";

/** How many tasks use each doc of a workspace. */
export async function countDocTasks(
  db: NodePgDatabase,
  workspaceId: string,
): Promise<Map<string, number>> {
  const usage = docTaskPairs(db, workspaceId);
  const rows = await db
    .select({ docId: usage.docId, taskCount: count() })
    .from(usage)
    .groupBy(usage.docId);
  return new Map(rows.map((row) => [row.docId, row.taskCount]));
}

/** The tasks that use one doc: open ones first, then by key. */
export async function listDocTasks(
  db: NodePgDatabase,
  workspaceId: string,
  docId: string,
): Promise<DocTask[]> {
  const usage = docTaskPairs(db, workspaceId);
  const rows = await db
    .select({
      id: tasks.id,
      taskKey: tasks.taskKey,
      summary: tasks.summary,
      status: tasks.status,
      spaceId: tasks.spaceId,
    })
    .from(usage)
    .innerJoin(tasks, eq(tasks.id, usage.taskId))
    .where(eq(usage.docId, docId));
  return rows
    .map((row) => ({ ...row, status: row.status as TaskStatus }))
    .sort(
      (left, right) =>
        Number(isClosed(left.status)) - Number(isClosed(right.status)) ||
        left.taskKey.localeCompare(right.taskKey, "en", { numeric: true }),
    );
}

function isClosed(status: TaskStatus) {
  return status === TaskStatus.DONE || status === TaskStatus.CANCELLED;
}

/**
 * Every task that has a doc as a reference or mentions it in its description,
 * once per doc.
 */
function docTaskPairs(db: NodePgDatabase, workspaceId: string) {
  const references = db
    .select({
      docId: sql<string>`${taskReferences.docId}`.as("used_doc_id"),
      taskId: sql<string>`${taskReferences.taskId}`.as("using_task_id"),
    })
    .from(taskReferences)
    .where(
      and(
        eq(taskReferences.workspaceId, workspaceId),
        isNotNull(taskReferences.docId),
      ),
    );
  const mentions = db
    .select({
      docId: sql<string>`${entityRelations.targetId}`.as("used_doc_id"),
      taskId: sql<string>`${entityRelations.sourceId}`.as("using_task_id"),
    })
    .from(entityRelations)
    .where(
      and(
        eq(entityRelations.workspaceId, workspaceId),
        eq(entityRelations.kind, RelationKind.REFERENCES),
        eq(entityRelations.sourceType, RelationEntityType.TASK),
        eq(entityRelations.targetType, RelationEntityType.DOC),
      ),
    );
  return union(references, mentions).as("doc_task_pairs");
}
