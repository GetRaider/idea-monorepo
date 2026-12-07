import { describe, expect, it } from "vitest";
import type { CalendarEvent, CalendarTaskLink } from "@repo/api/todex";

import { eventLinkOptions, linkedEventPatch } from "./calendar-task-events";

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
