import { afterEach, describe, expect, it, vi } from "vitest";
import { TaskPriority, TaskStatus } from "@repo/api/todex";

import {
  newestCachedTask,
  dueChip,
  scheduleChip,
  acceptanceCriteriaAreMet,
  taskChecklistProgress,
  taskProgressPercent,
  applyRootMove,
  compareTasksForListSort,
  dateInputToLocalDayStartIso,
  nextScheduleSlots,
  filterStatusGroups,
  resolveCombinedOpenDrop,
  sameBoardDropIndex,
  groupRootsByStatus,
  isInboxTask,
  nestTasks,
  openInboxTasks,
  openSpaceTaskCount,
  plannedMinutesToday,
  isOverdueTask,
  statusAfterDoneToggle,
  normalizeDescriptionHtml,
  projectCompletedTask,
  isUnscheduledTask,
  isoToDateInput,
  localDayScheduleQuery,
  scheduleBoards,
  sortNestedTasks,
  tasksByCompletedDescending,
  tasksByCreatedAtDescending,
  type NestedTask,
} from "./task-helpers";

describe("localDayScheduleQuery", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns [local start, next local start) as ISO", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 10, 15, 30, 0));
    const query = localDayScheduleQuery(0);
    expect(new Date(query.scheduleFrom)).toEqual(
      new Date(2026, 8, 10, 0, 0, 0, 0),
    );
    expect(new Date(query.scheduleTo)).toEqual(
      new Date(2026, 8, 11, 0, 0, 0, 0),
    );
  });

  it("offsets tomorrow by one local day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 10, 15, 30, 0));
    const query = localDayScheduleQuery(1);
    expect(new Date(query.scheduleFrom)).toEqual(
      new Date(2026, 8, 11, 0, 0, 0, 0),
    );
    expect(new Date(query.scheduleTo)).toEqual(
      new Date(2026, 8, 12, 0, 0, 0, 0),
    );
  });
});

describe("date input local-day conversion", () => {
  it("stores the start of the local calendar day", () => {
    const iso = dateInputToLocalDayStartIso("2026-09-10");
    expect(iso).not.toBeNull();
    expect(new Date(iso!)).toEqual(new Date(2026, 8, 10, 0, 0, 0, 0));
  });

  it("round-trips through the date input", () => {
    const iso = dateInputToLocalDayStartIso("2026-09-10");
    expect(isoToDateInput(iso)).toBe("2026-09-10");
  });

  it("clears an empty date input", () => {
    expect(dateInputToLocalDayStartIso("")).toBeNull();
  });
});

