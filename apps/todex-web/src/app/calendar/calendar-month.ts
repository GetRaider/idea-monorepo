import type { WeekStart } from "@repo/api/todex";

import { weekOffset } from "@lib/week";

import type { CalendarBlock } from "./calendar-blocks";

const MAX_DAY_DOTS = 3;

/** Six weeks that cover the month. */
export function monthDays(month: Date, weekStart: WeekStart) {
  const first = monthStart(month);
  const offset = weekOffset(first.getDay(), weekStart);
  return Array.from(
    { length: 42 },
    (_, index) =>
      new Date(first.getFullYear(), first.getMonth(), index + 1 - offset),
  );
}

export function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addMonths(month: Date, count: number) {
  return new Date(month.getFullYear(), month.getMonth() + count, 1);
}

export function monthTitle(month: Date) {
  return `${month.toLocaleDateString("en-GB", { month: "long" })}${yearSuffix(month)}`;
}

/** "Tuesday, 22 December", "22 – 24 December" or "30 Dec – 2 Jan 2027"; the year only when it is not this one. */
export function rangeTitle(from: string, to: string) {
  const start = new Date(from);
  const end = new Date(to);
  end.setDate(end.getDate() - 1);
  const year = yearSuffix(end);
  if (dayKey(start) === dayKey(end)) {
    const weekday = start.toLocaleDateString("en-GB", { weekday: "long" });
    return `${weekday}, ${dayAndMonth(start, "long")}${year}`;
  }
  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${dayAndMonth(end, "long")}${year}`;
  }
  return `${dayAndMonth(start, "short")} – ${dayAndMonth(end, "short")}${year}`;
}

export function dayAndMonth(date: Date, month: "short" | "long") {
  return date.toLocaleDateString("en-GB", { day: "numeric", month });
}

export function dayKey(date: Date) {
  return date.toDateString();
}

/** Up to three Space colours per day of the range, in the order the blocks start. */
export function spaceDotsByDay(
  blocks: Pick<CalendarBlock, "start" | "end" | "spaceId" | "color">[],
  rangeStart: Date,
  rangeEnd: Date,
): Map<string, string[]> {
  const dots = new Map<string, string[]>();
  const ordered = [...blocks].sort(
    (left, right) => left.start.getTime() - right.start.getTime(),
  );
  let day = rangeStart;
  while (day < rangeEnd) {
    const start = day;
    const end = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 1,
    );
    const colorBySpace = new Map(
      ordered
        .filter((block) => block.start < end && block.end > start)
        .map((block) => [block.spaceId, block.color]),
    );
    if (colorBySpace.size > 0) {
      dots.set(
        dayKey(start),
        [...colorBySpace.values()].slice(0, MAX_DAY_DOTS),
      );
    }
    day = end;
  }
  return dots;
}

function yearSuffix(date: Date) {
  const year = date.getFullYear();
  return year === new Date().getFullYear() ? "" : ` ${year}`;
}
