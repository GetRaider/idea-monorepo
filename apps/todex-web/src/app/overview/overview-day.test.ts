import { describe, expect, it } from "vitest";
import { GoalStatus, TaskPriority, TaskStatus } from "@repo/api/todex";
import type { CalendarEvent, DocSummary, Space, Task } from "@repo/api/todex";

import {
  blockReminders,
  blocksStartedBetween,
  goalsInWork,
  nextBlock,
  planDay,
  plannedTasks,
} from "./overview-day";

describe("planDay", () => {
  it("sums the plan per Space", () => {
    const plan = planDay({
      tasks: plannedTasks([
        task({ id: "late", scheduleSlots: [slot("2026-10-08T15:00:00.000Z")] }),
        task({
          id: "early",
          estimation: 60,
          scheduleSlots: [slot("2026-10-08T09:00:00.000Z")],
        }),
        task({ id: "loose", spaceId: "inbox", estimation: 15 }),
        task({ id: "cancelled", status: TaskStatus.CANCELLED }),
      ]),
      upcoming: [
        {
          seriesId: "series",
          occurrenceKey: "1/2026-10-08T18:00",
          title: "Read",
          spaceId: "board",
          estimation: 20,
          openTask: null,
          slots: [],
        },
      ],
      spaces: [space("inbox", true), space("board"), space("idle")],
      distribution: [
        {
          spaceId: "board",
          tier: null,
          allocations: [allocation(4, 60), allocation(5, 240)],
        },
        { spaceId: "idle", tier: null, allocations: [allocation(4, 30)] },
      ],
      weekday: 4,
    });

    expect(
      plan.groups.map((group) => ({
        space: group.space.id,
        tasks: group.tasks.map((item) => item.id),
        planned: group.plannedMinutes,
        allocated: group.allocatedMinutes,
      })),
    ).toEqual([
      { space: "board", tasks: ["early", "late"], planned: 110, allocated: 60 },
      { space: "inbox", tasks: ["loose"], planned: 15, allocated: 0 },
    ]);
    expect(plan.plannedMinutes).toBe(125);
    expect(plan.allocatedMinutes).toBe(90);
  });
});

describe("nextBlock", () => {
  it("finds the next block", () => {
    const input = {
      spaces: [],
      now: new Date("2026-10-08T10:00:00.000Z"),
      until: new Date("2026-10-09T00:00:00.000Z"),
      timeZone: "UTC",
    };
    const events = [
      event({ title: "Running", start: "2026-10-08T09:30:00.000Z" }),
      event({ title: "Dinner", start: "2026-10-08T18:00:00.000Z" }),
      event({ title: "Off", start: "2026-10-08T11:00:00.000Z", allDay: true }),
    ];
    const call = task({
      summary: "Call",
      scheduleSlots: [slot("2026-10-08T14:00:00.000Z")],
    });

    expect(nextBlock({ ...input, events, tasks: [call] })).toEqual({
      title: "Call",
      start: new Date("2026-10-08T14:00:00.000Z"),
    });
    expect(
      nextBlock({
        ...input,
        events,
        tasks: [{ ...call, status: TaskStatus.DONE }],
      })?.title,
    ).toBe("Dinner");
    expect(nextBlock({ ...input, events: [], tasks: [] })).toBeNull();
  });
});

describe("blocksStartedBetween", () => {
  it("finds what started since the last check, once", () => {
    const input = {
      spaces: [],
      timeZone: "UTC",
      events: [
        event({ title: "Running", start: "2026-10-08T09:59:00.000Z" }),
        event({ title: "Standup", start: "2026-10-08T10:00:00.000Z" }),
        event({
          title: "Off",
          start: "2026-10-08T10:00:00.000Z",
          allDay: true,
        }),
      ],
      tasks: [
        task({
          summary: "Call",
          scheduleSlots: [slot("2026-10-08T10:00:30.000Z")],
        }),
      ],
    };
    const at = (time: string) => new Date(`2026-10-08T${time}.000Z`);
    const titles = (from: string, now: string) =>
      blocksStartedBetween({ ...input, from: at(from), now: at(now) }).map(
        ({ title }) => title,
      );

    expect(titles("09:59:10", "10:00:10")).toEqual(["Standup"]);
    expect(titles("10:00:10", "10:01:10")).toEqual(["Call"]);
    expect(titles("10:01:10", "10:02:10")).toEqual([]);
  });
});