describe("quick access", () => {
  const now = new Date(2026, 8, 10, 15, 0, 0);

  it("lists only open inbox tasks", () => {
    const groups = groupRootsByStatus(
      nestTasks([
        task({ id: "todo", status: TaskStatus.TODO }),
        task({ id: "child", parentTaskId: "todo" }),
        task({ id: "started", status: TaskStatus.IN_PROGRESS }),
        task({ id: "done", status: TaskStatus.DONE }),
        task({ id: "cancelled", status: TaskStatus.CANCELLED }),
      ]),
    );
    expect(openInboxTasks(groups).map((item) => item.id)).toEqual([
      "todo",
      "started",
    ]);
  });

  it("treats an untriaged todo as inbox and unscheduled", () => {
    const untriaged = task({ id: "inbox" });
    expect(isInboxTask(untriaged)).toBe(true);
    expect(isUnscheduledTask(untriaged)).toBe(true);
    expect(isOverdueTask(untriaged, now)).toBe(false);
  });

  it("keeps a dated todo out of inbox and marks a past due date overdue", () => {
    const planned = task({
      id: "planned",
      scheduleSlots: [slot("2026-09-10T00:00:00.000Z")],
      dueDate: "2026-09-09T00:00:00.000Z",
    });
    expect(isInboxTask(planned)).toBe(false);
    expect(isUnscheduledTask(planned)).toBe(false);
    expect(isOverdueTask(planned, now)).toBe(true);
  });

  it("excludes done tasks from inbox, unscheduled, and overdue", () => {
    const done = task({
      id: "done",
      status: TaskStatus.DONE,
      dueDate: "2026-09-01T00:00:00.000Z",
    });
    expect(isInboxTask(done)).toBe(false);
    expect(isUnscheduledTask(done)).toBe(false);
    expect(isOverdueTask(done, now)).toBe(false);
  });

  it("counts open root tasks in that space only", () => {
    const tasks = [
      task({ id: "elsewhere", spaceId: "work" }),
      task({ id: "inbox-open", spaceId: "inbox" }),
      task({
        id: "inbox-child",
        spaceId: "inbox",
        parentTaskId: "inbox-open",
      }),
      task({ id: "inbox-done", spaceId: "inbox", status: TaskStatus.DONE }),
      task({
        id: "inbox-cancelled",
        spaceId: "inbox",
        status: TaskStatus.CANCELLED,
      }),
    ];
    expect(openSpaceTaskCount(tasks, "inbox")).toBe(1);
  });

  it("excludes cancelled tasks from inbox, unscheduled, and overdue", () => {
    const cancelled = task({
      id: "cancelled",
      status: TaskStatus.CANCELLED,
      dueDate: "2026-09-01T00:00:00.000Z",
    });
    expect(isInboxTask(cancelled)).toBe(false);
    expect(isUnscheduledTask(cancelled)).toBe(false);
    expect(isOverdueTask(cancelled, now)).toBe(false);
  });

  it("reopens a cancelled task from the done checkbox", () => {
    expect(statusAfterDoneToggle(TaskStatus.CANCELLED)).toBe(TaskStatus.TODO);
    expect(statusAfterDoneToggle(TaskStatus.DONE)).toBe(TaskStatus.TODO);
    expect(statusAfterDoneToggle(TaskStatus.IN_PROGRESS)).toBe(TaskStatus.DONE);
  });

  it("orders recent and completed tasks", () => {
    const older = task({
      id: "older",
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-02T00:00:00.000Z",
      status: TaskStatus.DONE,
    });
    const newer = task({
      id: "newer",
      createdAt: "2026-09-08T00:00:00.000Z",
      updatedAt: "2026-09-09T00:00:00.000Z",
      status: TaskStatus.DONE,
    });
    const open = task({ id: "open", createdAt: "2026-09-10T00:00:00.000Z" });
    expect(
      tasksByCreatedAtDescending([older, open, newer], 2).map(
        (item) => item.id,
      ),
    ).toEqual(["open", "newer"]);
    expect(
      tasksByCompletedDescending([older, open, newer], 5).map(
        (item) => item.id,
      ),
    ).toEqual(["newer", "older"]);
  });
});

