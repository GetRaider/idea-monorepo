import { describe, expect, it } from "vitest";
import {
  TaskPriority,
  TaskStatus,
  expandEventOccurrences,
  type AutoscaleLock,
  type CalendarEvent,
  type ScheduleSlot,
  type Task,
  type TaskCalendarPreview,
} from "@repo/api/todex";

import {
  blockHint,
  blocksForRange,
  bufferBlocks,
  collapseAllDay,
  dueTaskBlocks,
  eventBlocks,
  scopeTaskLimit,
  taskIdsCoveredByEvents,
  unlinkedPreviews,
  unlinkedTasks,
  visibleBlocks,
  type CalendarBlock,
} from "./calendar-blocks";
import { deviceTimeZone } from "./calendar-datetime";
import { DEFAULT_FILTERS } from "./calendar-view-state";

describe("unlinkedTasks", () => {
  it("drops tasks linked to an event in any week", () => {
    const tasks = [{ id: "task-1" }, { id: "task-2" }] as Task[];
    expect(
      unlinkedTasks(tasks, [
        {
          taskId: "task-2",
          taskSeriesId: null,
          eventId: "event-9",
          title: "Planning",
          start: "2031-05-01T10:00:00.000Z",
          recurring: false,
        },
      ]).map((task) => task.id),
    ).toEqual(["task-1"]);
  });
});

describe("unlinkedPreviews", () => {
  const link = (recurring: boolean) => ({
    taskId: "task-2",
    taskSeriesId: "series-1",
    eventId: "event-9",
    title: "Job Search",
    start: "2026-12-01T10:00:00.000Z",
    recurring,
  });
  const previews = [
    preview({ seriesId: "series-1", occurrenceKey: "a" }),
    preview({ seriesId: "series-2", occurrenceKey: "b" }),
  ];

  it("hides future occurrences of a task linked to a repeating event", () => {
    expect(
      unlinkedPreviews(previews, [link(true)]).map((item) => item.seriesId),
    ).toEqual(["series-2"]);
  });

  it("keeps them when the link is to a one-off event", () => {
    expect(unlinkedPreviews(previews, [link(false)])).toHaveLength(2);
  });
});

describe("event task scope", () => {
  it("ignores tasks on a cancelled event", () => {
    expect([
      ...taskIdsCoveredByEvents([
        event({ taskScope: ["task-1"], cancelled: false }),
        event({ taskScope: ["task-2"], cancelled: true }),
      ]),
    ]).toEqual(["task-1"]);
  });

  it("hides a scheduled task that is on an event and keeps one that is not", () => {
    const rangeStart = new Date("2026-10-07T00:00:00.000Z");
    const rangeEnd = new Date("2026-10-08T00:00:00.000Z");
    const blocks = blocksForRange(
      [event({ id: "event-1", taskScope: ["scoped"], cancelled: false })],
      [
        task({
          id: "scoped",
          scheduleSlots: [
            slot(
              "scoped-slot",
              "2026-10-07T10:00:00.000Z",
              "2026-10-07T11:00:00.000Z",
            ),
          ],
        }),
        task({
          id: "loose",
          scheduleSlots: [
            slot(
              "loose-slot",
              "2026-10-07T12:00:00.000Z",
              "2026-10-07T13:00:00.000Z",
            ),
          ],
        }),
      ],
      [],
      [],
      rangeStart,
      rangeEnd,
      rangeEnd,
      "UTC",
    );
    expect(
      blocks.flatMap((block) => (block.taskId ? [block.taskId] : [])),
    ).toEqual(["loose"]);
  });
});