describe("blockReminders", () => {
  it("reminds of blocks within 10 minutes and of those that just started", () => {
    const reminders = blockReminders({
      spaces: [],
      tasks: [],
      timeZone: "UTC",
      events: [
        event({ title: "Started", start: "2026-10-08T10:00:00.000Z" }),
        event({ title: "Soon", start: "2026-10-08T10:10:00.000Z" }),
        event({ title: "Later", start: "2026-10-08T10:20:00.000Z" }),
      ],
      from: new Date("2026-10-08T09:59:30.000Z"),
      now: new Date("2026-10-08T10:00:30.000Z"),
    });
    expect(
      reminders.map(({ title, minutesLeft }) => [title, minutesLeft]),
    ).toEqual([
      ["Started", 0],
      ["Soon", 10],
    ]);
  });
});

describe("goalsInWork", () => {
  it("picks the goals in work", () => {
    const goals = [
      goal("next-year", 2027, 1),
      goal("autumn", 2026, 4),
      goal("spring", 2026, 2),
      goal("reached", 2026, 1, GoalStatus.DONE),
      goal("dropped", 2026, 1, GoalStatus.WONT_DO),
      goal("far", 2028, 1),
      goal("backlog", null, null),
    ];
    expect(goalsInWork(goals, 2026).map((item) => item.id)).toEqual([
      "spring",
      "autumn",
      "next-year",
    ]);
    expect(
      goalsInWork(
        Array.from({ length: 7 }, (_, index) => goal(`${index}`, 2026, 1)),
        2026,
      ),
    ).toHaveLength(5);
  });
});

function space(id: string, isInbox = false): Space {
  return { id, name: id, isInbox, color: "#93B7CC" } as Space;
}

function allocation(weekday: number, minutes: number) {
  return { weekday, minutes, minMinutes: minutes, maxMinutes: minutes };
}

function goal(
  id: string,
  goalYear: number | null,
  goalQuarter: number | null,
  goalStatus: GoalStatus = GoalStatus.TODO,
): DocSummary {
  return {
    id,
    goalYear,
    goalQuarter,
    goalStatus,
    goalPriority: TaskPriority.MEDIUM,
    goalDeadline: null,
    progressPercent: 0,
    createdAt: "2026-10-08T00:00:00.000Z",
  } as DocSummary;
}

function event(overrides: Partial<CalendarEvent> & { start: string }) {
  return {
    id: overrides.start,
    seriesEventId: null,
    end: new Date(Date.parse(overrides.start) + 60 * 60_000).toISOString(),
    allDay: false,
    recurrence: null,
    spaceId: null,
    cancelled: false,
    organizerSelf: true,
    ...overrides,
  } as CalendarEvent;
}

function slot(startAt: string) {
  return {
    id: startAt,
    startAt,
    endAt: new Date(Date.parse(startAt) + 60 * 60_000).toISOString(),
    retiredAt: null,
  };
}

function task(overrides: Partial<Task>): Task {
  return {
    id: "id",
    workspaceId: "ws",
    spaceId: "board",
    taskKey: "T-1",
    summary: "Task",
    description: "",
    outcome: "",
    acceptanceCriteria: [],
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    complexity: null,
    dueDate: null,
    scheduleSlots: [],
    recurrence: null,
    ownerId: "owner",
    seriesId: null,
    occurrenceKey: null,
    occurrenceAnchor: null,
    originSeriesId: null,
    overriddenFields: [],
    version: 1,
    conflicts: [],
    sectionId: "area",
    progressStageId: null,
    estimation: 30,
    actualTime: 0,
    parentTaskId: null,
    epicId: null,
    goalId: null,
    position: 0,
    createdAt: "2026-10-08T00:00:00.000Z",
    updatedAt: "2026-10-08T00:00:00.000Z",
    ...overrides,
  };
}
