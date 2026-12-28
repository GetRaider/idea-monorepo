import { describe, expect, it } from "vitest";

import {
  clearsRepeatingSchedule,
  isWholeDaySlot,
  scheduleDraft,
  slotFromDraft,
  withFirstSlot,
  withStartTime,
} from "./schedule-slot";
import { scheduleSlotsFrom } from "./task-helpers";

const wholeDay = {
  startAt: new Date(2026, 8, 12).toISOString(),
  endAt: new Date(2026, 8, 13).toISOString(),
};
const morning = {
  startAt: new Date(2026, 8, 12, 9).toISOString(),
  endAt: new Date(2026, 8, 12, 10, 30).toISOString(),
};

describe("schedule draft", () => {
  it("keeps a day without a time as the whole day", () => {
    const draft = { date: "2026-09-12", startTime: "", endTime: "" };
    expect(slotFromDraft(draft, 30)).toEqual(wholeDay);
    expect(scheduleDraft(wholeDay)).toEqual(draft);
    expect(isWholeDaySlot(wholeDay)).toBe(true);
    expect(isWholeDaySlot(morning)).toBe(false);
  });

  it("removes the time of a timed slot and keeps the day", () => {
    const draft = scheduleDraft(morning);
    expect(draft).toEqual({
      date: "2026-09-12",
      startTime: "09:00",
      endTime: "10:30",
    });
    expect(slotFromDraft({ ...draft, startTime: "", endTime: "" }, 30)).toEqual(
      wholeDay,
    );
  });

  it("gives a first time the length of the estimate, 15 minutes at least", () => {
    const draft = { date: "2026-09-12", startTime: "09:00", endTime: "" };
    expect(slotFromDraft(draft, 90)).toEqual(morning);
    expect(slotFromDraft(draft, 5)?.endAt).toBe(
      new Date(2026, 8, 12, 9, 15).toISOString(),
    );
  });

  it("moves the end with the start, over midnight too", () => {
    expect(withStartTime(scheduleDraft(morning), "14:00").endTime).toBe(
      "15:30",
    );
    const late = withStartTime(scheduleDraft(morning), "23:30");
    expect(late.endTime).toBe("01:00");
    expect(slotFromDraft(late, 30)?.endAt).toBe(
      new Date(2026, 8, 13, 1).toISOString(),
    );
  });

  it("has no slot without a day", () => {
    expect(
      slotFromDraft({ date: "", startTime: "09:00", endTime: "" }, 30),
    ).toBeNull();
  });

  it("creates a whole-day slot for a start that is only a day", () => {
    expect(scheduleSlotsFrom(wholeDay.startAt, 45)).toEqual([wholeDay]);
  });
});

describe("withFirstSlot", () => {
  const slots = [
    slot("later", 11),
    slot("earlier", 10),
    { ...slot("retired", 1), retiredAt: "2026-09-02T00:00:00.000Z" },
  ];

  it("moves the earliest active slot and keeps the others", () => {
    const next = withFirstSlot(slots, morning);
    expect(next[0]).toEqual({ id: "earlier", ...morning, retiredAt: null });
    expect(next.map((item) => item.id)).toEqual([
      "earlier",
      "later",
      "retired",
    ]);
  });

  it("drops only the earliest active slot when the day is cleared", () => {
    expect(withFirstSlot(slots, null).map((item) => item.id)).toEqual([
      "later",
      "retired",
    ]);
  });

  it("adds a slot when nothing is active", () => {
    expect(withFirstSlot([], morning)).toEqual([morning]);
  });
});

function slot(id: string, day: number) {
  return {
    id,
    startAt: new Date(2026, 8, day, 9).toISOString(),
    endAt: new Date(2026, 8, day, 10).toISOString(),
    retiredAt: null,
  };
}

describe("clearsRepeatingSchedule", () => {
  const slot = {
    id: "s1",
    startAt: "2026-10-07T09:00:00.000Z",
    endAt: "2026-10-07T10:00:00.000Z",
    retiredAt: null,
  };
  const repeating = {
    seriesId: "series",
    recurrence: {
      frequency: "daily" as const,
      interval: 1,
      timeZone: "UTC",
      end: { type: "never" as const },
    },
    scheduleSlots: [slot],
  };

  it("asks only when a repeating task loses its last time", () => {
    const retired = { ...slot, retiredAt: "2026-10-07T11:00:00.000Z" };
    expect(clearsRepeatingSchedule(repeating, [])).toBe(true);
    expect(clearsRepeatingSchedule(repeating, [retired])).toBe(true);
    expect(clearsRepeatingSchedule(repeating, [slot])).toBe(false);
    expect(clearsRepeatingSchedule(repeating, undefined)).toBe(false);
    expect(
      clearsRepeatingSchedule({ ...repeating, scheduleSlots: [retired] }, []),
    ).toBe(false);
    expect(
      clearsRepeatingSchedule({ ...repeating, recurrence: null }, []),
    ).toBe(false);
  });
});
