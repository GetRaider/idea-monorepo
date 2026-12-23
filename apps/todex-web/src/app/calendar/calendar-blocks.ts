import {
  expandRecurrenceStarts,
  formatWallDate,
  resolveAutoscaleMode,
  type AutoscaleLock,
  type CalendarEvent,
  type CalendarRsvpStatus,
  type ExecutionCalendar,
  type Space,
  type ResolvedAutoscaleMode,
  type CalendarTaskLink,
  type Task,
  type TaskCalendarPreview,
} from "@repo/api/todex";

import {
  sessionDisplayTitle,
  splitIntervalAtLocalMidnight,
} from "./calendar-actual";
import { AUTOSCALE_MODE_LABELS } from "./calendar-autoscale-helpers";
import type { CalendarFilters } from "./calendar-view-state";
import { formatDuration } from "./time-distribution-helpers";

export const NEUTRAL_BLOCK_COLOR = "#7c7c86";

/**
 * Hover text for an event block: its Space, autoscale mode and share of the
 * Space's allocation for that weekday. null for anything but events.
 */
export function blockHint(
  block: CalendarBlock,
  spaces: { id: string; name: string }[],
  distribution: {
    spaceId: string;
    allocations: { weekday: number; minutes: number }[];
  }[],
  timeZone: string,
): string | null {
  if (block.kind !== "event" || !block.autoscale) return null;
  const mode = AUTOSCALE_MODE_LABELS[block.autoscale.mode];
  const space = spaces.find((item) => item.id === block.spaceId);
  if (!block.spaceId) return `No Space · ${mode}`;
  const name = space?.name ?? "Unknown Space";
  const minutes = Math.round(
    (block.end.getTime() - block.start.getTime()) / 60_000,
  );
  const weekday = new Date(
    `${formatWallDate(block.start, timeZone)}T00:00:00.000Z`,
  ).getUTCDay();
  const allocated =
    distribution
      .find((item) => item.spaceId === block.spaceId)
      ?.allocations.find((row) => row.weekday === weekday)?.minutes ?? 0;
  if (allocated === 0) {
    return `${name} · ${mode} · ${formatDuration(minutes)}, nothing allocated`;
  }
  const share = Math.round((minutes / allocated) * 100);
  return `${name} · ${mode} · ${formatDuration(minutes)} of ${formatDuration(allocated)} (${share}%)`;
}

export function blocksForRange(
  events: CalendarEvent[],
  tasks: Task[],
  sessions: ExecutionCalendar["sessions"],
  spaces: Space[],
  rangeStart: Date,
  rangeEnd: Date,
  now: Date,
  timeZone: string,
  previews: TaskCalendarPreview[] = [],
  locks: AutoscaleLock[] = [],
): CalendarBlock[] {
  return [
    ...eventBlocks(events, spaces, rangeStart, rangeEnd, timeZone, locks),
    ...taskBlocks(tasks, events, spaces, rangeStart, rangeEnd),
    ...previewBlocks(previews, tasks, rangeStart, rangeEnd),
    ...sessionBlocks(sessions, rangeStart, rangeEnd, now, timeZone),
  ];
}

export function eventBlocks(
  events: CalendarEvent[],
  spaces: Space[],
  rangeStart: Date,
  rangeEnd: Date,
  timeZone: string,
  locks: AutoscaleLock[] = [],
): CalendarBlock[] {
  const exceptions = events.filter((event) => event.seriesEventId);
  const blocks: CalendarBlock[] = [];
  for (const event of events) {
    if (event.seriesEventId || event.cancelled) continue;
    if (event.recurrence) {
      const duration =
        new Date(event.end).getTime() - new Date(event.start).getTime();
      const starts = expandRecurrenceStarts({
        start: new Date(event.start),
        rule: event.recurrence,
        rangeStart,
        rangeEnd,
      });
      for (const start of starts) {
        const exception = exceptions.find(
          (item) =>
            item.seriesEventId === event.id &&
            item.originalStart != null &&
            new Date(item.originalStart).getTime() === start.getTime(),
        );
        if (exception?.cancelled) continue;
        const source = exception ?? event;
        const seriesLocks = locks.filter((lock) => lock.eventId === event.id);
        blocks.push(
          plannedBlock({
            key: `${source.id}@${start.toISOString()}`,
            kind: "event",
            eventId: source.id,
            taskId: null,
            slotId: null,
            title: source.title,
            start: exception ? new Date(exception.start) : start,
            end: exception
              ? new Date(exception.end)
              : new Date(start.getTime() + duration),
            allDay: source.allDay,
            color: spaceColor(source.spaceId, spaces),
            rsvpStatus: source.rsvpStatus,
            originalStart: exception ? null : start.toISOString(),
            readOnly: !source.organizerSelf,
            series: true,
            seriesEventId: event.id,
            spaceId: source.spaceId,
            buffer: bufferOf(source),
            autoscale: resolveAutoscaleMode({
              event: source,
              master: exception ? event : null,
              date: formatWallDate(start, timeZone),
              locks: seriesLocks,
            }),
          }),
        );
      }
      continue;
    }
    const start = new Date(event.start);
    const end = new Date(event.end);
    if (start < rangeEnd && end > rangeStart) {
      blocks.push(
        plannedBlock({
          key: event.id,
          kind: "event",
          eventId: event.id,
          taskId: null,
          slotId: null,
          title: event.title,
          start,
          end,
          allDay: event.allDay,
          color: spaceColor(event.spaceId, spaces),
          rsvpStatus: event.rsvpStatus,
          originalStart: null,
          readOnly: !event.organizerSelf,
          series: Boolean(event.rawRrule),
          seriesEventId: event.id,
          spaceId: event.spaceId,
          buffer: bufferOf(event),
          autoscale: resolveAutoscaleMode({
            event,
            date: formatWallDate(start, timeZone),
            locks: [],
          }),
        }),
      );
    }
  }
  return blocks;
}

