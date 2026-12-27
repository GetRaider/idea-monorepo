import { describe, expect, it } from "vitest";
import { DocType, GoalStatus, TaskPriority, TaskStatus } from "@repo/api/todex";
import type {
  CalendarEvent,
  Doc,
  DocSummary,
  Epic,
  EpicDetail,
} from "@repo/api/todex";

import {
  applyCalendarEvents,
  applyCalendarQueryData,
  applyDocsQueryData,
  applyEpicQueryData,
} from "./optimistic-cache";

describe("applyCalendarEvents", () => {
  it("moves the series master when the edit covers every occurrence", () => {
    const events = [
      event({
        id: "series",
        start: "2031-05-01T10:00:00.000Z",
        end: "2031-05-01T11:00:00.000Z",
      }),
    ];

    const next = applyCalendarEvents(events, "series", {
      scope: "series",
      start: "2031-05-01T12:00:00.000Z",
      end: "2031-05-01T13:00:00.000Z",
    });

    expect(next).toEqual([
      expect.objectContaining({
        id: "series",
        start: "2031-05-01T12:00:00.000Z",
        end: "2031-05-01T13:00:00.000Z",
      }),
    ]);
  });

  it("keeps the series and adds an exception for one occurrence", () => {
    const master = event({
      id: "series",
      title: "Standup",
      start: "2031-05-01T10:00:00.000Z",
      end: "2031-05-01T11:00:00.000Z",
    });

    const next = applyCalendarEvents([master], "series", {
      scope: "instance",
      originalStart: "2031-05-08T10:00:00.000Z",
      start: "2031-05-08T15:00:00.000Z",
      end: "2031-05-08T16:00:00.000Z",
      title: "Standup",
    });

    expect(next[0]).toEqual(master);
    expect(next[1]).toEqual(
      expect.objectContaining({
        seriesEventId: "series",
        originalStart: "2031-05-08T10:00:00.000Z",
        start: "2031-05-08T15:00:00.000Z",
        end: "2031-05-08T16:00:00.000Z",
        recurrence: null,
      }),
    );
  });

  it("leaves task-link caches alone", () => {
    const links = [{ taskId: "task", eventId: "series", title: "Standup" }];
    expect(applyCalendarQueryData(links, "series", { title: "Moved" })).toBe(
      links,
    );
  });
});

describe("applyDocsQueryData", () => {
  it("renames a doc in the list and on the open doc", () => {
    const summary = docSummary({ id: "doc-1", title: "Old" });
    const detail = commonDoc({ id: "doc-1", title: "Old" });

    expect(
      applyDocsQueryData([summary], "doc-1", {
        kind: "update",
        patch: { title: "New" },
      }),
    ).toEqual([{ ...summary, title: "New" }]);
    expect(
      applyDocsQueryData(detail, "doc-1", {
        kind: "update",
        patch: {
          title: "New",
          body: { content: { type: "doc", content: [] } },
        },
      }),
    ).toMatchObject({
      title: "New",
      body: { content: { type: "doc", content: [] } },
    });
  });

  it("moves a doc into another folder", () => {
    const summary = docSummary({
      id: "doc-1",
      folderId: null,
      spaceId: "space-a",
    });

    expect(
      applyDocsQueryData([summary], "doc-1", {
        kind: "update",
        patch: { spaceId: "space-b", folderId: "folder-2" },
      }),
    ).toEqual([{ ...summary, spaceId: "space-b", folderId: "folder-2" }]);
  });

  it("updates a goal's status on the summary and the detail", () => {
    const summary = docSummary({
      id: "goal-1",
      type: DocType.GOAL,
      goalStatus: GoalStatus.ACTIVE,
    });
    const detail = goalDoc({ id: "goal-1" });
    if (detail.type !== DocType.GOAL) throw new Error("expected a goal");

    const change = {
      kind: "update" as const,
      patch: { body: { status: GoalStatus.DONE, deadline: "2031-06-01" } },
    };
    expect(applyDocsQueryData([summary], "goal-1", change)).toEqual([
      {
        ...summary,
        goalStatus: GoalStatus.DONE,
        goalDeadline: "2031-06-01",
      },
    ]);
    expect(applyDocsQueryData(detail, "goal-1", change)).toMatchObject({
      body: {
        status: GoalStatus.DONE,
        deadline: "2031-06-01",
        why: detail.body.why,
      },
    });
  });

  it("drops a deleted doc from lists and keeps the open doc", () => {
    const summary = docSummary({ id: "doc-1" });
    const detail = commonDoc({ id: "doc-1" });

    expect(
      applyDocsQueryData([summary, docSummary({ id: "doc-2" })], "doc-1", {
        kind: "delete",
      }),
    ).toEqual([docSummary({ id: "doc-2" })]);
    expect(applyDocsQueryData(detail, "doc-1", { kind: "delete" })).toBe(
      detail,
    );
  });
});

describe("applyEpicQueryData", () => {
  it("patches the epic in a list and in the detail cache", () => {
    const epic = sampleEpic({ name: "Old" });
    const detail: EpicDetail = { epic, tasks: [] };

    expect(applyEpicQueryData([epic], epic.id, { name: "New" })).toEqual([
      { ...epic, name: "New" },
    ]);
    expect(
      applyEpicQueryData(detail, epic.id, { status: TaskStatus.DONE }),
    ).toEqual({
      epic: { ...epic, status: TaskStatus.DONE },
      tasks: [],
    });
  });

  it("leaves an unrelated cache shape unchanged", () => {
    const other = { id: "note", text: "hello" };
    expect(applyEpicQueryData(other, "epic-1", { name: "New" })).toBe(other);
  });
});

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
    createdAt: "2031-05-01T00:00:00.000Z",
    updatedAt: "2031-05-01T00:00:00.000Z",
    ...patch,
  };
}

function docSummary(patch: Partial<DocSummary>): DocSummary {
  return {
    id: "doc",
    workspaceId: "workspace",
    spaceId: "space-a",
    folderId: null,
    databaseId: null,
    properties: {},
    docKey: "DOC-1",
    title: "Doc",
    createdAt: "2031-05-01T00:00:00.000Z",
    updatedAt: "2031-05-01T00:00:00.000Z",
    type: DocType.COMMON,
    goalStatus: null,
    goalPriority: null,
    goalDeadline: null,
    goalYear: null,
    goalQuarter: null,
    goalTasks: null,
    progressPercent: null,
    hostsDatabase: false,
    usedInTasks: 0,
    research: null,
    ...patch,
  };
}

function commonDoc(patch: Partial<Doc>): Doc {
  return {
    ...docSummary(patch),
    type: DocType.COMMON,
    body: { content: { type: "doc", content: [] } },
    ...patch,
  } as Doc;
}

function goalDoc(patch: Partial<Doc>): Doc {
  return {
    ...docSummary({ type: DocType.GOAL, ...patch }),
    type: DocType.GOAL,
    body: {
      why: { type: "doc", content: [] },
      successCriteria: [],
      preconditions: [],
      status: GoalStatus.ACTIVE,
      deadline: null,
    },
    linkedTaskIds: [],
    ...patch,
  } as Doc;
}

function sampleEpic(patch: Partial<Epic>): Epic {
  return {
    id: "epic-1",
    spaceId: "space-a",
    sectionId: "section-1",
    name: "Epic",
    description: "",
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    createdAt: "2031-05-01T00:00:00.000Z",
    updatedAt: "2031-05-01T00:00:00.000Z",
    progress: { totalTasks: 0, completedTasks: 0, progressPercent: 0 },
    ...patch,
  };
}
