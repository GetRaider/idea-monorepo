import type { DayBounds } from "@repo/api/todex";

/**
 * FullCalendar business hours, one entry per visible day, so the rest of the
 * day is shaded. The day before the range is included because its end may be
 * after midnight. null until the bounds are known, so nothing is shaded.
 */
export function plannableBusinessHours(
  rangeStart: Date,
  rangeEnd: Date,
  dayBounds: readonly PlannableBounds[],
  overrides: ReadonlyMap<string, Omit<PlannableBounds, "weekday">> = new Map(),
): PlannableBusinessHours[] | null {
  if (dayBounds.length === 0) return null;
  const hours: PlannableBusinessHours[] = [];
  let day = addDays(rangeStart, -1);
  while (day < rangeEnd) {
    const next = addDays(day, 1);
    const date = localDate(day);
    const weekday = day.getDay();
    const bounds =
      overrides.get(date) ??
      dayBounds.find((candidate) => candidate.weekday === weekday);
    if (bounds) {
      hours.push({
        daysOfWeek: [weekday],
        startRecur: date,
        endRecur: localDate(next),
        startTime: clockTime(bounds.startMinute),
        endTime: clockTime(bounds.endMinute),
      });
    }
    day = next;
  }
  return hours;
}

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function localDate(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 1500 → "25:00"; FullCalendar reads hours past 24 as the next day. */
function clockTime(minutes: number) {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  return `${hours}:${String(minutes % 60).padStart(2, "0")}`;
}

type PlannableBounds = Pick<DayBounds, "weekday" | "startMinute" | "endMinute">;

interface PlannableBusinessHours {
  daysOfWeek: number[];
  startRecur: string;
  endRecur: string;
  startTime: string;
  endTime: string;
}