describe("list sort", () => {
  it("sorts by the earliest slot, not dueDate, and puts unscheduled last", () => {
    const later = task({
      id: "later",
      summary: "Later",
      scheduleSlots: [slot("2026-09-12T00:00:00.000Z")],
      dueDate: "2026-09-10T00:00:00.000Z",
    });
    const sooner = task({
      id: "sooner",
      summary: "Sooner",
      scheduleSlots: [slot("2026-09-11T00:00:00.000Z")],
      dueDate: "2026-09-20T00:00:00.000Z",
    });
    const unscheduled = task({
      id: "none",
      summary: "None",
      scheduleSlots: [],
      dueDate: "2026-09-01T00:00:00.000Z",
    });
    expect(compareTasksForListSort(sooner, later, "schedule")).toBeLessThan(0);
    expect(
      compareTasksForListSort(unscheduled, sooner, "schedule"),
    ).toBeGreaterThan(0);
    const sorted = sortNestedTasks([later, unscheduled, sooner], {
      enabled: true,
      field: "schedule",
      direction: "asc",
    });
    expect(sorted.map((node) => node.id)).toEqual(["sooner", "later", "none"]);
  });

  it("sorts undated tasks last", () => {
    const nodes = [
      task({ id: "undated" }),
      task({ id: "later", dueDate: "2026-09-12T00:00:00.000Z" }),
      task({ id: "sooner", dueDate: "2026-09-11T00:00:00.000Z" }),
    ];
    const sortedIds = (direction: "asc" | "desc") =>
      sortNestedTasks(nodes, { enabled: true, field: "due", direction }).map(
        (node) => node.id,
      );
    expect(sortedIds("asc")).toEqual(["sooner", "later", "undated"]);
    expect(sortedIds("desc")).toEqual(["later", "sooner", "undated"]);
  });

  it("starts an ascending priority sort with critical", () => {
    const sorted = sortNestedTasks(
      [
        task({ id: "low", priority: TaskPriority.LOW }),
        task({ id: "critical", priority: TaskPriority.CRITICAL }),
        task({ id: "high", priority: TaskPriority.HIGH }),
      ],
      { enabled: true, field: "priority", direction: "asc" },
    );
    expect(sorted.map((node) => node.id)).toEqual(["critical", "high", "low"]);
  });
});

describe("scheduleBoards", () => {
  it("groups roots by board in board-list order and drops empty boards", () => {
    const inbox = task({ id: "inbox-task", spaceId: "inbox", position: 1 });
    const work = task({
      id: "work-task",
      spaceId: "work",
      status: TaskStatus.IN_PROGRESS,
      position: 0,
    });
    const sections = scheduleBoards(
      [
        { id: "work", name: "Work" },
        { id: "inbox", name: "Inbox" },
        { id: "empty", name: "Empty" },
      ],
      [inbox, work],
    );
    expect(sections.map((section) => section.board.id)).toEqual([
      "work",
      "inbox",
    ]);
    expect(
      sections[0]?.groups[TaskStatus.IN_PROGRESS].map((node) => node.id),
    ).toEqual(["work-task"]);
    expect(sections[1]?.groups[TaskStatus.TODO].map((node) => node.id)).toEqual(
      ["inbox-task"],
    );
  });
});

describe("board drop indexes", () => {
  const board = "board";
  const nodes = [
    { id: "a1", spaceId: board },
    { id: "b1", spaceId: "other" },
    { id: "a2", spaceId: board },
  ];

  it("counts same-board roots before the gap, skipping the dragged task", () => {
    expect(sameBoardDropIndex(nodes, "a2", board, 0)).toBe(0);
    expect(sameBoardDropIndex(nodes, "a2", board, 1)).toBe(1);
    expect(sameBoardDropIndex(nodes, "a2", board, 3)).toBe(1);
    expect(sameBoardDropIndex(nodes, "a1", board, 3)).toBe(1);
  });

  it("sends the boundary gap to the start of in progress", () => {
    const todo = [{ id: "t1", spaceId: board }];
    const inProgress = [{ id: "p1", spaceId: board }];
    expect(resolveCombinedOpenDrop(todo, inProgress, "t1", board, 1)).toEqual({
      status: TaskStatus.IN_PROGRESS,
      index: 0,
    });
    expect(resolveCombinedOpenDrop(todo, [], "t1", board, 1)).toEqual({
      status: TaskStatus.TODO,
      index: 0,
    });
  });

  it("rewrites positions inside the destination column", () => {
    const tasks = [
      task({ id: "a", position: 0 }),
      task({ id: "b", position: 1 }),
      task({ id: "c", position: 2 }),
    ];
    const moved = applyRootMove(tasks, "a", TaskStatus.TODO, 2);
    expect(moved.map((item) => [item.id, item.position])).toEqual([
      ["a", 2],
      ["b", 0],
      ["c", 1],
    ]);
  });

  it("appends when a root changes status", () => {
    const tasks = [
      task({ id: "a", status: TaskStatus.TODO, position: 0 }),
      task({ id: "b", status: TaskStatus.TODO, position: 1 }),
      task({ id: "c", status: TaskStatus.DONE, position: 0 }),
    ];
    const moved = applyRootMove(tasks, "a", TaskStatus.DONE, 1);
    expect(moved.find((item) => item.id === "a")).toMatchObject({
      status: TaskStatus.DONE,
      position: 1,
    });
    expect(moved.find((item) => item.id === "b")?.position).toBe(0);
    expect(moved.find((item) => item.id === "c")?.position).toBe(0);
  });
});

