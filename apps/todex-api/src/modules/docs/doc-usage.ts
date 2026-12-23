import { and, count, eq, isNotNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { union } from "drizzle-orm/pg-core";
import { RelationEntityType, RelationKind } from "@repo/api/todex";

import { entityRelations, taskReferences } from "../../db/schema";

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
