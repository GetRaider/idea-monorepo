import { describe, expect, it } from "vitest";
import type { CalendarEvent, Task } from "@repo/api/todex";

import type { CalendarBlock } from "./calendar-blocks";
import {
  newSlotAt,
  reusableBlock,
  sessionTaskIds,
} from "./calendar-context-menu-helpers";

describe("sessionTaskIds", () => {
  it("offers start session only with open tasks", () => {
    const tasks = [
      task("task-1", { status: "done" }),
      task("task-2", { status: "todo" }),
      task("task-3", { status: "cancelled" }),
      task("task-4", { status: "in_progress" }),
    ];
    const ids = (taskScope: string[], spaceId: string | null = "space-1") =>
      sessionTaskIds(
        block({ spaceId }),
        [event({ taskScope, spaceId })],
        tasks,
        "UTC",
      );
    expect(ids(["task-4", "task-1", "task-2", "task-3"])).toEqual([
      "task-4",
      "task-2",
    ]);
    expect(ids(["task-1", "task-3"])).toEqual([]);
    expect(ids([])).toEqual([]);
    expect(ids(["task-2"], null)).toEqual([]);
  });

  it("sends the day's own copy of a repeating task once, and no upcoming one", () => {
    const series = { seriesId: "series-1", recurrence: DAILY };
    const tasks = [
      task("monday", {
        ...series,
        occurrenceAnchor: "2030-01-07T09:00:00.000Z",
      }),
      task("tuesday", {
        ...series,
        occurrenceAnchor: "2030-01-08T09:00:00.000Z",
      }),
    ];
    const onDay = (day: string) =>
      sessionTaskIds(
        block({ start: new Date(`${day}T09:00:00.000Z`) }),
        [event({ taskScope: ["monday", "tuesday"] })],
        tasks,
        "UTC",
      );
    expect(onDay("2030-01-08")).toEqual(["tuesday"]);
    expect(onDay("2030-01-09")).toEqual([]);
  });

  it("offers a task block its own task while it is open", () => {
    const own = block({ kind: "task", eventId: null, taskId: "task-1" });
    expect(sessionTaskIds(own, [], [task("task-1")], "UTC")).toEqual([
      "task-1",
    ]);
    expect(
      sessionTaskIds(own, [], [task("task-1", { status: "done" })], "UTC"),
    ).toEqual([]);
  });
});

describe("reusableBlock", () => {
  it("builds a reusable block from an event", () => {
    expect(
      reusableBlock(block(), [
        event({ description: "<p>Notes</p>", taskScope: ["task-1", "task-2"] }),
      ]),
    ).toEqual({
      title: "Deep work",
      durationMinutes: 90,
      spaceId: "space-1",
      description: "<p>Notes</p>",
      taskScope: ["task-1", "task-2"],
    });
  });

  it("keeps the length inside what a block allows", () => {
    const lasting = (minutes: number) =>
      reusableBlock(
        block({ end: new Date(START.getTime() + minutes * 60_000) }),
        [event()],
      ).durationMinutes;
    expect(lasting(10)).toBe(15);
    expect(lasting(26 * 60)).toBe(24 * 60);
  });
});

describe("newSlotAt", () => {
  it("is an hour long, cut at midnight", () => {
    expect(newSlotAt(new Date(2030, 0, 7, 9, 15), 60).end).toEqual(
      new Date(2030, 0, 7, 10, 15),
    );
    expect(newSlotAt(new Date(2030, 0, 7, 23, 30), 60).end).toEqual(
      new Date(2030, 0, 8),
    );
  });
});

const START = new Date("2030-01-07T09:00:00.000Z");
const DAILY = {
  frequency: "daily",
  interval: 1,
} as unknown as Task["recurrence"];

function block(patch: Partial<CalendarBlock> = {}): CalendarBlock {
  return {
    key: "event-1",
    kind: "event",
    lane: "planned",
    eventId: "event-1",
    taskId: null,
    slotId: null,
    sessionId: null,
    title: "Deep work",
    description: "",
    start: START,
    end: new Date("2030-01-07T10:30:00.000Z"),
    allDay: false,
    color: "#fff",
    rsvpStatus: null,
    originalStart: null,
    readOnly: false,
    series: false,
    seriesEventId: "event-1",
    spaceId: "space-1",
    autoscale: null,
    ...patch,
  };
}

function event(patch: Partial<CalendarEvent> = {}) {
  return {
    id: "event-1",
    description: "",
    taskScope: [],
    ...patch,
  } as unknown as CalendarEvent;
}

function task(id: string, patch: Partial<Task> = {}) {
  return {
    id,
    status: "todo",
    seriesId: null,
    recurrence: null,
    occurrenceAnchor: null,
    scheduleSlots: [],
    ...patch,
  } as unknown as Task;
}
