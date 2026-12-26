import {
  expandRecurrenceStarts,
  type CalendarEvent,
  type ScheduleSlot,
  type Space,
  type Task,
} from "@repo/api/todex";

import {
  eventBlocks,
  taskSlotBlock,
  type CalendarBlock,
} from "./calendar-blocks";

/** Unsaved changes are only discarded on purpose, with ✕ or Esc. */
export function closesOnOutsideClick(click: {
  dirty: boolean;
  /** Inside the popover, or in a menu or dialog it opened. */
  inside: boolean;
}) {
  return !click.dirty && !click.inside;
}

/**
 * When the linked event happens. A link to a whole series means its next
 * occurrence, since its first one may be long past.
 */
export function eventLinkTime(
  event: CalendarEvent,
  occurrence: string | null,
  now: Date,
) {
  const first = new Date(event.start);
  const duration = Date.parse(event.end) - first.getTime();
  const start = event.recurrence
    ? (validDate(occurrence) ?? nextOccurrence(event, now) ?? first)
    : first;
  return { start, end: new Date(start.getTime() + duration) };
}

/** The date the grid has to go to for the linked block; null when it already shows it. */
export function eventLinkMove(
  time: { start: Date; end: Date },
  visible: { from: Date; to: Date },
) {
  const shown = time.start < visible.to && time.end > visible.from;
  return shown ? null : time.start;
}

/** The linked event as a block, whether or not the filters show it on the grid. */
export function eventLinkBlock(input: {
  event: CalendarEvent;
  /** The start `eventLinkTime` gave. */
  start: Date;
  events: CalendarEvent[];
  boards: Space[];
  visible: { from: Date; to: Date };
  timeZone: string;
}): CalendarBlock | null {
  const { event, start, events, boards, visible, timeZone } = input;
  if (event.cancelled) return null;
  if (event.recurrence) {
    const occurrence = `@${start.toISOString()}`;
    return (
      eventBlocks(events, boards, visible.from, visible.to, timeZone).find(
        (block) =>
          block.seriesEventId === event.id && block.key.endsWith(occurrence),
      ) ?? null
    );
  }
  const listed = eventBlocks(
    events,
    boards,
    visible.from,
    visible.to,
    timeZone,
  ).find((block) => block.eventId === event.id);
  if (listed) return listed;
  // An occurrence moved away from its series' dates is not expanded with them.
  const [block] = eventBlocks(
    [{ ...event, seriesEventId: null }],
    boards,
    visible.from,
    visible.to,
    timeZone,
  );
  if (!block) return null;
  if (!event.seriesEventId) return block;
  return { ...block, series: true, seriesEventId: event.seriesEventId };
}

/**
 * The task as the block its popover edits, whether or not the grid shows it. An
 * unscheduled task gets a suggested time, starting now, and no slot id.
 */
export function taskPopoverBlock(input: {
  task: Task;
  boards: Space[];
  visible: { from: Date; to: Date };
  now: Date;
}): CalendarBlock {
  const { task, boards, visible, now } = input;
  const slot = popoverSlot(task.scheduleSlots, visible, now) ?? {
    id: null,
    startAt: now.toISOString(),
    endAt: new Date(
      now.getTime() + (task.estimation ?? DEFAULT_TASK_MINUTES) * 60_000,
    ).toISOString(),
  };
  return taskSlotBlock(task, slot, boards);
}

/** A slot the grid already shows, else any: the current or next one, else the last. */
function popoverSlot(
  slots: ScheduleSlot[],
  visible: { from: Date; to: Date },
  now: Date,
) {
  const active = slots
    .filter((slot) => slot.retiredAt == null)
    .sort(
      (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
    );
  const shown = active.filter(
    (slot) =>
      new Date(slot.startAt) < visible.to &&
      new Date(slot.endAt) > visible.from,
  );
  const candidates = shown.length > 0 ? shown : active;
  return (
    candidates.find((slot) => new Date(slot.endAt) > now) ?? candidates.at(-1)
  );
}

/** The first quarter hour at or after `from` with room for `minutes`, within that day. */
export function nextFreeSlot(
  blocks: CalendarBlock[],
  from: Date,
  minutes: number,
) {
  const duration = minutes * 60_000;
  const dayEnd = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + 1,
  ).getTime();
  const busy = blocks
    .filter(
      (block) =>
        !block.allDay &&
        (block.kind === "event" || block.kind === "task") &&
        block.rsvpStatus !== "no",
    )
    .sort((left, right) => left.start.getTime() - right.start.getTime());
  const earliest = quarterHourFrom(from.getTime());
  let start = earliest;
  for (const block of busy) {
    if (block.start.getTime() >= start + duration) break;
    if (block.end.getTime() > start) {
      start = quarterHourFrom(block.end.getTime());
    }
  }
  // A full day still opens the popover, on top of what is there.
  if (start + duration > dayEnd) {
    start = Math.min(earliest, dayEnd - duration);
  }
  return { start: new Date(start), end: new Date(start + duration) };
}

function quarterHourFrom(time: number) {
  return Math.ceil(time / QUARTER_HOUR_MS) * QUARTER_HOUR_MS;
}

function nextOccurrence(event: CalendarEvent, now: Date) {
  if (!event.recurrence) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [start] = expandRecurrenceStarts({
    start: new Date(event.start),
    rule: event.recurrence,
    rangeStart: today,
    rangeEnd: new Date(today.getFullYear() + 2, today.getMonth(), 1),
    limit: 1,
  });
  return start ?? null;
}

function validDate(iso: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

const QUARTER_HOUR_MS = 15 * 60_000;
export const DEFAULT_TASK_MINUTES = 30;
