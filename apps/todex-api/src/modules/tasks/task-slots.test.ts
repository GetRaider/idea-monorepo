import { describe, expect, it } from "vitest";

import { assertScheduleSlots, defaultScheduleScope } from "./task-slots";

const morning = {
  id: "morning",
  startAt: "2030-01-03T09:00:00.000Z",
  endAt: "2030-01-03T10:00:00.000Z",
  retiredAt: null,
};
const evening = {
  id: "evening",
  startAt: "2030-01-03T18:00:00.000Z",
  endAt: "2030-01-03T19:00:00.000Z",
  retiredAt: null,
};
const retired = { ...morning, retiredAt: "2030-01-02T12:00:00.000Z" };

describe("assertScheduleSlots", () => {
  it("rejects two active slots at the same time", () => {
    expect(() =>
      assertScheduleSlots([morning, { ...morning, id: "copy" }]),
    ).toThrow("Duplicate schedule slot");
  });

  it("lets a task come back to a time it was removed from", () => {
    expect(() =>
      assertScheduleSlots([retired, { ...morning, id: "again" }]),
    ).not.toThrow();
  });
});

describe("defaultScheduleScope", () => {
  it("stays with one occurrence when a slot is retired and the others stay", () => {
    expect(defaultScheduleScope([morning], [retired])).toBe("occurrence");
    expect(defaultScheduleScope([morning, evening], [retired, evening])).toBe(
      "occurrence",
    );
  });

  it("is for the following ones too when a slot also moves, is added or is dropped", () => {
    const moved = { ...evening, endAt: "2030-01-03T20:00:00.000Z" };
    expect(defaultScheduleScope([morning, evening], [retired, moved])).toBe(
      "following",
    );
    expect(
      defaultScheduleScope([morning], [retired, { ...evening, id: undefined }]),
    ).toBe("following");
    expect(
      defaultScheduleScope([morning, evening, moved], [retired, evening]),
    ).toBe("following");
  });

  it("stays with one occurrence when no time is left", () => {
    expect(defaultScheduleScope([morning], [])).toBe("occurrence");
    expect(defaultScheduleScope([morning, evening], [retired])).toBe(
      "occurrence",
    );
  });

  it("is for the following ones too when nothing new is retired", () => {
    expect(defaultScheduleScope([retired, evening], [retired, evening])).toBe(
      "following",
    );
  });
});
