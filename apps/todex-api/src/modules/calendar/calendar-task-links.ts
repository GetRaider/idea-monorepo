import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CalendarTaskLink } from "@repo/api/todex";

import {
  calendarEvents,
  calendarEventTasks,
  recurringSeries,
  tasks,
} from "../../db/schema";

/**
 * The one answer to "which event is this task on". A task an event lists is
 * on it. A repeating event that lists a task with a series also holds every
 * copy of that series, each on its own date; while the series runs, the listed
 * task stands for all upcoming dates too.
 */
export async function loadTaskLinks(
  db: NodePgDatabase,
  workspaceId: string,
): Promise<CalendarTaskLink[]> {
  // One row per (event, scoped task); the join replaces a jsonb scan over every event.
  const scoped = await db
    .select({
      id: calendarEvents.id,
      title: calendarEvents.title,
      start: calendarEvents.startAt,
      taskId: calendarEventTasks.taskId,
      recurrence: calendarEvents.recurrence,
      rawRrule: calendarEvents.rawRrule,
      seriesEventId: calendarEvents.seriesEventId,
    })
    .from(calendarEventTasks)
    .innerJoin(calendarEvents, eq(calendarEventTasks.eventId, calendarEvents.id))
    .where(
      and(
        eq(calendarEvents.workspaceId, workspaceId),
        eq(calendarEvents.cancelled, false),
      ),
    )
    .orderBy(asc(calendarEvents.startAt), asc(calendarEventTasks.position));
  const rows = [
    ...scoped
      .reduce((events, row) => {
        const event = events.get(row.id) ?? { ...row, taskScope: [] };
        event.taskScope.push(row.taskId);
        events.set(row.id, event);
        return events;
      }, new Map<string, (typeof scoped)[number] & { taskScope: string[] }>())
      .values(),
  ];
  const taskIds = [...new Set(rows.flatMap((row) => row.taskScope))];
  const listed =
    taskIds.length === 0
      ? []
      : await db
          .select({ id: tasks.id, seriesId: tasks.seriesId })
          .from(tasks)
          .where(
            and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, taskIds)),
          );
  const seriesOf = new Map(listed.map((row) => [row.id, row.seriesId]));
  const seriesIds = [
    ...new Set(listed.flatMap((row) => (row.seriesId ? [row.seriesId] : []))),
  ];
  const members =
    seriesIds.length === 0
      ? []
      : await db
          .select({
            id: tasks.id,
            seriesId: tasks.seriesId,
            anchor: tasks.occurrenceAnchor,
          })
          .from(tasks)
          .where(
            and(
              eq(tasks.workspaceId, workspaceId),
              inArray(tasks.seriesId, seriesIds),
            ),
          );
  const running = new Set(
    seriesIds.length === 0
      ? []
      : (
          await db
            .select({ id: recurringSeries.id })
            .from(recurringSeries)
            .where(
              and(
                inArray(recurringSeries.id, seriesIds),
                isNull(recurringSeries.stoppedAt),
              ),
            )
        ).map((row) => row.id),
  );

  return rows.flatMap((row) => {
    const recurring = Boolean(
      row.seriesEventId || row.recurrence || row.rawRrule,
    );
    const isMaster = !row.seriesEventId && recurring;
    return row.taskScope.flatMap((taskId): CalendarTaskLink[] => {
      const seriesId = seriesOf.get(taskId) ?? null;
      const live = seriesId && running.has(seriesId) ? seriesId : null;
      const link = {
        eventId: row.id,
        title: row.title,
        taskSeriesId: live,
      };
      if (!isMaster || !seriesId) {
        return [{ ...link, taskId, start: row.start.toISOString(), recurring }];
      }
      const copies = members.filter(
        (member) =>
          member.seriesId === seriesId && (member.id !== taskId || !live),
      );
      const dated = copies.map((member) => ({
        ...link,
        taskId: member.id,
        start: (member.anchor ?? row.start).toISOString(),
        recurring: false,
      }));
      if (!live) return dated;
      return [
        { ...link, taskId, start: row.start.toISOString(), recurring: true },
        ...dated,
      ];
    });
  });
}