export function visibleBlocks(
  blocks: CalendarBlock[],
  filters: CalendarFilters,
  mode: CalendarMode,
): CalendarBlock[] {
  return blocks.filter((block) => {
    if (mode === "planned" && block.lane === "actual") return false;
    if (mode === "actual" && block.lane === "planned") return false;
    if (block.kind === "rescale") return true;
    if (block.spaceId && filters.hiddenSpaceIds.includes(block.spaceId)) {
      return false;
    }
    if (block.kind === "session") return true;
    if (
      block.kind === "task" ||
      block.kind === "preview" ||
      block.kind === "due"
    ) {
      return filters.tasks;
    }
    return filters.events && (filters.busy || !block.readOnly);
  });
}

/**
 * Open tasks on the all-day row of the day they are due. Tasks on an event count
 * too. A task that already fills that day is left out, so it shows once.
 */
export function dueTaskBlocks(
  tasks: Task[],
  spaces: Space[],
  rangeStart: Date,
  rangeEnd: Date,
  planned: CalendarBlock[] = [],
): CalendarBlock[] {
  return tasks.flatMap((task) => {
    if (
      !task.dueDate ||
      task.status === "done" ||
      task.status === "cancelled"
    ) {
      return [];
    }
    const start = localDayStart(new Date(task.dueDate));
    const end = nextLocalDay(start);
    if (start >= rangeEnd || end <= rangeStart) return [];
    const shown = planned.some(
      (block) =>
        block.taskId === task.id &&
        block.allDay &&
        block.start < end &&
        block.end > start,
    );
    if (shown) return [];
    return [
      plannedBlock({
        key: `due:${task.id}`,
        kind: "due",
        eventId: null,
        taskId: task.id,
        slotId: null,
        title: task.summary,
        start,
        end,
        allDay: true,
        color: spaceColor(task.spaceId, spaces),
        rsvpStatus: null,
        originalStart: null,
        readOnly: true,
        series: false,
        seriesEventId: null,
        spaceId: task.spaceId,
        task: { key: task.taskKey, status: task.status },
      }),
    ];
  });
}

/** Swaps the all-day blocks for one "N items" block per day that has any. */
export function collapseAllDay(
  blocks: CalendarBlock[],
  rangeStart: Date,
  rangeEnd: Date,
): CalendarBlock[] {
  const allDay = blocks.filter((block) => block.allDay);
  const collapsed = blocks.filter((block) => !block.allDay);
  let start = localDayStart(rangeStart);
  while (start < rangeEnd) {
    const end = nextLocalDay(start);
    const count = allDay.filter(
      (block) => block.start < end && block.end > start,
    ).length;
    if (count > 0) {
      collapsed.push(
        plannedBlock({
          key: `summary:${start.toISOString()}`,
          kind: "summary",
          eventId: null,
          taskId: null,
          slotId: null,
          title: count === 1 ? "1 item" : `${count} items`,
          start,
          end,
          allDay: true,
          color: NEUTRAL_BLOCK_COLOR,
          rsvpStatus: null,
          originalStart: null,
          readOnly: true,
          series: false,
          seriesEventId: null,
          spaceId: null,
        }),
      );
    }
    start = end;
  }
  return collapsed;
}

function localDayStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function nextLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

