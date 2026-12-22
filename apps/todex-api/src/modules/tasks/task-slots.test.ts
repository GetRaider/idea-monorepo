import { describe, expect, it } from "vitest";

import { assertScheduleSlots, onlyRetiresSlots } from "./task-slots";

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

describe("onlyRetiresSlots", () => {
  it("is true when a slot is retired and the others stay", () => {
    expect(onlyRetiresSlots([morning], [retired])).toBe(true);
    expect(onlyRetiresSlots([morning, evening], [retired, evening])).toBe(true);
  });

  it("is false when a slot also moves, is added or is dropped", () => {
    const moved = { ...evening, endAt: "2030-01-03T20:00:00.000Z" };
    expect(onlyRetiresSlots([morning, evening], [retired, moved])).toBe(false);
    expect(
      onlyRetiresSlots([morning], [retired, { ...evening, id: undefined }]),
    ).toBe(false);
    expect(onlyRetiresSlots([morning, evening], [retired])).toBe(false);
  });

  it("is false when nothing new is retired", () => {
    expect(onlyRetiresSlots([retired, evening], [retired, evening])).toBe(
      false,
    );
  });
});
