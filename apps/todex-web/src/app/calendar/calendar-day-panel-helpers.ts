import {
  addDaysToDate,
  MINUTES_PER_WEEK,
  type TimeOverview,
} from "@repo/api/todex";

import { formatDuration } from "./time-distribution-helpers";

/**
 * Per-Space totals over every day in the overview, in the Spaces' own order
 * (Spaces the list doesn't know come last). `left` is allocated minus actual.
 */
export function summarizeOverview(
  overview: TimeOverview,
  spaces: { id: string; name: string; color: string }[],
): OverviewSummary {
  const sums = new Map<
    string,
    { allocated: number; planned: number; actual: number }
  >();
  for (const day of overview.days) {
    for (const row of day.spaces) {
      const sum = sums.get(row.spaceId) ?? {
        allocated: 0,
        planned: 0,
        actual: 0,
      };
      sum.allocated += row.allocated;
      sum.planned += row.planned;
      sum.actual += row.actual;
      sums.set(row.spaceId, sum);
    }
  }
  const order = (spaceId: string) => {
    const index = spaces.findIndex((space) => space.id === spaceId);
    return index === -1 ? spaces.length : index;
  };
  const rows = [...sums.entries()]
    .sort(([left], [right]) => order(left) - order(right))
    .map(([spaceId, sum]): OverviewRow => {
      const space = spaces.find((item) => item.id === spaceId);
      return {
        spaceId,
        name: space?.name ?? "Unknown Space",
        color: space?.color ?? "#7c7c86",
        ...sum,
        left: sum.allocated - sum.actual,
        plan: planStatus(sum.planned, sum.allocated),
      };
    });
  const totals = rows.reduce(
    (total, row) => ({
      allocated: total.allocated + row.allocated,
      planned: total.planned + row.planned,
      actual: total.actual + row.actual,
      left: total.left + row.left,
    }),
    { allocated: 0, planned: 0, actual: 0, left: 0 },
  );
  return { rows, totals, unallocated: MINUTES_PER_WEEK - totals.allocated };
}

/** One Space's planned minutes per weekday (0 = Sunday) across the overview. */
export function plannedByWeekday(overview: TimeOverview, spaceId: string) {
  const byWeekday = new Map<number, number>();
  for (const day of overview.days) {
    const row = day.spaces.find((item) => item.spaceId === spaceId);
    if (row?.planned) {
      byWeekday.set(
        day.weekday,
        (byWeekday.get(day.weekday) ?? 0) + row.planned,
      );
    }
  }
  return byWeekday;
}

/** Monday to Sunday of the week that holds `date`. */
export function weekRange(date: string) {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  const from = addDaysToDate(date, -((weekday + 6) % 7));
  return { from, to: addDaysToDate(from, 6) };
}

export function formatSignedDuration(minutes: number) {
  return minutes < 0 ? `−${formatDuration(-minutes)}` : formatDuration(minutes);
}

/** Tracked time as a share of the allocation, up to 100; tracked time with none allocated is full. */
export function actualPercent(row: Pick<OverviewRow, "allocated" | "actual">) {
  if (row.allocated === 0) return row.actual > 0 ? 100 : 0;
  return Math.min(100, (row.actual / row.allocated) * 100);
}

export function planClass(plan: OverviewRow["plan"]) {
  if (plan === "over") return "text-amber-500";
  if (plan === "under") return "text-sky-500";
  return undefined;
}

export function planHint(plan: OverviewRow["plan"]) {
  if (plan === "over") return "More planned than allocated";
  if (plan === "under") return "Less planned than allocated";
  return undefined;
}

export function planStatus(
  planned: number,
  allocated: number,
): OverviewRow["plan"] {
  if (planned > allocated) return "over";
  if (planned < allocated) return "under";
  return "even";
}

export interface OverviewRow {
  spaceId: string;
  name: string;
  color: string;
  allocated: number;
  planned: number;
  actual: number;
  /** Allocated minus actual; negative once more time was spent than allocated. */
  left: number;
  /** Planned time against the allocation. */
  plan: "over" | "under" | "even";
}

export interface OverviewSummary {
  rows: OverviewRow[];
  totals: { allocated: number; planned: number; actual: number; left: number };
  /** Minutes of the 168 h week with no allocation; meaningful for a whole week. */
  unallocated: number;
}