/** One slot of a task as a block; a null slot id stands for a time it does not have yet. */
export function taskSlotBlock(
  task: Task,
  slot: { id: string | null; startAt: string; endAt: string },
  spaces: Space[],
): CalendarBlock {
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  return plannedBlock({
    key: `task:${task.id}:${slot.id ?? "unscheduled"}`,
    kind: "task",
    eventId: null,
    taskId: task.id,
    slotId: slot.id,
    title: task.summary,
    description: task.description,
    start,
    end,
    allDay: end.getTime() - start.getTime() >= 24 * 60 * 60_000,
    color: spaceColor(task.spaceId, spaces),
    rsvpStatus: null,
    originalStart: null,
    readOnly: false,
    series: task.seriesId !== null,
    seriesEventId: null,
    spaceId: task.spaceId,
    task: { key: task.taskKey, status: task.status },
  });
}

function taskBlocks(
  tasks: Task[],
  events: CalendarEvent[],
  spaces: Space[],
  rangeStart: Date,
  rangeEnd: Date,
): CalendarBlock[] {
  const scopedTaskIds = taskIdsCoveredByEvents(events);
  const blocks: CalendarBlock[] = [];
  const summaryById = new Map(tasks.map((task) => [task.id, task.summary]));
  for (const task of tasks) {
    if (
      task.status === "done" ||
      task.status === "cancelled" ||
      scopedTaskIds.has(task.id)
    ) {
      continue;
    }
    const parentSummary = task.parentTaskId
      ? summaryById.get(task.parentTaskId)
      : undefined;
    const title = parentSummary
      ? `${parentSummary} / ${task.summary}`
      : task.summary;
    for (const slot of task.scheduleSlots) {
      if (slot.retiredAt) continue;
      const start = new Date(slot.startAt);
      const end = new Date(slot.endAt);
      if (start >= rangeEnd || end <= rangeStart) continue;
      blocks.push({ ...taskSlotBlock(task, slot, spaces), title });
    }
  }
  return blocks;
}

function previewBlocks(
  previews: TaskCalendarPreview[],
  tasks: Task[],
  rangeStart: Date,
  rangeEnd: Date,
): CalendarBlock[] {
  const blocks: CalendarBlock[] = [];
  const spaceBySeries = new Map(
    tasks.map((task) => [task.seriesId, task.spaceId]),
  );
  for (const preview of previews) {
    preview.slots.forEach((slot, index) => {
      const start = new Date(slot.startAt);
      const end = new Date(slot.endAt);
      if (start >= rangeEnd || end <= rangeStart) return;
      blocks.push(
        plannedBlock({
          key: `preview:${preview.occurrenceKey}:${index}`,
          kind: "preview",
          eventId: null,
          taskId: null,
          slotId: null,
          title: preview.title,
          start,
          end,
          allDay: end.getTime() - start.getTime() >= 24 * 60 * 60_000,
          color: NEUTRAL_BLOCK_COLOR,
          rsvpStatus: null,
          originalStart: null,
          readOnly: true,
          series: true,
          seriesEventId: null,
          spaceId: spaceBySeries.get(preview.seriesId) ?? null,
        }),
      );
    });
  }
  return blocks;
}

function sessionBlocks(
  sessions: ExecutionCalendar["sessions"],
  rangeStart: Date,
  rangeEnd: Date,
  now: Date,
  timeZone: string,
): CalendarBlock[] {
  const blocks: CalendarBlock[] = [];
  for (const session of sessions) {
    const title = sessionDisplayTitle(session);
    session.slices.forEach((slice, sliceIndex) => {
      const pieces = splitIntervalAtLocalMidnight(slice, timeZone, now);
      pieces.forEach((piece, pieceIndex) => {
        if (piece.start >= rangeEnd || piece.end <= rangeStart) return;
        blocks.push({
          key: `session:${session.id}:${sliceIndex}:${pieceIndex}`,
          kind: "session",
          lane: "actual",
          eventId: null,
          taskId: null,
          slotId: null,
          sessionId: session.id,
          title,
          description: "",
          start: piece.start,
          end: piece.end,
          allDay: false,
          color: session.color,
          rsvpStatus: null,
          originalStart: null,
          readOnly: true,
          series: false,
          seriesEventId: null,
          spaceId: session.spaceId,
          autoscale: null,
          live: slice.endedAt == null && pieceIndex === pieces.length - 1,
        });
      });
    });
  }
  return blocks;
}

function plannedBlock(
  block: Omit<
    CalendarBlock,
    "lane" | "sessionId" | "description" | "autoscale"
  > & {
    description?: string;
    autoscale?: ResolvedAutoscaleMode | null;
  },
): CalendarBlock {
  return {
    ...block,
    description: block.description ?? "",
    autoscale: block.autoscale ?? null,
    lane: "planned",
    sessionId: null,
  };
}

