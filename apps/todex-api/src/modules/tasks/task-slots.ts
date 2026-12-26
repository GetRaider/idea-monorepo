import { BadRequestException } from "@nestjs/common";
import type { ScheduleSlotInput } from "@repo/api/todex";

export const MAX_SCHEDULE_SLOTS = 10;
export const MIN_TIMED_SLOT_MINUTES = 15;

export function assertScheduleSlots(slots: ScheduleSlotInput[]): void {
  if (slots.length > MAX_SCHEDULE_SLOTS) {
    throw new BadRequestException("A task can have at most 10 schedule slots");
  }
  const seen = new Set<string>();
  for (const slot of slots) {
    const start = Date.parse(slot.startAt);
    const end = Date.parse(slot.endAt);
    if (Number.isNaN(start) || Number.isNaN(end) || !(end > start)) {
      throw new BadRequestException("endAt must be after startAt");
    }
    if ((end - start) / 60_000 < MIN_TIMED_SLOT_MINUTES) {
      throw new BadRequestException("Timed slots are at least 15 minutes");
    }
    // A task may come back to a time it was removed from.
    if (slot.retiredAt) continue;
    const key = `${start}:${end}`;
    if (seen.has(key)) {
      throw new BadRequestException("Duplicate schedule slot");
    }
    seen.add(key);
  }
}

/** Clearing times or taking some off stays with one occurrence; new times are for the following ones too. */
export function defaultScheduleScope(
  previous: ScheduleSlotInput[],
  next: ScheduleSlotInput[],
): "occurrence" | "following" {
  const clears = next.every((slot) => slot.retiredAt);
  return clears || onlyRetiresSlots(previous, next)
    ? "occurrence"
    : "following";
}

export function rangesOverlap(
  start: Date,
  end: Date,
  otherStart: Date,
  otherEnd: Date,
): boolean {
  return start < otherEnd && end > otherStart;
}

/** True when an update takes slots off the calendar and leaves the rest where they were. */
function onlyRetiresSlots(
  previous: ScheduleSlotInput[],
  next: ScheduleSlotInput[],
): boolean {
  const before = new Map(
    previous
      .filter((slot) => !slot.retiredAt)
      .map((slot) => [slot.id, slot] as const),
  );
  const remaining = next.filter((slot) => !slot.retiredAt);
  const retired = next.filter((slot) => slot.retiredAt && before.has(slot.id));
  return (
    retired.length > 0 &&
    remaining.length + retired.length === before.size &&
    remaining.every((slot) => {
      const stored = before.get(slot.id);
      return (
        stored !== undefined &&
        Date.parse(stored.startAt) === Date.parse(slot.startAt) &&
        Date.parse(stored.endAt) === Date.parse(slot.endAt)
      );
    })
  );
}