describe("all-day row", () => {
  const rangeStart = new Date(2026, 9, 7);
  const rangeEnd = new Date(2026, 9, 10);
  const block = (overrides: Partial<CalendarBlock>) =>
    ({ kind: "event", title: "Block", ...overrides }) as CalendarBlock;
  const dueOn = (id: string, day: number, overrides: Partial<Task> = {}) =>
    task({ id, dueDate: new Date(2026, 9, day).toISOString(), ...overrides });

  it("adds due tasks to the all-day row", () => {
    const blocks = dueTaskBlocks(
      [
        dueOn("before", 6),
        dueOn("today", 7),
        dueOn("last", 9),
        dueOn("after", 10),
      ],
      [],
      rangeStart,
      rangeEnd,
    );
    expect(blocks.map((item) => item.taskId)).toEqual(["today", "last"]);
    expect(blocks[0]).toMatchObject({
      kind: "due",
      allDay: true,
      readOnly: true,
      start: new Date(2026, 9, 7),
      end: new Date(2026, 9, 8),
    });
  });

  it("skips closed tasks", () => {
    expect(
      dueTaskBlocks(
        [
          dueOn("done", 7, { status: TaskStatus.DONE }),
          dueOn("cancelled", 7, { status: TaskStatus.CANCELLED }),
          task({ id: "no-date" }),
        ],
        [],
        rangeStart,
        rangeEnd,
      ),
    ).toEqual([]);
  });

  it("shows a task once when it already fills its due day", () => {
    const due = dueOn("whole-day", 7);
    const planned = [
      block({
        kind: "task",
        taskId: "whole-day",
        allDay: true,
        start: new Date(2026, 9, 7),
        end: new Date(2026, 9, 8),
      }),
    ];
    expect(dueTaskBlocks([due], [], rangeStart, rangeEnd, planned)).toEqual([]);
  });

  it("leaves one block and a count per collapsed day", () => {
    const trip = block({
      key: "trip",
      allDay: true,
      start: new Date(2026, 9, 7),
      end: new Date(2026, 9, 9),
    });
    const due = dueTaskBlocks([dueOn("today", 7)], [], rangeStart, rangeEnd);
    const days = collapseAllDay(
      [block({ key: "timed" }), ...due, trip],
      rangeStart,
      rangeEnd,
      deviceTimeZone(),
    );
    // Days with nothing on them have no entry.
    expect([...days]).toEqual([
      [new Date(2026, 9, 7).toDateString(), { block: trip, hiddenCount: 1 }],
      [new Date(2026, 9, 8).toDateString(), { block: trip, hiddenCount: 0 }],
    ]);
  });

  it("keeps an all-day block saved in another time zone on its own day", () => {
    const dayOff = block({
      allDay: true,
      start: new Date(2026, 9, 7, 3),
      end: new Date(2026, 9, 8, 3),
    });
    expect([
      ...collapseAllDay(
        [dayOff],
        rangeStart,
        rangeEnd,
        deviceTimeZone(),
      ).keys(),
    ]).toEqual([new Date(2026, 9, 7).toDateString()]);
  });
});

describe("bufferBlocks", () => {
  it("adds read-only travel blocks before and after a buffered event", () => {
    const [gym] = eventBlocks(
      [
        event({
          id: "gym",
          start: "2026-12-03T17:00:00.000Z",
          end: "2026-12-03T18:00:00.000Z",
          bufferBeforeMinutes: 30,
          bufferAfterMinutes: 15,
        }),
      ],
      [],
      new Date("2026-12-03T00:00:00.000Z"),
      new Date("2026-12-04T00:00:00.000Z"),
      "UTC",
    );
    if (!gym) throw new Error("no block");

    expect(
      bufferBlocks([gym]).map((block) => [
        block.key,
        block.kind,
        block.start.toISOString(),
        block.end.toISOString(),
        block.readOnly,
      ]),
    ).toEqual([
      [
        "buffer:gym:before",
        "buffer",
        "2026-12-03T16:30:00.000Z",
        "2026-12-03T17:00:00.000Z",
        true,
      ],
      [
        "buffer:gym:after",
        "buffer",
        "2026-12-03T18:00:00.000Z",
        "2026-12-03T18:15:00.000Z",
        true,
      ],
    ]);
  });
});

describe("visibleBlocks", () => {
  const blocks = (["event", "task", "due", "preview", "session"] as const).map(
    (kind) =>
      ({
        key: kind,
        kind,
        lane: kind === "session" ? "actual" : "planned",
        spaceId: "space-1",
      }) as CalendarBlock,
  );
  const hidden = { ...DEFAULT_FILTERS, hiddenSpaceIds: ["space-1"] };

  it("hides blocks of hidden spaces", () => {
    const other = { ...blocks[0], key: "other", spaceId: "space-2" };
    for (const mode of ["planned", "actual", "both"] as const) {
      expect(visibleBlocks(blocks, DEFAULT_FILTERS, mode)).not.toEqual([]);
      expect(visibleBlocks(blocks, hidden, mode)).toEqual([]);
    }
    expect(
      visibleBlocks([...blocks, other as CalendarBlock], hidden, "both").map(
        (block) => block.key,
      ),
    ).toEqual(["other"]);
  });

  it("keeps events without a space", () => {
    const personal = { ...blocks[0], spaceId: null } as CalendarBlock;
    expect(visibleBlocks([personal], hidden, "planned")).toEqual([personal]);
  });

  it("gives upcoming occurrences the space of their series", () => {
    const previews = [
      preview({
        spaceId: "space-1",
        slots: [
          {
            startAt: "2026-12-02T08:00:00.000Z",
            endAt: "2026-12-02T09:00:00.000Z",
          },
        ],
      }),
    ];
    const upcoming = blocksForRange(
      [],
      [],
      [],
      [],
      new Date("2026-12-01T00:00:00.000Z"),
      new Date("2026-12-07T00:00:00.000Z"),
      new Date("2026-12-01T00:00:00.000Z"),
      "UTC",
      previews,
    );
    expect(upcoming.map((block) => block.kind)).toEqual(["preview"]);
    expect(visibleBlocks(upcoming, hidden, "planned")).toEqual([]);
  });
});