describe("acceptanceCriteriaAreMet", () => {
  it("is false when there are no criteria", () => {
    expect(acceptanceCriteriaAreMet([])).toBe(false);
  });

  it("is false while any criterion is open", () => {
    expect(
      acceptanceCriteriaAreMet([
        { id: "a", text: "Reviewed", done: true },
        { id: "b", text: "Deployed", done: false },
      ]),
    ).toBe(false);
  });

  it("is true when every criterion is done", () => {
    expect(
      acceptanceCriteriaAreMet([{ id: "a", text: "Reviewed", done: true }]),
    ).toBe(true);
  });
});

describe("taskChecklistProgress", () => {
  it("counts checked criteria and done subtasks together", () => {
    expect(
      taskChecklistProgress({
        acceptanceCriteria: [
          { id: "a", text: "Reviewed", done: true },
          { id: "b", text: "Deployed", done: false },
        ],
        subtasks: [
          { status: TaskStatus.DONE },
          { status: TaskStatus.TODO },
          { status: TaskStatus.IN_PROGRESS },
        ],
      }),
    ).toEqual({ done: 2, total: 5 });
  });

  it("is empty when the task has neither criteria nor subtasks", () => {
    expect(
      taskChecklistProgress({ acceptanceCriteria: [], subtasks: [] }),
    ).toEqual({ done: 0, total: 0 });
  });
});

describe("normalizeDescriptionHtml", () => {
  it("stores blank editor markup as an empty string", () => {
    expect(normalizeDescriptionHtml("")).toBe("");
    expect(normalizeDescriptionHtml("   ")).toBe("");
    expect(normalizeDescriptionHtml("<p></p>")).toBe("");
    expect(normalizeDescriptionHtml("<p><br></p>")).toBe("");
    expect(normalizeDescriptionHtml("<p>&nbsp;</p>")).toBe("");
  });

  it("keeps html that has visible text", () => {
    expect(normalizeDescriptionHtml("<p>Ship it</p>")).toBe("<p>Ship it</p>");
    expect(normalizeDescriptionHtml("<h2>Title</h2><p>Body</p>")).toBe(
      "<h2>Title</h2><p>Body</p>",
    );
  });
});

describe("projectCompletedTask", () => {
  const weekly = {
    frequency: "weekly" as const,
    interval: 1,
    weekdays: ["MO" as const],
    timeZone: "UTC",
    end: { type: "never" as const },
  };

  it("marks the task done without spawning another row", () => {
    const [done] = projectCompletedTask(
      [
        task({
          id: "repeat",
          status: TaskStatus.TODO,
          recurrence: weekly,
          acceptanceCriteria: [{ id: "a", text: "Reviewed", done: true }],
        }),
      ],
      "repeat",
    );
    expect(done?.id).toBe("repeat");
    expect(done?.status).toBe(TaskStatus.DONE);
    expect(done?.recurrence).toEqual(weekly);
    expect(
      projectCompletedTask(
        [task({ id: "repeat", status: TaskStatus.TODO, recurrence: weekly })],
        "repeat",
      ),
    ).toHaveLength(1);
  });
});

