import { describe, expect, it } from "vitest";

import {
  nextScheduleSlots,
  retireSlot,
  taskPatch,
  type TaskDraft,
} from "./calendar-task-helpers";

const saved: TaskDraft = {
  title: "Write spec",
  start: "2030-01-03T09:00:00.000Z",
  end: "2030-01-03T10:00:00.000Z",
  status: "todo",
  priority: "medium",
  spaceId: "space-a",
  estimation: 60,
};

describe("taskPatch", () => {
  it("is empty when nothing changed", () => {
    expect(taskPatch({ ...saved }, saved)).toEqual({});
  });

  it("sends only the changed fields, with both slot ends for a time change", () => {
    expect(
      taskPatch(
        {
          ...saved,
          title: " Write the spec ",
          end: "2030-01-03T10:30:00.000Z",
          priority: "high",
        },
        saved,
      ),
    ).toEqual({
      summary: "Write the spec",
      startAt: saved.start,
      endAt: "2030-01-03T10:30:00.000Z",
      priority: "high",
    });
  });

  it("sends a new space and estimate", () => {
    expect(
      taskPatch({ ...saved, spaceId: "space-b", estimation: 90 }, saved),
    ).toEqual({ spaceId: "space-b", estimation: 90 });
  });

  it("never sends a cleared estimate", () => {
    expect(taskPatch({ ...saved, estimation: null }, saved)).toEqual({});
  });
});

describe("schedule slots", () => {
  const slots = [
    scheduleSlot("morning", "2030-01-03T09:00:00.000Z"),
    scheduleSlot("evening", "2030-01-03T18:00:00.000Z"),
  ];

  it("removing a slot keeps the task's other slots", () => {
    const retiredAt = "2030-01-02T12:00:00.000Z";
    expect(retireSlot(slots, "morning", retiredAt)).toEqual([
      { ...slots[0], retiredAt },
      slots[1],
    ]);
  });

  it("moves one slot, or adds one when the task has none to move", () => {
    const moved = {
      startAt: "2030-01-04T09:00:00.000Z",
      endAt: "2030-01-04T10:00:00.000Z",
    };
    expect(
      nextScheduleSlots(slots, "evening", moved.startAt, moved.endAt),
    ).toEqual([slots[0], { ...slots[1], ...moved }]);
    expect(nextScheduleSlots(slots, null, moved.startAt, moved.endAt)).toEqual([
      ...slots,
      moved,
    ]);
  });
});

function scheduleSlot(id: string, startAt: string) {
  const endAt = new Date(Date.parse(startAt) + 60 * 60_000).toISOString();
  return { id, startAt, endAt, retiredAt: null };
}
