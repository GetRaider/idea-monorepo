import { z } from "zod";

import type { CalendarEvent } from "./calendar.ts";
import { addDaysToDate, wallTimeToUtc } from "./calendar-time.ts";
import { expandRecurrenceStarts } from "./recurrence.ts";

const LocalDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const MAX_OVERVIEW_DAYS = 31;

/** Local dates, both inclusive, at most 31 days. */
export const TimeOverviewQuerySchema = z
  .object({
    from: LocalDateSchema,
    to: LocalDateSchema,
    timeZone: z.string().trim().min(1).max(100),
  })
  .refine((query) => query.from <= query.to, {
    message: "to must be on or after from",
  })
  .refine((query) => dayCount(query.from, query.to) <= MAX_OVERVIEW_DAYS, {
    message: `At most ${MAX_OVERVIEW_DAYS} days`,
  });

export const SpaceDayTimeSchema = z.object({
  spaceId: z.string(),
  /** Minutes from the Time Distribution for this weekday. */
  allocated: z.number().int().min(0),
  /** Minutes of timed events in the Space on this day. */
  planned: z.number().int().min(0),
  /** Minutes of execution sessions in the Space on this day. */
  actual: z.number().int().min(0),
});

export const TimeOverviewSchema = z.object({
  days: z.array(
    z.object({
      date: LocalDateSchema,
      /** 0 = Sunday … 6 = Saturday. */
      weekday: z.number().int().min(0).max(6),
      spaces: z.array(SpaceDayTimeSchema),
    }),
  ),
});

/**
 * Allocated, planned and actual minutes per Space for each local day in
 * `from`–`to`. Overlapping time in one Space counts once.
 */
export function buildTimeOverview(input: {
  from: string;
  to: string;
  timeZone: string;
  now: Date;
  allocations: { spaceId: string; weekday: number; minutes: number }[];
  planned: SpaceInterval[];
  actual: SpaceInterval[];
}): TimeOverview {
  const days: TimeOverview["days"] = [];
  for (let date = input.from; date <= input.to; date = addDaysToDate(date, 1)) {
    const weekday = weekdayOf(date);
    const dayStart = localDayStart(date, input.timeZone).getTime();
    const dayEnd = localDayStart(
      addDaysToDate(date, 1),
      input.timeZone,
    ).getTime();
    const minutes = (intervals: SpaceInterval[], spaceId: string) =>
      unionMinutes(
        intervals
          .filter((interval) => interval.spaceId === spaceId)
          .map((interval) => [
            Math.max(interval.start.getTime(), dayStart),
            Math.min((interval.end ?? input.now).getTime(), dayEnd),
          ]),
      );
    const allocatedBySpace = new Map(
      input.allocations
        .filter((row) => row.weekday === weekday)
        .map((row) => [row.spaceId, row.minutes]),
    );
    const spaceIds = uniqueInOrder([
      ...allocatedBySpace.keys(),
      ...input.planned.map((interval) => interval.spaceId),
      ...input.actual.map((interval) => interval.spaceId),
    ]);
    const spaces = spaceIds
      .map((spaceId) => ({
        spaceId,
        allocated: allocatedBySpace.get(spaceId) ?? 0,
        planned: minutes(input.planned, spaceId),
        actual: minutes(input.actual, spaceId),
      }))
      .filter((row) => row.allocated + row.planned + row.actual > 0);
    days.push({ date, weekday, spaces });
  }
  return { days };
}

/**
 * Timed events with a Space that touch `rangeStart`–`rangeEnd`, with each
 * series expanded and its moved or cancelled occurrences applied.
 */
export function plannedIntervals(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
): SpaceInterval[] {
  return expandEventOccurrences(events, rangeStart, rangeEnd).flatMap(
    ({ event, start, end }) =>
      event.allDay || !event.spaceId
        ? []
        : [{ spaceId: event.spaceId, start, end }],
  );
}

/**
 * Every occurrence that overlaps `rangeStart`–`rangeEnd`: one-off events,
 * and each series expanded with its moved occurrences applied. Cancelled
 * occurrences are left out. Keys match the calendar grid's event blocks.
 */
export function expandEventOccurrences(
  events: CalendarEvent[],
  rangeStart: Date,
  rangeEnd: Date,
): EventOccurrence[] {
  const exceptions = events.filter((event) => event.seriesEventId);
  const occurrences: EventOccurrence[] = [];
  const add = (occurrence: EventOccurrence) => {
    if (occurrence.event.cancelled) return;
    if (occurrence.start >= rangeEnd || occurrence.end <= rangeStart) return;
    occurrences.push(occurrence);
  };
  for (const event of events) {
    if (event.seriesEventId) continue;
    const start = new Date(event.start);
    const end = new Date(event.end);
    if (!event.recurrence) {
      add({ key: event.id, event, master: null, originalStart: null, start, end });
      continue;
    }
    const duration = end.getTime() - start.getTime();
    const starts = expandRecurrenceStarts({
      start,
      rule: event.recurrence,
      rangeStart: new Date(rangeStart.getTime() - duration),
      rangeEnd,
    });
    for (const occurrenceStart of starts) {
      const originalStart = occurrenceStart.toISOString();
      const exception = exceptions.find(
        (item) =>
          item.seriesEventId === event.id &&
          item.originalStart != null &&
          new Date(item.originalStart).getTime() === occurrenceStart.getTime(),
      );
      const source = exception ?? event;
      add({
        key: `${source.id}@${originalStart}`,
        event: source,
        master: event,
        originalStart,
        start: exception ? new Date(exception.start) : occurrenceStart,
        end: exception
          ? new Date(exception.end)
          : new Date(occurrenceStart.getTime() + duration),
      });
    }
  }
  return occurrences;
}

/** Minutes covered by the ranges (in ms); overlapping time counts once. */
export function unionMinutes(ranges: number[][]) {
  const sorted = ranges
    .filter(([start, end]) => (end ?? 0) > (start ?? 0))
    .sort((left, right) => (left[0] ?? 0) - (right[0] ?? 0));
  let total = 0;
  let cursor = -Infinity;
  for (const [start = 0, end = 0] of sorted) {
    const from = Math.max(start, cursor);
    if (end > from) total += end - from;
    cursor = Math.max(cursor, end);
  }
  return Math.round(total / 60_000);
}

/** The instant a local date starts in `timeZone`. */
export function localDayStart(date: string, timeZone: string) {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return wallTimeToUtc({ year, month, day, timeZone });
}

function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

function dayCount(from: string, to: string) {
  return (
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000 +
    1
  );
}

function uniqueInOrder(values: string[]) {
  return [...new Set(values)];
}

export type TimeOverviewQuery = z.infer<typeof TimeOverviewQuerySchema>;
export type TimeOverview = z.infer<typeof TimeOverviewSchema>;
export type SpaceDayTime = z.infer<typeof SpaceDayTimeSchema>;

export interface EventOccurrence {
  /** `${row id}@${original start}` for a series occurrence, else the event id. */
  key: string;
  /** The row that holds this occurrence: a moved occurrence, the series master or a one-off event. */
  event: CalendarEvent;
  /** The series master for a series occurrence, else null. */
  master: CalendarEvent | null;
  /** Where the series puts this occurrence; null for a one-off event. */
  originalStart: string | null;
  start: Date;
  end: Date;
}

export interface SpaceInterval {
  spaceId: string;
  start: Date;
  /** null = still running; counted up to `now`. */
  end: Date | null;
}
