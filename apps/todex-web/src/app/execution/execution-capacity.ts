import {
  expandEventOccurrences,
  localDayStart,
  unionMinutes,
} from "@repo/api/todex";
import type {
  CalendarEvent,
  DayBounds,
  DayForDate,
  SpaceDistribution,
} from "@repo/api/todex";

/**
 * How much time a day has for tasks. With execution hours it is those, or what
 * calendar events leave of the plannable hours when that is less. Without them
 * it is what is allocated to Spaces, or all plannable hours while nothing is.
 * Null while unknown.
 */
export function dayTotalMinutes({
  spaces,
  dayBounds,
  weekday,
  day,
  busyMinutes,
}: DayTotalInput): number | null {
  const plannable = day ? day.endMinute - day.startMinute : null;
  const executionMinutes = dayBounds.find(
    (bounds) => bounds.weekday === weekday,
  )?.executionMinutes;
  if (executionMinutes && plannable != null) {
    return Math.min(executionMinutes, Math.max(0, plannable - busyMinutes));
  }
  const allocated = spaces
    .flatMap((space) => space.allocations)
    .filter((allocation) => allocation.weekday === weekday)
    .reduce((sum, allocation) => sum + allocation.minutes, 0);
  return allocated > 0 ? allocated : plannable;
}

/** Plannable minutes taken by events without tasks, with their travel time. */
export function busyEventMinutes(
  events: CalendarEvent[],
  { from, to }: { from: Date; to: Date },
): number {
  return unionMinutes(
    expandEventOccurrences(events, from, to)
      .filter(
        ({ event }) =>
          !event.allDay &&
          event.rsvpStatus !== "no" &&
          event.taskScope.length === 0,
      )
      .map(({ event, start, end }) => [
        Math.max(
          start.getTime() - event.bufferBeforeMinutes * MINUTE_MS,
          from.getTime(),
        ),
        Math.min(
          end.getTime() + event.bufferAfterMinutes * MINUTE_MS,
          to.getTime(),
        ),
      ]),
  );
}

/** The instants a day's plannable hours start and end. */
export function plannableWindow(day: DayForDate, timeZone: string) {
  const dayStart = localDayStart(day.date, timeZone).getTime();
  return {
    from: new Date(dayStart + day.startMinute * MINUTE_MS),
    to: new Date(dayStart + day.endMinute * MINUTE_MS),
  };
}

export function dayCapacity({
  totalMinutes,
  trackedMinutes,
  queuedMinutes,
}: DayCapacityInput): DayCapacity {
  if (totalMinutes == null) return { left: 0, free: 0, over: 0, percent: null };
  const left = Math.max(0, totalMinutes - trackedMinutes);
  return {
    left,
    free: Math.max(0, left - queuedMinutes),
    over: Math.max(0, queuedMinutes - left),
    percent:
      totalMinutes > 0
        ? Math.round(((trackedMinutes + queuedMinutes) / totalMinutes) * 100)
        : null,
  };
}

/** Index of the first queued task that no longer fits; null when all fit. */
export function overflowIndex(estimations: number[], leftMinutes: number) {
  let total = 0;
  const index = estimations.findIndex((estimation) => {
    total += estimation;
    return total > leftMinutes;
  });
  return index < 0 ? null : index;
}

const MINUTE_MS = 60_000;

interface DayTotalInput {
  spaces: Pick<SpaceDistribution, "allocations">[];
  dayBounds: Pick<DayBounds, "weekday" | "executionMinutes">[];
  weekday: number;
  day: Pick<DayForDate, "startMinute" | "endMinute"> | undefined;
  /** Plannable time that calendar events without tasks take. */
  busyMinutes: number;
}

interface DayCapacityInput {
  /** Null when the day has no known capacity. */
  totalMinutes: number | null;
  trackedMinutes: number;
  queuedMinutes: number;
}

interface DayCapacity {
  left: number;
  free: number;
  over: number;
  /** Tracked and queued time as a share of the day; over 100 on overflow, null without a day. */
  percent: number | null;
}
