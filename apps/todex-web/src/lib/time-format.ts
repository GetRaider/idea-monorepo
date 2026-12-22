import { MINUTES_PER_DAY, type TimeFormat } from "@repo/api/todex";

/** "14:30" or "2:30 pm"; on the hour the 12-hour form is "2 pm". */
export function formatTimeOfDay(date: Date, timeFormat: TimeFormat): string {
  return formatMinuteOfDay(minuteOfDay(date), timeFormat);
}

/** Minutes from midnight as a clock time; times past midnight wrap. */
export function formatMinuteOfDay(
  minutes: number,
  timeFormat: TimeFormat,
): string {
  const wrapped =
    ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour = Math.floor(wrapped / 60);
  const minute = String(wrapped % 60).padStart(2, "0");
  if (timeFormat === "24h") return `${String(hour).padStart(2, "0")}:${minute}`;
  const meridiem = hour < 12 ? "am" : "pm";
  const clockHour = hour % 12 || 12;
  return minute === "00"
    ? `${clockHour} ${meridiem}`
    : `${clockHour}:${minute} ${meridiem}`;
}

/** "Dec 22, 14:30": the day in the browser's locale, the time as chosen. */
export function formatDayAndTime(date: Date, timeFormat: TimeFormat): string {
  const day = date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${day}, ${formatTimeOfDay(date, timeFormat)}`;
}

/** Reads "14:30", "2:30 pm" and "2pm" as minutes from midnight. */
export function parseTimeOfDay(text: string): number | null {
  const match = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i.exec(text.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3]?.toLowerCase();
  if (!meridiem) {
    return match[2] === undefined || hour > 23 ? null : hour * 60 + minute;
  }
  if (hour < 1 || hour > 12) return null;
  return ((hour % 12) + (meridiem === "pm" ? 12 : 0)) * 60 + minute;
}

export function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}