describe("filterStatusGroups", () => {
  it("keeps every task when no area is selected", () => {
    const groups = {
      [TaskStatus.TODO]: [task({ id: "a", sectionId: "general" })],
      [TaskStatus.IN_PROGRESS]: [task({ id: "b", sectionId: "launch" })],
      [TaskStatus.DONE]: [],
      [TaskStatus.CANCELLED]: [],
    };
    expect(filterStatusGroups(groups, null)).toBe(groups);
  });

  it("keeps tasks in the selected area", () => {
    const launch = task({ id: "launch", sectionId: "launch" });
    const groups = {
      [TaskStatus.TODO]: [
        task({ id: "general", sectionId: "general" }),
        launch,
      ],
      [TaskStatus.IN_PROGRESS]: [],
      [TaskStatus.DONE]: [],
      [TaskStatus.CANCELLED]: [],
    };
    expect(filterStatusGroups(groups, "launch")[TaskStatus.TODO]).toEqual([
      launch,
    ]);
  });
});

describe("taskProgressPercent", () => {
  it("splits subtasks and criteria evenly and ignores cancelled children", () => {
    expect(
      taskProgressPercent({
        status: TaskStatus.TODO,
        acceptanceCriteria: [{ done: true }, { done: false }],
        subtasks: [
          { status: TaskStatus.DONE },
          { status: TaskStatus.TODO },
          { status: TaskStatus.CANCELLED },
        ],
      }),
    ).toBe(0.5);
  });

  it("is 100% for a done task with neither group and 0 otherwise", () => {
    expect(
      taskProgressPercent({
        status: TaskStatus.DONE,
        acceptanceCriteria: [],
        subtasks: [],
      }),
    ).toBe(1);
    expect(
      taskProgressPercent({
        status: TaskStatus.TODO,
        acceptanceCriteria: [],
        subtasks: [],
      }),
    ).toBe(0);
  });
});

describe("nextScheduleSlots", () => {
  it("keeps the other slots and the edited slot duration", () => {
    const slots = [
      {
        id: "later",
        startAt: "2026-09-11T07:00:00.000Z",
        endAt: "2026-09-11T08:00:00.000Z",
        retiredAt: null,
      },
      {
        id: "earlier",
        startAt: "2026-09-10T07:00:00.000Z",
        endAt: "2026-09-10T09:30:00.000Z",
        retiredAt: null,
      },
      {
        id: "retired",
        startAt: "2026-09-01T07:00:00.000Z",
        endAt: "2026-09-01T08:00:00.000Z",
        retiredAt: "2026-09-02T00:00:00.000Z",
      },
    ];

    const next = nextScheduleSlots(slots, "2026-09-12T10:00:00.000Z");

    expect(next[0]).toEqual({
      id: "earlier",
      startAt: "2026-09-12T10:00:00.000Z",
      endAt: "2026-09-12T12:30:00.000Z",
      retiredAt: null,
    });
    expect(next.map((item) => item.id)).toEqual([
      "earlier",
      "later",
      "retired",
    ]);
  });

  it("drops only the earliest active slot when the date is cleared", () => {
    const next = nextScheduleSlots(
      [slot("2026-09-10T07:00:00.000Z"), slot("2026-09-11T07:00:00.000Z")],
      null,
    );

    expect(next.map((item) => item.id)).toEqual(["2026-09-11T07:00:00.000Z"]);
  });

  it("uses an explicit end instead of the previous duration", () => {
    const next = nextScheduleSlots(
      [slot("2026-09-10T07:00:00.000Z")],
      "2026-09-12T10:00:00.000Z",
      "2026-09-12T11:15:00.000Z",
    );

    expect(next[0]).toMatchObject({
      startAt: "2026-09-12T10:00:00.000Z",
      endAt: "2026-09-12T11:15:00.000Z",
    });
  });

  it("adds a one hour slot when nothing is active", () => {
    expect(nextScheduleSlots([], "2026-09-12T07:00:00.000Z")).toEqual([
      {
        startAt: "2026-09-12T07:00:00.000Z",
        endAt: "2026-09-12T08:00:00.000Z",
      },
    ]);
  });
});

