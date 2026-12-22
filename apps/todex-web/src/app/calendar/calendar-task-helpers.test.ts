import { describe, expect, it } from "vitest";
import type { CalendarTaskLink, ScheduleSlot, Task } from "@repo/api/todex";

import { groupTasksBySpace, unscheduledTasks } from "./calendar-task-helpers";

function task(id: string, overrides: Partial<Task> = {}) {
  return {
    id,
    spaceId: "work",
    status: "todo",
    estimation: null,
    seriesId: null,
    scheduleSlots: [],
    ...overrides,
  } as unknown as Task;
}

const slot = { id: "slot", retiredAt: null } as ScheduleSlot;
const link: CalendarTaskLink = {
  taskId: "linked",
  taskSeriesId: null,
  eventId: "event-1",
  title: "Planning",
  start: "2026-12-22T10:00:00.000Z",
  recurring: false,
};

describe("unscheduledTasks", () => {
  it("skips tasks linked to an event", () => {
    const tasks = unscheduledTasks([task("open"), task("linked")], [link], []);
    expect(tasks.map(({ id }) => id)).toEqual(["open"]);
  });

  it("skips closed, scheduled and hidden-space tasks", () => {
    const tasks = unscheduledTasks(
      [
        task("open"),
        task("done", { status: "done" }),
        task("cancelled", { status: "cancelled" }),
        task("timed", { scheduleSlots: [slot] }),
        task("retired", {
          scheduleSlots: [{ ...slot, retiredAt: "2026-12-01T10:00:00.000Z" }],
        }),
        task("hidden", { spaceId: "home" }),
      ],
      [],
      ["home"],
    );
    expect(tasks.map(({ id }) => id)).toEqual(["open", "retired"]);
  });
});

describe("groupTasksBySpace", () => {
  it("groups unscheduled tasks by space", () => {
    const groups = groupTasksBySpace(
      [
        task("a", { estimation: 30 }),
        task("b", { spaceId: "inbox" }),
        task("c", { estimation: 45 }),
      ],
      [
        { id: "work", isInbox: false },
        { id: "empty", isInbox: false },
        { id: "inbox", isInbox: true },
      ],
    );
    expect(
      groups.map(({ space, tasks, minutes }) => [
        space.id,
        tasks.map(({ id }) => id),
        minutes,
      ]),
    ).toEqual([
      ["inbox", ["b"], 0],
      ["work", ["a", "c"], 75],
    ]);
  });
});