describe("scopeTaskLimit", () => {
  it("lists tasks only in blocks tall enough for them", () => {
    expect(scopeTaskLimit(69)).toBe(0);
    expect(scopeTaskLimit(70)).toBe(1);
    expect(scopeTaskLimit(98)).toBe(3);
  });
});

function preview(overrides: Partial<TaskCalendarPreview>): TaskCalendarPreview {
  return {
    seriesId: "series-1",
    occurrenceKey: "next",
    title: "Read",
    spaceId: "board",
    estimation: 30,
    openTask: null,
    slots: [],
    ...overrides,
  };
}

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: "event",
    workspaceId: "workspace",
    seriesEventId: null,
    title: "Event",
    start: "2026-10-07T10:00:00.000Z",
    end: "2026-10-07T11:00:00.000Z",
    allDay: false,
    timeZone: "UTC",
    recurrence: null,
    rawRrule: null,
    description: "",
    taskScope: [],
    participants: [],
    rsvpStatus: null,
    spaceId: null,
    googleEventId: null,
    googleEtag: null,
    organizerSelf: true,
    originalStart: null,
    cancelled: false,
    autoscaleMode: null,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    meetingUrl: null,
    createdAt: "2026-10-07T00:00:00.000Z",
    updatedAt: "2026-10-07T00:00:00.000Z",
    ...overrides,
  };
}

function slot(id: string, startAt: string, endAt: string): ScheduleSlot {
  return { id, startAt, endAt, retiredAt: null };
}

function task(overrides: Partial<Task>): Task {
  return {
    id: "task",
    workspaceId: "workspace",
    spaceId: "space",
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
    ownerId: "user",
    seriesId: null,
    occurrenceKey: null,
    occurrenceAnchor: null,
    originSeriesId: null,
    overriddenFields: [],
    version: 1,
    conflicts: [],
    sectionId: "section",
    progressStageId: null,
    estimation: 60,
    actualTime: 0,
    parentTaskId: null,
    epicId: null,
    goalId: null,
    position: 0,
    createdAt: "2026-10-07T00:00:00.000Z",
    updatedAt: "2026-10-07T00:00:00.000Z",
    ...overrides,
  };
}

describe("autoscale mode on event blocks", () => {
  const rangeStart = new Date("2026-12-01T00:00:00.000Z");
  const rangeEnd = new Date("2026-12-04T00:00:00.000Z");
  const daily = {
    frequency: "daily" as const,
    interval: 1,
    timeZone: "UTC",
    end: { type: "never" as const },
  };
  const series = event({
    id: "series",
    spaceId: "space",
    start: "2026-12-01T11:30:00.000Z",
    end: "2026-12-01T16:00:00.000Z",
    recurrence: daily,
    autoscaleMode: "fixed_length",
  });
  const modes = (events: CalendarEvent[], locks: AutoscaleLock[] = []) =>
    eventBlocks(events, [], rangeStart, rangeEnd, "UTC", locks).map(
      (block) => block.autoscale,
    );

  it("gives each occurrence the series mode, a lock on its date winning", () => {
    expect(
      modes(
        [series],
        [
          {
            id: "lock",
            eventId: "series",
            fromDate: "2026-12-02",
            untilDate: "2026-12-02",
          },
        ],
      ),
    ).toEqual([
      { mode: "fixed_length", reason: "series" },
      { mode: "locked", reason: "lock" },
      { mode: "fixed_length", reason: "series" },
    ]);
  });

  it("ignores a lock on another series", () => {
    expect(
      modes(
        [series],
        [
          {
            id: "lock",
            eventId: "other",
            fromDate: "2026-12-01",
            untilDate: null,
          },
        ],
      ).map((resolved) => resolved?.mode),
    ).toEqual(["fixed_length", "fixed_length", "fixed_length"]);
  });

  it("uses an edited occurrence's own mode over the series mode", () => {
    const moved = event({
      id: "moved",
      seriesEventId: "series",
      spaceId: "space",
      originalStart: "2026-12-03T11:30:00.000Z",
      start: "2026-12-03T13:00:00.000Z",
      end: "2026-12-03T17:30:00.000Z",
      autoscaleMode: "locked",
    });
    expect(modes([series, moved])[2]).toEqual({
      mode: "locked",
      reason: "occurrence",
    });
  });

  it("locks a one-off event without a Space", () => {
    expect(
      modes([
        event({
          start: "2026-12-02T10:00:00.000Z",
          end: "2026-12-02T11:00:00.000Z",
        }),
      ]),
    ).toEqual([{ mode: "locked", reason: "no_space" }]);
  });
});

