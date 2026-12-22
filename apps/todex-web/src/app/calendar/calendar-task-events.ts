import {
  formatWallDate,
  formatWallParts,
  type CalendarEvent,
  type CalendarTaskLink,
  type Task,
  type TimeFormat,
} from "@repo/api/todex";

import { formatMinuteOfDay } from "../../lib/time-format";

/**
 * Rows for a task's event picker: its linked events first (any date), then events
 * it could join — ones you organise, in the task's space or in none, not cancelled.
 * Repeating events appear once, as their series.
 */
export function eventLinkOptions(
  task: TaskRef,
  candidates: CalendarEvent[],
  links: CalendarTaskLink[],
  needle: string,
): EventLinkOption[] {
  const query = needle.trim().toLowerCase();
  const matches = (title: string) =>
    !query || title.toLowerCase().includes(query);
  const linked = links
    .filter((link) => link.taskId === task.id && matches(link.title))
    .map((link) => ({
      eventId: link.eventId,
      title: link.title,
      start: link.start,
      recurring: link.recurring,
      linked: true,
    }));
  const linkedIds = new Set(linked.map((option) => option.eventId));
  const open = candidates
    .filter(
      (event) =>
        event.organizerSelf &&
        !event.cancelled &&
        event.seriesEventId == null &&
        (event.spaceId == null || event.spaceId === task.spaceId) &&
        !linkedIds.has(event.id) &&
        matches(event.title),
    )
    .sort((left, right) => Date.parse(left.start) - Date.parse(right.start))
    .map((event) => ({
      eventId: event.id,
      title: event.title,
      start: event.start,
      recurring: Boolean(event.recurrence || event.rawRrule),
      linked: false,
    }));
  const unique = new Map(open.map((option) => [option.eventId, option]));
  return [...linked, ...unique.values()];
}

/** The event change that links or unlinks the task; a space-less event joins the task's space. */
export function linkedEventPatch(
  event: Pick<CalendarEvent, "taskScope" | "spaceId">,
  task: TaskRef,
  link: boolean,
): { taskScope: string[]; spaceId?: string } {
  if (!link) {
    return { taskScope: event.taskScope.filter((id) => id !== task.id) };
  }
  const taskScope = event.taskScope.includes(task.id)
    ? event.taskScope
    : [...event.taskScope, task.id];
  return event.spaceId ? { taskScope } : { taskScope, spaceId: task.spaceId };
}

/**
 * Tasks added to a scope that don't repeat, in scope order. Repeat is the task's
 * own rule: a task left on a stopped series doesn't repeat any more.
 */
export function addedOneOffTasks(
  next: string[],
  current: string[],
  tasks: Pick<Task, "id" | "recurrence">[],
): string[] {
  const before = new Set(current);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  return next.filter((id) => {
    if (before.has(id)) return false;
    const task = byId.get(id);
    return Boolean(task && !task.recurrence);
  });
}

/**
 * One-off tasks an edit adds to a repeating event's scope: they can repeat with
 * it. Other fields changing in the same save doesn't matter.
 */
export function repeatCandidates(
  body: Record<string, unknown>,
  currentScope: string[],
  tasks: Pick<Task, "id" | "recurrence">[],
): string[] {
  if (!Array.isArray(body.taskScope)) return [];
  return addedOneOffTasks(body.taskScope as string[], currentScope, tasks);
}

/** Open tasks' estimates against the event's length, in minutes. */
export function scopeLoad(
  tasks: Pick<Task, "estimation" | "status">[],
  start: string,
  end: string,
) {
  const plannedMinutes = tasks
    .filter((task) => task.status !== "done" && task.status !== "cancelled")
    .reduce((sum, task) => sum + (task.estimation ?? 0), 0);
  const eventMinutes = Math.round(
    (Date.parse(end) - Date.parse(start)) / 60_000,
  );
  return {
    plannedMinutes,
    eventMinutes,
    overMinutes: Math.max(0, plannedMinutes - eventMinutes),
  };
}

/**
 * Where a task will be worked on: its repeating event, else its next linked
 * event (or the latest one when all are past), with day and time.
 */
export function taskEventLabel(
  taskId: string,
  links: CalendarTaskLink[],
  now: Date,
  timeZone: string,
  timeFormat: TimeFormat,
): string | null {
  const own = links.filter((link) => link.taskId === taskId);
  const repeating = own.find((link) => link.recurring);
  if (repeating) return `${repeating.title} · Repeats`;
  const sorted = [...own].sort(
    (left, right) => Date.parse(left.start) - Date.parse(right.start),
  );
  const next =
    sorted.find((link) => Date.parse(link.start) >= now.getTime()) ??
    sorted[sorted.length - 1];
  if (!next) return null;
  const start = new Date(next.start);
  const weekday = start.toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone,
  });
  const { hour, minute } = formatWallParts(start, timeZone);
  const time = formatMinuteOfDay(hour * 60 + minute, timeFormat);
  return `${next.title} · ${weekday} ${time}`;
}

/**
 * The tasks an event occurrence lists. A repeating task stands for its whole
 * series: each occurrence shows that day's task, and a later day whose task
 * isn't created yet shows an upcoming, open copy rather than the linked one's
 * status (completing today's task must not tick every occurrence). Once the
 * series stops, only dates that have a copy list it.
 */
export function scopeTasksForOccurrence<
  T extends Pick<
    Task,
    | "id"
    | "seriesId"
    | "recurrence"
    | "status"
    | "occurrenceAnchor"
    | "scheduleSlots"
  >,
>(
  taskIds: string[],
  tasks: T[],
  occurrenceStart: string | null,
  timeZone: string,
): ScopeRow<T>[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const dayOf = (iso: string) => formatWallDate(new Date(iso), timeZone);
  const day = occurrenceStart ? dayOf(occurrenceStart) : null;
  return taskIds.flatMap((scopeId): ScopeRow<T>[] => {
    const task = byId.get(scopeId);
    if (!task) return [];
    if (!day || !task.seriesId) return [{ scopeId, task, upcoming: false }];
    const sameDay = tasks.find(
      (other) =>
        other.seriesId != null &&
        other.seriesId === task.seriesId &&
        other.occurrenceAnchor != null &&
        dayOf(other.occurrenceAnchor) === day,
    );
    if (sameDay) return [{ scopeId, task: sameDay, upcoming: false }];
    const ownStart =
      task.occurrenceAnchor ??
      task.scheduleSlots.find((slot) => !slot.retiredAt)?.startAt ??
      null;
    // A stopped series only shows the copies it already has. A lone task
    // (e.g. on a one-off event) always shows.
    if (!task.recurrence) {
      const lone = !tasks.some(
        (other) => other.id !== task.id && other.seriesId === task.seriesId,
      );
      if (lone || !ownStart || dayOf(ownStart) === day) {
        return [{ scopeId, task, upcoming: false }];
      }
      return [];
    }
    if (ownStart && day > dayOf(ownStart)) {
      return [{ scopeId, task: { ...task, status: "todo" }, upcoming: true }];
    }
    return [{ scopeId, task, upcoming: false }];
  });
}

export interface ScopeRow<T> {
  scopeId: string;
  task: T;
  upcoming: boolean;
}

export interface TaskRef {
  id: string;
  spaceId: string;
}

export interface EventLinkOption {
  eventId: string;
  title: string;
  start: string;
  recurring: boolean;
  linked: boolean;
}
