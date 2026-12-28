import { describe, expect, it } from "vitest";
import type { CalendarEvent, CalendarTaskLink, Task } from "@repo/api/todex";

import {
  addedOneOffTasks,
  eventLinkOptions,
  repeatCandidates,
  linkedEventPatch,
  scopeLoad,
  scopeTasksForOccurrence,
  taskEventLabel,
} from "./calendar-task-events";

const task = { id: "task-1", spaceId: "space-a" };

function event(patch: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: "event",
    workspaceId: "workspace",
    seriesEventId: null,
    title: "Event",
    start: "2031-05-01T10:00:00.000Z",
    end: "2031-05-01T11:00:00.000Z",
    allDay: false,
    timeZone: "UTC",
    recurrence: null,
    rawRrule: null,
    description: "",
    taskScope: [],
    participants: [],
    rsvpStatus: null,
    spaceId: "space-a",
    googleEventId: null,
    googleEtag: null,
    organizerSelf: true,
    originalStart: null,
    cancelled: false,
    autoscaleMode: null,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    meetingUrl: null,
    createdAt: "2031-01-01T00:00:00.000Z",
    updatedAt: "2031-01-01T00:00:00.000Z",
    ...patch,
  };
}

const link: CalendarTaskLink = {
  taskId: "task-1",
  taskSeriesId: null,
  eventId: "old",
  title: "Kickoff",
  start: "2031-04-01T10:00:00.000Z",
  recurring: false,
};

describe("eventLinkOptions", () => {
  it("lists linked events first, then writable events in the task's space or none", () => {
    const options = eventLinkOptions(
      task,
      [
        event({
          id: "same",
          title: "Planning",
          start: "2031-05-02T10:00:00.000Z",
        }),
        event({ id: "free", title: "Focus", spaceId: null }),
        event({ id: "other", title: "Gym", spaceId: "space-b" }),
        event({ id: "invited", title: "Standup", organizerSelf: false }),
        event({ id: "gone", title: "Dropped", cancelled: true }),
        event({ id: "exception", title: "Moved", seriesEventId: "series" }),
      ],
      [link],
      "",
    );
    expect(options.map((option) => [option.eventId, option.linked])).toEqual([
      ["old", true],
      ["free", false],
      ["same", false],
    ]);
  });

  it("filters by title", () => {
    const options = eventLinkOptions(
      task,
      [
        event({ id: "same", title: "Planning" }),
        event({ id: "b", title: "Review" }),
      ],
      [link],
      "plan",
    );
    expect(options.map((option) => option.eventId)).toEqual(["same"]);
  });
});

describe("linkedEventPatch", () => {
  it("adds the task and claims a space-less event for the task's space", () => {
    expect(
      linkedEventPatch(event({ spaceId: null, taskScope: ["x"] }), task, true),
    ).toEqual({
      taskScope: ["x", "task-1"],
      spaceId: "space-a",
    });
  });

  it("removes the task only", () => {
    expect(
      linkedEventPatch(event({ taskScope: ["x", "task-1"] }), task, false),
    ).toEqual({
      taskScope: ["x"],
    });
  });
});

describe("addedOneOffTasks", () => {
  const tasks = [
    { id: "one", recurrence: null, seriesId: null },
    { id: "repeat", recurrence: null, seriesId: "series-1" },
    { id: "rule", recurrence: { frequency: "daily" }, seriesId: null },
  ] as unknown as Task[];

  it("lists newly linked tasks that don't repeat, stopped series included", () => {
    expect(
      addedOneOffTasks(["old", "one", "repeat", "rule"], ["old"], tasks),
    ).toEqual(["one", "repeat"]);
  });
});

describe("repeatCandidates", () => {
  const tasks = [
    { id: "one", recurrence: null, seriesId: null },
  ] as unknown as Task[];

  it("offers new one-off tasks even when other fields change too", () => {
    expect(
      repeatCandidates({ title: "Job Search", taskScope: ["one"] }, [], tasks),
    ).toEqual(["one"]);
  });

  it("offers nothing when the scope isn't part of the edit", () => {
    expect(repeatCandidates({ title: "Job Search" }, [], tasks)).toEqual([]);
  });
});

