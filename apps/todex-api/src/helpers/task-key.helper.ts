import { ForbiddenException } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { spaces } from "../db/schema";

import { formatTaskKey, uniqueTaskKeyPrefix } from "./parent-cycle.helper";

/** Next key for a board: prefix from its name, sequence on that board. */
export async function allocateTaskKey(
  tx: NodePgDatabase,
  spaceId: string,
): Promise<string> {
  const [space] = await tx
    .select({
      id: spaces.id,
      workspaceId: spaces.workspaceId,
      name: spaces.name,
      taskKeyPrefix: spaces.taskKeyPrefix,
    })
    .from(spaces)
    .where(eq(spaces.id, spaceId))
    .limit(1);
  if (!space) throw new ForbiddenException();

  let prefix = space.taskKeyPrefix;
  if (!prefix) {
    const rows = await tx
      .select({ prefix: spaces.taskKeyPrefix })
      .from(spaces)
      .where(eq(spaces.workspaceId, space.workspaceId));
    prefix = uniqueTaskKeyPrefix(
      space.name,
      new Set(rows.flatMap((row) => (row.prefix ? [row.prefix] : []))),
    );
    await tx
      .update(spaces)
      .set({ taskKeyPrefix: prefix })
      .where(eq(spaces.id, spaceId));
  }

  const [updated] = await tx
    .update(spaces)
    .set({
      taskSeq: sql`${spaces.taskSeq} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(spaces.id, spaceId))
    .returning({ taskSeq: spaces.taskSeq });
  if (!updated) throw new ForbiddenException();
  return formatTaskKey(prefix, updated.taskSeq);
}