function slot(startAt: string) {
  return {
    id: startAt,
    startAt,
    endAt: new Date(Date.parse(startAt) + 60 * 60_000).toISOString(),
    retiredAt: null,
  };
}

function task(overrides: Partial<NestedTask>): NestedTask {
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
    createdAt: "2026-09-10T00:00:00.000Z",
    updatedAt: "2026-09-10T00:00:00.000Z",
    children: [],
    ...overrides,
  };
}

describe("dueChip", () => {
  const now = new Date(2026, 8, 10, 15, 0, 0);
  const dueIn = (
    days: number,
    status: NestedTask["status"] = TaskStatus.TODO,
  ) =>
    dueChip(
      task({ status, dueDate: new Date(2026, 8, 10 + days).toISOString() }),
      now,
    );

  it("labels overdue and near due dates", () => {
    expect(dueIn(-2)).toEqual({ label: "Overdue 2d", urgent: true });
    expect(dueIn(0)).toEqual({ label: "Due today", urgent: true });
    expect(dueIn(1)).toEqual({ label: "Due tomorrow", urgent: true });
    expect(dueIn(3)).toEqual({ label: "Due in 3 days", urgent: false });
  });

  it("hides the due chip after three days", () => {
    expect(dueIn(4)).toBeNull();
    expect(dueChip(task({ dueDate: null }), now)).toBeNull();
  });

  it("hides the due chip on closed tasks", () => {
    expect(dueIn(-2, TaskStatus.DONE)).toBeNull();
    expect(dueIn(0, TaskStatus.CANCELLED)).toBeNull();
  });
});

describe("scheduleChip", () => {
  const now = new Date(2026, 8, 10, 15, 0, 0);
  const localSlot = (day: number) =>
    slot(new Date(2026, 8, day, 9).toISOString());

  it("names only today and tomorrow, past slots included", () => {
    expect(
      scheduleChip(task({ scheduleSlots: [localSlot(8), localSlot(10)] }), now),
    ).toBe("Today");
    expect(scheduleChip(task({ scheduleSlots: [localSlot(11)] }), now)).toBe(
      "Tomorrow",
    );
    expect(
      scheduleChip(task({ scheduleSlots: [localSlot(12)] }), now),
    ).toBeNull();
  });
});

describe("plannedMinutesToday", () => {
  it("sums estimates of the Space's open tasks scheduled today", () => {
    const now = new Date(2026, 8, 10, 15, 0, 0);
    const today = [slot(new Date(2026, 8, 10, 9).toISOString())];
    const tomorrow = [slot(new Date(2026, 8, 11, 9).toISOString())];
    const planned = (overrides: Parameters<typeof task>[0]) =>
      task({ spaceId: "work", scheduleSlots: today, ...overrides });
    expect(
      plannedMinutesToday(
        [
          planned({ estimation: 30 }),
          planned({ estimation: 45, status: TaskStatus.IN_PROGRESS }),
          planned({ estimation: 60, status: TaskStatus.DONE }),
          planned({ estimation: 60, status: TaskStatus.CANCELLED }),
          planned({ estimation: 60, scheduleSlots: tomorrow }),
          planned({ estimation: 60, spaceId: "home" }),
        ],
        "work",
        now,
      ),
    ).toBe(75);
  });
});

describe("newestCachedTask", () => {
  it("takes the highest version across cached lists, ignoring stale ones", () => {
    const stale = [{ id: "t", version: 3 }];
    const fresh = [{ id: "t", version: 7 }];
    expect(
      newestCachedTask(
        [stale, undefined, fresh, [{ id: "x", version: 9 }]],
        "t",
      )?.version,
    ).toBe(7);
  });
});
