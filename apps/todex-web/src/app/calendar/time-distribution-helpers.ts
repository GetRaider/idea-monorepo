import {
  DEFAULT_DAY_BOUNDS,
  formatWallDate,
  LATEST_DAY_END_MINUTE,
  MINUTES_PER_DAY,
  MINUTES_PER_WEEK,
  type DayBounds,
  type SpaceDistribution,
  type TimeAllocation,
} from "@repo/api/todex";

import { parseTimeOfDay } from "../../lib/time-format";

/** Monday first, as the page shows the week; values are `weekday` indexes (0 = Sunday). */
/** React Query key for the workspace Time Distribution. */
export const DISTRIBUTION_QUERY_KEY = ["calendar-distribution"];

export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEKDAY_LABELS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

/** 300 → "5:00". */
export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

/** "5:00" or "5" → 300; blank → 0; anything else (or over 24 h) → null. */
export function parseDuration(text: string): number | null {
  const value = text.trim();
  if (!value) return 0;
  const match = /^(\d{1,2})(?::([0-5]\d))?$/.exec(value);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2] ?? 0);
  return minutes <= MINUTES_PER_DAY ? minutes : null;
}

/**
 * "14:30" or "2:30 pm" → minutes from midnight. With `after` (a day start), a time at or
 * before it means the next morning, up to the latest allowed day end.
 */
export function parseClock(text: string, after?: number): number | null {
  const minutes = parseTimeOfDay(text);
  if (minutes === null) return null;
  if (after === undefined || minutes > after) return minutes;
  const nextMorning = minutes + MINUTES_PER_DAY;
  return nextMorning <= LATEST_DAY_END_MINUTE ? nextMorning : null;
}

export function distributionTotals(spaces: SpaceDistribution[]) {
  const bySpace = new Map<string, number>();
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const space of spaces) {
    let total = 0;
    for (const allocation of space.allocations) {
      total += allocation.minutes;
      byWeekday[allocation.weekday] =
        (byWeekday[allocation.weekday] ?? 0) + allocation.minutes;
    }
    bySpace.set(space.spaceId, total);
  }
  const week = byWeekday.reduce((sum, minutes) => sum + minutes, 0);
  return { bySpace, byWeekday, week, unallocated: MINUTES_PER_WEEK - week };
}

/**
 * Sets one weekday's allocation. A new weekday starts with no floor and the
 * allocation as its cap; floor and cap follow so floor ≤ allocation ≤ cap.
 */
export function setAllocationMinutes(
  allocations: TimeAllocation[],
  weekday: number,
  minutes: number,
): TimeAllocation[] {
  const rest = allocations.filter(
    (allocation) => allocation.weekday !== weekday,
  );
  if (minutes <= 0) return rest;
  const current = allocations.find(
    (allocation) => allocation.weekday === weekday,
  );
  const next: TimeAllocation = {
    weekday,
    minutes,
    minMinutes: Math.min(current?.minMinutes ?? 0, minutes),
    maxMinutes: Math.max(current?.maxMinutes ?? minutes, minutes),
  };
  return [...rest, next].sort((a, b) => a.weekday - b.weekday);
}

/** The time a Space gets every day; null when the weekdays differ. */
export function dailyMinutes(allocations: TimeAllocation[]): number | null {
  const [first, ...rest] = WEEK_ORDER.map(
    (weekday) =>
      allocations.find((allocation) => allocation.weekday === weekday)
        ?.minutes ?? 0,
  );
  return rest.every((minutes) => minutes === first) ? (first ?? 0) : null;
}

/** "1.5", "1,5" or "1:30" → 90. */
export function parseDailyHours(text: string): number | null {
  const decimal = /^(\d{1,2})[.,](\d{1,2})$/.exec(text.trim());
  if (!decimal) return parseDuration(text);
  const minutes = Math.round(Number(`${decimal[1]}.${decimal[2]}`) * 60);
  return minutes <= MINUTES_PER_DAY ? minutes : null;
}

/** Derived sleep: from a day's end to the next day's start. */
export function sleepMinutes(endMinute: number, nextStartMinute: number) {
  return MINUTES_PER_DAY - endMinute + nextStartMinute;
}

/** A warning when the night after a day would be shorter than the minimum. */
export function sleepWarning(
  endMinute: number,
  nextStartMinute: number,
  minMinutes: number,
) {
  const minutes = sleepMinutes(endMinute, nextStartMinute);
  if (minutes >= minMinutes) return null;
  return `Sleep would be ${formatDuration(minutes)}, under your ${formatDuration(minMinutes)} minimum.`;
}

/** The weekday defaults' nights under the minimum, keyed by the evening's weekday. */
export function shortNights(dayBounds: DayBounds[], minMinutes: number) {
  const boundsOf = (weekday: number) =>
    dayBounds.find((entry) => entry.weekday === weekday) ?? DEFAULT_DAY_BOUNDS;
  return WEEK_ORDER.flatMap((weekday) => {
    const minutes = sleepMinutes(
      boundsOf(weekday).endMinute,
      boundsOf((weekday + 1) % 7).startMinute,
    );
    return minutes < minMinutes ? [{ weekday, minutes }] : [];
  });
}

/** True when the changed event is today's occurrence of one of today's anchors (Wake Up, Sleep). */
export function anchorMovedToday(
  event: { id: string; seriesEventId: string | null; start: string },
  dayBounds: DayBounds[],
  today: string,
  timeZone: string,
) {
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const bounds = dayBounds.find((entry) => entry.weekday === weekday);
  const anchors = [bounds?.startAnchorEventId, bounds?.endAnchorEventId];
  const seriesId = event.seriesEventId ?? event.id;
  if (!anchors.includes(seriesId)) return false;
  return formatWallDate(new Date(event.start), timeZone) === today;
}

export function setAllocationLimit(
  allocations: TimeAllocation[],
  weekday: number,
  limit: "minMinutes" | "maxMinutes",
  minutes: number,
): TimeAllocation[] {
  return allocations.map((allocation) => {
    if (allocation.weekday !== weekday) return allocation;
    const value =
      limit === "minMinutes"
        ? Math.min(minutes, allocation.minutes)
        : Math.max(minutes, allocation.minutes);
    return { ...allocation, [limit]: value };
  });
}

/**
 * The draft with the workspace's current Spaces: new ones are added (as the
 * server has them), deleted ones dropped, and unsaved edits kept.
 */
export function syncDraftSpaces<T extends { spaces: SpaceDistribution[] }>(
  draft: T,
  fresh: { spaces: SpaceDistribution[] },
): T {
  const edited = new Map(draft.spaces.map((space) => [space.spaceId, space]));
  return {
    ...draft,
    spaces: fresh.spaces.map((space) => edited.get(space.spaceId) ?? space),
  };
}
