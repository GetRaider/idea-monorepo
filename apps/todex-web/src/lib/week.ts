import type { WeekStart } from "@repo/api/todex";

/** Columns from the first day of the week to a weekday; 0 is Sunday, like `getDay()`. */
export function weekOffset(weekday: number, weekStart: WeekStart): number {
  return (weekday + (weekStart === "sunday" ? 0 : 6)) % 7;
}

/** Seven things listed from Monday, in the order the account reads a week. */
export function orderWeek<Item>(
  fromMonday: readonly Item[],
  weekStart: WeekStart,
): Item[] {
  return weekStart === "sunday"
    ? [...fromMonday.slice(-1), ...fromMonday.slice(0, -1)]
    : [...fromMonday];
}
