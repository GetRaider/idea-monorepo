import type { CalendarEvent, CalendarTaskLink } from "@repo/api/todex";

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