describe("block hover text", () => {
  const spaces = [{ id: "growth", name: "Software Growth" }];
  const allocations = [
    { spaceId: "growth", allocations: [{ weekday: 4, minutes: 300 }] },
  ];
  const block = (overrides: Partial<CalendarBlock>) =>
    ({
      kind: "event",
      spaceId: "growth",
      start: new Date("2026-12-03T11:30:00.000Z"),
      end: new Date("2026-12-03T14:00:00.000Z"),
      autoscale: { mode: "flexible", reason: "default" },
      ...overrides,
    }) as CalendarBlock;

  it("names the Space, the mode and the share of the day's allocation", () => {
    expect(blockHint(block({}), spaces, allocations, "UTC")).toBe(
      "Software Growth · Flexible · 2:30 of 5:00 (50%)",
    );
  });

  it("says when the Space has no allocation that weekday", () => {
    expect(
      blockHint(
        block({
          start: new Date("2026-12-04T11:30:00.000Z"),
          end: new Date("2026-12-04T12:00:00.000Z"),
        }),
        spaces,
        allocations,
        "UTC",
      ),
    ).toBe("Software Growth · Flexible · 0:30, nothing allocated");
  });

  it("explains a forced lock and skips anything but events", () => {
    expect(
      blockHint(
        block({
          spaceId: null,
          autoscale: { mode: "locked", reason: "no_space" },
        }),
        spaces,
        allocations,
        "UTC",
      ),
    ).toBe("No Space · Locked");
    expect(
      blockHint(block({ kind: "task" }), spaces, allocations, "UTC"),
    ).toBeNull();
  });
});

describe("server and grid expansion", () => {
  it("expands a recurring series exactly like the server's autoscale input", () => {
    const series = event({
      id: "series",
      spaceId: "space",
      start: "2026-11-30T11:30:00.000Z",
      end: "2026-11-30T16:00:00.000Z",
      recurrence: {
        frequency: "weekly",
        interval: 1,
        weekdays: ["MO", "WE", "TH", "FR"],
        timeZone: "UTC",
        end: { type: "never" },
      },
    } as Partial<CalendarEvent>);
    const moved = event({
      id: "moved",
      seriesEventId: "series",
      spaceId: "space",
      originalStart: "2026-12-03T11:30:00.000Z",
      start: "2026-12-03T13:00:00.000Z",
      end: "2026-12-03T15:00:00.000Z",
    });
    const cancelled = event({
      id: "cancelled",
      seriesEventId: "series",
      originalStart: "2026-12-04T11:30:00.000Z",
      start: "2026-12-04T11:30:00.000Z",
      end: "2026-12-04T16:00:00.000Z",
      cancelled: true,
    });
    const single = event({
      id: "single",
      start: "2026-12-02T08:00:00.000Z",
      end: "2026-12-02T09:00:00.000Z",
    });
    const events = [series, moved, cancelled, single];
    const rangeStart = new Date("2026-11-30T00:00:00.000Z");
    const rangeEnd = new Date("2026-12-07T00:00:00.000Z");
    const shape = (item: { key: string; start: Date; end: Date }) => ({
      key: item.key,
      start: item.start.toISOString(),
      end: item.end.toISOString(),
    });

    const grid = eventBlocks(events, [], rangeStart, rangeEnd, "UTC").map(
      shape,
    );
    const server = expandEventOccurrences(events, rangeStart, rangeEnd).map(
      shape,
    );

    expect(grid).toHaveLength(4);
    expect(server).toEqual(grid);
  });
});