/** Tasks linked to any event, in any week, live in that event's scope instead of the grid. */
export function unlinkedTasks(tasks: Task[], links: CalendarTaskLink[]) {
  if (links.length === 0) return tasks;
  const linked = new Set(links.map((link) => link.taskId));
  const series = linkedSeries(links);
  return tasks.filter(
    (task) =>
      !linked.has(task.id) && !(task.seriesId && series.has(task.seriesId)),
  );
}

/**
 * A repeating task linked to a repeating event lives inside that event, so its
 * upcoming occurrences don't get blocks of their own either.
 */
export function unlinkedPreviews(
  previews: TaskCalendarPreview[],
  links: CalendarTaskLink[],
) {
  const series = linkedSeries(links);
  if (series.size === 0) return previews;
  return previews.filter((preview) => !series.has(preview.seriesId));
}

function linkedSeries(links: CalendarTaskLink[]) {
  return new Set(
    links.flatMap((link) =>
      link.recurring && link.taskSeriesId ? [link.taskSeriesId] : [],
    ),
  );
}

export function taskIdsCoveredByEvents(events: CalendarEvent[]) {
  return new Set(
    events.flatMap((event) => (event.cancelled ? [] : event.taskScope)),
  );
}

function spaceColor(spaceId: string | null, spaces: Space[]) {
  if (!spaceId) return NEUTRAL_BLOCK_COLOR;
  return (
    spaces.find((space) => space.id === spaceId)?.color ?? NEUTRAL_BLOCK_COLOR
  );
}

/** An occurrence's own scope when it was edited on its own, else its series'. */
export function blockTaskScope(block: CalendarBlock, events: CalendarEvent[]) {
  const own = events.find((event) => event.id === block.eventId);
  if (own) return own.taskScope;
  const series = events.find((event) => event.id === block.seriesEventId);
  return series?.taskScope ?? [];
}

/** How many scope tasks fit in an event block under its title and time. */
export function scopeTaskLimit(blockHeight: number) {
  if (blockHeight < SCOPE_MIN_BLOCK_HEIGHT) return 0;
  return Math.max(1, Math.floor((blockHeight - SCOPE_TOP) / SCOPE_ROW_HEIGHT));
}

const SCOPE_MIN_BLOCK_HEIGHT = 70;
const SCOPE_TOP = 44;
const SCOPE_ROW_HEIGHT = 18;

/** Read-only striped blocks for the travel time before and after buffered events. */
export function bufferBlocks(blocks: CalendarBlock[]): CalendarBlock[] {
  const minute = 60_000;
  return blocks.flatMap((block) => {
    if (block.kind !== "event" || block.allDay || !block.buffer) return [];
    const edge = (side: "before" | "after", start: Date, end: Date) => ({
      ...block,
      key: `buffer:${block.key}:${side}`,
      kind: "buffer" as const,
      title: "",
      description: "",
      start,
      end,
      readOnly: true,
      autoscale: null,
      buffer: undefined,
    });
    const { before, after } = block.buffer;
    return [
      ...(before > 0
        ? [
            edge(
              "before",
              new Date(block.start.getTime() - before * minute),
              block.start,
            ),
          ]
        : []),
      ...(after > 0
        ? [
            edge(
              "after",
              block.end,
              new Date(block.end.getTime() + after * minute),
            ),
          ]
        : []),
    ];
  });
}

function bufferOf(event: CalendarEvent) {
  const before = event.bufferBeforeMinutes ?? 0;
  const after = event.bufferAfterMinutes ?? 0;
  return before > 0 || after > 0 ? { before, after } : undefined;
}

export interface CalendarBlock {
  key: string;
  /**
   * "rescale" = where a rescale preview would put an event. "due" = a task on
   * its due date. "summary" = the item count of a day in the collapsed row.
   */
  kind:
    | "event"
    | "task"
    | "session"
    | "preview"
    | "rescale"
    | "buffer"
    | "due"
    | "summary";
  lane: "planned" | "actual";
  eventId: string | null;
  taskId: string | null;
  slotId: string | null;
  sessionId: string | null;
  title: string;
  description: string;
  start: Date;
  end: Date;
  allDay: boolean;
  color: string;
  rsvpStatus: CalendarRsvpStatus | null;
  originalStart: string | null;
  readOnly: boolean;
  series: boolean;
  seriesEventId: string | null;
  spaceId: string | null;
  /** How autoscale treats this event occurrence; null for anything but events. */
  autoscale: ResolvedAutoscaleMode | null;
  /** Travel minutes around an event, drawn as striped edges. */
  buffer?: { before: number; after: number };
  /** Set for task and due blocks. */
  task?: { key: string; status: Task["status"] };
  /** A session slice that is still running. */
  live?: boolean;
}

export type CalendarMode = "planned" | "actual" | "both";
