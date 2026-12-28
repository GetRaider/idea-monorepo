import type { ScheduleSlotInput, Task } from "@repo/api/todex";

import { formatMinuteOfDay, parseTimeOfDay } from "@lib/time-format";

import {
  combineLocalDateAndTime,
  dateInputToLocalDayStartIso,
  firstActiveSlot,
  isMidnightSchedule,
  isoToDateInput,
  isoToLocalTimeInput,
} from "./task-helpers";

/** A slot from midnight to midnight: the task has a day, but no time. */
export function isWholeDaySlot(slot: SlotTimes): boolean {
  return isMidnightSchedule(slot.startAt) && isMidnightSchedule(slot.endAt);
}

export function scheduleDraft(slot: SlotTimes | null): ScheduleDraft {
  return {
    date: isoToDateInput(slot?.startAt ?? null),
    startTime: slot && !isWholeDaySlot(slot) ? timeInput(slot.startAt) : "",
    endTime: slot && !isWholeDaySlot(slot) ? timeInput(slot.endAt) : "",
  };
}

/** The slot a draft stands for: none without a day, the whole day without a start. */
export function slotFromDraft(
  { date, startTime, endTime }: ScheduleDraft,
  estimation: number,
): SlotTimes | null {
  const dayStart = dateInputToLocalDayStartIso(date);
  if (!dayStart) return null;
  const startAt = startTime ? combineLocalDateAndTime(date, startTime) : null;
  if (!startAt) return { startAt: dayStart, endAt: nextLocalDayIso(dayStart) };
  const sameDayEnd = endTime ? combineLocalDateAndTime(date, endTime) : null;
  if (!sameDayEnd) {
    const minutes = Math.max(estimation, MIN_SLOT_MINUTES);
    return { startAt, endAt: addMinutes(startAt, minutes) };
  }
  // An end before the start runs past midnight.
  return {
    startAt,
    endAt:
      Date.parse(sameDayEnd) > Date.parse(startAt)
        ? sameDayEnd
        : nextLocalDayIso(sameDayEnd),
  };
}

/** The end follows the start, so the length stays. */
export function withStartTime(
  draft: ScheduleDraft,
  startTime: string,
): ScheduleDraft {
  const previous = parseTimeOfDay(draft.startTime);
  const end = parseTimeOfDay(draft.endTime);
  const start = parseTimeOfDay(startTime);
  if (previous === null || end === null || start === null) {
    return { ...draft, startTime };
  }
  const endMinute = (end + start - previous + DAY_MINUTES) % DAY_MINUTES;
  return { ...draft, startTime, endTime: formatMinuteOfDay(endMinute, "24h") };
}

/** The slots with the first active one moved, added or, without a time, removed. */
export function withFirstSlot(
  slots: Task["scheduleSlots"],
  times: SlotTimes | null,
): ScheduleSlotInput[] {
  const first = firstActiveSlot(slots);
  const rest = slots
    .filter((slot) => slot !== first)
    .map(({ id, startAt, endAt, retiredAt }) => ({
      id,
      startAt,
      endAt,
      retiredAt,
    }));
  if (!times) return rest;
  return [first ? { id: first.id, ...times, retiredAt: null } : times, ...rest];
}

/** Whether an update takes the last time off a task that still repeats. */
export function clearsRepeatingSchedule(
  task: Pick<Task, "recurrence" | "seriesId" | "scheduleSlots">,
  next: ScheduleSlotInput[] | undefined,
): boolean {
  return (
    next !== undefined &&
    task.recurrence !== null &&
    task.seriesId !== null &&
    task.scheduleSlots.some((slot) => slot.retiredAt == null) &&
    next.every((slot) => slot.retiredAt != null)
  );
}

function timeInput(iso: string) {
  return isoToLocalTimeInput(iso) || "00:00";
}

function nextLocalDayIso(iso: string) {
  const next = new Date(iso);
  next.setDate(next.getDate() + 1);
  return next.toISOString();
}

function addMinutes(iso: string, minutes: number) {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

const DAY_MINUTES = 24 * 60;
/** The API takes no shorter slot. */
const MIN_SLOT_MINUTES = 15;

export interface SlotTimes {
  startAt: string;
  endAt: string;
}

export interface ScheduleDraft {
  /** `YYYY-MM-DD`, or empty. */
  date: string;
  /** `HH:MM`, or empty. */
  startTime: string;
  endTime: string;
}
