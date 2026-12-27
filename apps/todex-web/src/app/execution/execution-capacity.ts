import type { DayForDate, SpaceDistribution } from "@repo/api/todex";

/**
 * How much time a day has: what is allocated to Spaces, or all plannable hours
 * while nothing is.
 */
export function dayTotalMinutes(
  spaces: Pick<SpaceDistribution, "allocations">[],
  weekday: number,
  day: Pick<DayForDate, "startMinute" | "endMinute"> | undefined,
): number {
  const allocated = spaces
    .flatMap((space) => space.allocations)
    .filter((allocation) => allocation.weekday === weekday)
    .reduce((sum, allocation) => sum + allocation.minutes, 0);
  if (allocated > 0 || !day) return allocated;
  return day.endMinute - day.startMinute;
}

export function dayCapacity({
  totalMinutes,
  trackedMinutes,
  queuedMinutes,
}: DayCapacityInput): DayCapacity {
  const left = Math.max(0, totalMinutes - trackedMinutes);
  if (totalMinutes <= 0) return { left: 0, free: 0, over: 0, percent: 0 };
  return {
    left,
    free: Math.max(0, left - queuedMinutes),
    over: Math.max(0, queuedMinutes - left),
    percent: Math.round(
      ((trackedMinutes + queuedMinutes) / totalMinutes) * 100,
    ),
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

interface DayCapacityInput {
  /** 0 when the day has no known capacity. */
  totalMinutes: number;
  trackedMinutes: number;
  queuedMinutes: number;
}

interface DayCapacity {
  left: number;
  free: number;
  over: number;
  /** Tracked and queued time as a share of the day; over 100 on overflow. */
  percent: number;
}
