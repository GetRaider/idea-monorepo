import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "crypto";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  expandRecurrenceStarts,
  formatWallDate,
  zonedLocalDateTime,
  type TaskRecurrence,
} from "@repo/api/todex";

import { taskScheduleSlots, tasks } from "../../db/schema";

export const MIN_TIMED_EVENT_MS = 15 * 60 * 1000;

export function assertTimedEventRange(input: {
  allDay: boolean;
  start: Date;
  end: Date;
}) {
  if (input.allDay) return;
  if (input.end.getTime() - input.start.getTime() < MIN_TIMED_EVENT_MS) {
    throw new BadRequestException("Timed events must be at least 15 minutes");
  }
}

export function assertTaskScope(input: {
  spaceId: string | null;
  taskIds: string[];
  tasks: { id: string; spaceId: string }[];
}) {
  if (new Set(input.taskIds).size !== input.taskIds.length) {
    throw new BadRequestException("Duplicate task");
  }
  if (input.taskIds.length > 0 && !input.spaceId) {
    throw new BadRequestException("Select a space to add tasks");
  }
  if (input.tasks.length !== input.taskIds.length) {
    throw new BadRequestException("Unknown task in scope");
  }
  if (input.tasks.some((task) => task.spaceId !== input.spaceId)) {
    throw new BadRequestException("Task must belong to the event space");
  }
}

export function assertOneSpace(rows: { spaceId: string }[]) {
  const spaceIds = new Set(rows.map((row) => row.spaceId));
  if (spaceIds.size !== 1) {
    throw new BadRequestException("Tasks must belong to one space");
  }
  const [spaceId] = spaceIds;
  if (!spaceId) throw new BadRequestException("Tasks must belong to one space");
  return spaceId;
}

export function withoutTaskId(taskScope: string[], taskId: string) {
  return taskScope.filter((id) => id !== taskId);
}

export async function lockWorkspaceTasks(
  db: Pick<NodePgDatabase, "select">,
  workspaceId: string,
  taskIds: string[],
) {
  const ids = [...new Set(taskIds)].sort();
  if (ids.length === 0) return [];
  return db
    .select({ id: tasks.id, spaceId: tasks.spaceId })
    .from(tasks)
    .where(and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, ids)))
    .orderBy(asc(tasks.id))
    .for("update");
}

const NEXT_OCCURRENCE_SEARCH_MS = 400 * 24 * 60 * 60_000;

/**
 * The time a task linked to this event is scheduled for: a one-off event's own
 * time, or a repeating one's first occurrence from today on (today's, even
 * once it has ended, so the task still shows on today's lists).
 * null when there is none or the rule (a raw Google RRULE) can't be expanded.
 */
export function scopeSlotWindow(
  event: {
    start: Date;
    end: Date;
    recurrence: TaskRecurrence | null;
    rawRrule: string | null;
  },
  now: Date,
): { startAt: string; endAt: string } | null {
  const duration = event.end.getTime() - event.start.getTime();
  if (!event.recurrence) {
    if (event.rawRrule) return null;
    return { startAt: event.start.toISOString(), endAt: event.end.toISOString() };
  }
  const [next] = expandRecurrenceStarts({
    start: event.start,
    rule: event.recurrence,
    rangeStart: zonedLocalDateTime(
      formatWallDate(now, event.recurrence.timeZone),
      "00:00",
      event.recurrence.timeZone,
    ),
    rangeEnd: new Date(now.getTime() + NEXT_OCCURRENCE_SEARCH_MS),
    limit: 1,
  });
  if (!next) return null;
  return {
    startAt: next.toISOString(),
    endAt: new Date(next.getTime() + duration).toISOString(),
  };
}

/** Moves each task's live schedule onto the window; untouched when already there. */
export async function alignTaskSlots(
  db: NodePgDatabase,
  workspaceId: string,
  taskIds: string[],
  window: { startAt: string; endAt: string },
  now: Date,
) {
  const changed: string[] = [];
  for (const taskId of new Set(taskIds)) {
    const live = await db
      .select()
      .from(taskScheduleSlots)
      .where(
        and(
          eq(taskScheduleSlots.workspaceId, workspaceId),
          eq(taskScheduleSlots.taskId, taskId),
          isNull(taskScheduleSlots.retiredAt),
        ),
      );
    const [only] = live;
    if (
      live.length === 1 &&
      only?.startAt.toISOString() === window.startAt &&
      only.endAt.toISOString() === window.endAt
    ) {
      continue;
    }
    await db
      .delete(taskScheduleSlots)
      .where(
        and(
          eq(taskScheduleSlots.taskId, taskId),
          isNull(taskScheduleSlots.retiredAt),
        ),
      );
    await db.insert(taskScheduleSlots).values({
      id: randomUUID(),
      workspaceId,
      taskId,
      startAt: new Date(window.startAt),
      endAt: new Date(window.endAt),
      retiredAt: null,
    });
    await db
      .update(tasks)
      .set({ version: sql`${tasks.version} + 1`, updatedAt: now })
      .where(eq(tasks.id, taskId));
    changed.push(taskId);
  }
  return changed;
}
