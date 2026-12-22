import type {
  CalendarEvent,
  CreateCalendarEventTemplateBody,
  Task,
} from "@repo/api/todex";

import { isClosedStatus } from "../planning/task-helpers";
import { blockTaskScope, type CalendarBlock } from "./calendar-blocks";
import { scopeTasksForOccurrence } from "./calendar-task-events";

/**
 * The open tasks Start session sends for a block; empty when it can't start one.
 * An upcoming occurrence's task does not exist yet, so it is left out.
 */
export function sessionTaskIds(
  block: CalendarBlock,
  events: CalendarEvent[],
  tasks: Task[],
  timeZone: string,
): string[] {
  if (block.kind === "task") {
    const task = tasks.find((item) => item.id === block.taskId);
    return task && !isClosedStatus(task.status) ? [task.id] : [];
  }
  if (block.kind !== "event" || !block.spaceId) return [];
  const open = scopeTasksForOccurrence(
    blockTaskScope(block, events),
    tasks,
    block.originalStart ?? block.start.toISOString(),
    timeZone,
  ).filter((row) => !row.upcoming && !isClosedStatus(row.task.status));
  // Two linked copies of one series both stand for that day's task.
  return [...new Set(open.map((row) => row.task.id))];
}

/** The event as a block for To schedule → Blocks, which can last 15 minutes to a day. */
export function reusableBlock(
  block: CalendarBlock,
  events: CalendarEvent[],
): CreateCalendarEventTemplateBody {
  const minutes = Math.round(
    (block.end.getTime() - block.start.getTime()) / 60_000,
  );
  return {
    title: block.title,
    durationMinutes: Math.min(
      Math.max(minutes, MIN_BLOCK_MINUTES),
      MAX_BLOCK_MINUTES,
    ),
    spaceId: block.spaceId,
    description:
      events.find((event) => event.id === block.eventId)?.description ?? "",
    taskScope: blockTaskScope(block, events),
  };
}

/** Where New task here and New event here start: an hour, within that day. */
export function newSlotAt(start: Date) {
  const midnight = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
  );
  const end = Math.min(
    start.getTime() + NEW_SLOT_MINUTES * 60_000,
    midnight.getTime(),
  );
  return { start, end: new Date(end) };
}

/** The Going? answer all event blocks share (no answer counts as yes); null when mixed. */
export function sharedRsvp(blocks: CalendarBlock[]) {
  const answers = new Set(
    blocks
      .filter((block) => block.kind === "event")
      .map((block) => block.rsvpStatus ?? "yes"),
  );
  return answers.size === 1 ? ([...answers][0] ?? null) : null;
}

/** The address that opens the block's popover; null when it has none. */
export function blockPath(block: CalendarBlock) {
  if (block.kind === "task" && block.taskId) {
    return `${CALENDAR_PATH}?task=${encodeURIComponent(block.taskId)}`;
  }
  const eventId = block.originalStart ? block.seriesEventId : block.eventId;
  if (!eventId) return null;
  const search = block.originalStart
    ? `?occurrence=${encodeURIComponent(block.originalStart)}`
    : "";
  return `${CALENDAR_PATH}/events/${eventId}${search}`;
}

const CALENDAR_PATH = "/calendar";
const MIN_BLOCK_MINUTES = 15;
const MAX_BLOCK_MINUTES = 24 * 60;
const NEW_SLOT_MINUTES = 60;