describe("scopeLoad", () => {
  it("adds up open tasks' estimates against the event length", () => {
    expect(
      scopeLoad(
        [
          { estimation: 60, status: "todo" },
          { estimation: 45, status: "in_progress" },
          { estimation: 30, status: "done" },
        ],
        "2026-12-08T10:00:00.000Z",
        "2026-12-08T11:30:00.000Z",
      ),
    ).toEqual({ plannedMinutes: 105, eventMinutes: 90, overMinutes: 15 });
  });
});

describe("taskEventLabel", () => {
  const now = new Date("2026-12-07T12:00:00.000Z");
  const base = { taskId: "t", taskSeriesId: null, eventId: "e" };

  it("names the next linked event with its day and time", () => {
    expect(
      taskEventLabel(
        "t",
        [
          {
            ...base,
            title: "Old",
            start: "2026-12-01T10:00:00.000Z",
            recurring: false,
          },
          {
            ...base,
            title: "Review",
            start: "2026-12-08T10:00:00.000Z",
            recurring: false,
          },
        ],
        now,
        "UTC",
        "24h",
      ),
    ).toBe("Review · Tue 10:00");
  });

  it("says a repeating event repeats", () => {
    expect(
      taskEventLabel(
        "t",
        [
          {
            ...base,
            title: "Job Search",
            start: "2026-12-01T10:00:00.000Z",
            recurring: true,
          },
        ],
        now,
        "UTC",
        "24h",
      ),
    ).toBe("Job Search · Repeats");
  });

  it("is null for a task on no event", () => {
    expect(taskEventLabel("t", [], now, "UTC", "24h")).toBeNull();
  });
});

describe("scopeTasksForOccurrence", () => {
  const rule = { frequency: "daily" };
  const tasks = [
    {
      id: "first",
      seriesId: "s",
      recurrence: rule,
      status: "done",
      occurrenceAnchor: "2026-12-07T10:00:00.000Z",
      scheduleSlots: [],
    },
    {
      id: "second",
      seriesId: "s",
      recurrence: rule,
      status: "todo",
      occurrenceAnchor: "2026-12-08T10:00:00.000Z",
      scheduleSlots: [],
    },
    {
      id: "solo",
      seriesId: null,
      recurrence: null,
      status: "done",
      occurrenceAnchor: null,
      scheduleSlots: [],
    },
  ] as unknown as Task[];
  const rows = (start: string | null) =>
    scopeTasksForOccurrence(["first", "solo"], tasks, start, "UTC").map(
      (row) => [row.scopeId, row.task.id, row.task.status, row.upcoming],
    );

  it("shows the repeating task's own occurrence for that day", () => {
    expect(rows("2026-12-08T10:00:00.000Z")).toEqual([
      ["first", "second", "todo", false],
      ["solo", "solo", "done", false],
    ]);
  });

  it("shows a day with no occurrence yet as upcoming and open, not done", () => {
    expect(rows("2026-12-10T10:00:00.000Z")).toEqual([
      ["first", "first", "todo", true],
      ["solo", "solo", "done", false],
    ]);
  });

  it("keeps the linked task on its own day or with no occurrence given", () => {
    expect(rows("2026-12-07T10:00:00.000Z")[0]).toEqual([
      "first",
      "first",
      "done",
      false,
    ]);
    expect(rows(null)[0]).toEqual(["first", "first", "done", false]);
  });

  it("shows a stopped series only on dates that have a copy", () => {
    const stopped = tasks.map((item) => ({ ...item, recurrence: null }));
    const on = (start: string) =>
      scopeTasksForOccurrence(["first"], stopped, start, "UTC").map(
        (row) => row.task.id,
      );
    expect(on("2026-12-07T10:00:00.000Z")).toEqual(["first"]);
    expect(on("2026-12-08T10:00:00.000Z")).toEqual(["second"]);
    expect(on("2026-12-10T10:00:00.000Z")).toEqual([]);
  });
});
