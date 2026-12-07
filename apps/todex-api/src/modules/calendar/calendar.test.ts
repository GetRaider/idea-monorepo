import { describe, expect, it } from "vitest";
import {
  CreateCalendarEventBodySchema,
  UpdateCalendarEventBodySchema,
  expandRecurrenceStarts,
  formatGoogleEventDescription,
  formatGoogleTaskDescription,
  parseGoogleEventDescription,
  recurrenceToRrule,
  rruleToRecurrence,
  type TaskRecurrence,
} from "@repo/api/todex";

import { mapCalendarEvent } from "../../db/mappers";
import { assertTaskScope, assertTimedEventRange } from "./calendar-scope";
import { googleEventDetails, googleScopeTasks } from "./google-calendar.map";

const weekly: TaskRecurrence = {
  frequency: "weekly",
  interval: 1,
  weekdays: ["MO", "WE"],
  timeZone: "UTC",
  end: { type: "count", count: 4 },
};

describe("calendar recurrence", () => {
  it("round-trips a weekly rule and expands the counted occurrences", () => {
    const parsed = rruleToRecurrence([recurrenceToRrule(weekly)], "UTC");
    expect(parsed).toEqual(weekly);
    const starts = expandRecurrenceStarts({
      start: new Date("2026-10-05T09:00:00.000Z"),
      rule: weekly,
      rangeStart: new Date("2026-10-01T00:00:00.000Z"),
      rangeEnd: new Date("2026-11-01T00:00:00.000Z"),
    });
    expect(starts).toHaveLength(4);
    expect(starts[0]?.toISOString()).toBe("2026-10-05T09:00:00.000Z");
    expect(starts[1]?.toISOString()).toBe("2026-10-07T09:00:00.000Z");
  });

  it("keeps an unsupported rule unparsed", () => {
    expect(
      rruleToRecurrence(["RRULE:FREQ=WEEKLY;BYMONTH=1"], "UTC"),
    ).toBeNull();
  });
});

describe("google event description", () => {
  it("merges task scope and description, then reads them back", () => {
    const text = formatGoogleEventDescription({
      tasks: [{ summary: "Do this" }, { summary: "Do that" }],
      description: "Description Description",
    });
    expect(text).toBe(
      "# Task Scope\n[] Do this\n[] Do that\n\n# Description\nDescription Description",
    );
    expect(parseGoogleEventDescription(text)).toEqual({
      scopeLines: ["Do this", "Do that"],
      description: "Description Description",
    });
  });

  it("writes the Todex props first and reads only scope and description back", () => {
    const text = formatGoogleEventDescription({
      details: ["Space: Personal", "Going: Maybe"],
      tasks: [{ summary: "Do this" }],
      description: "Notes",
    });
    expect(text).toBe(
      "# Todex\nSpace: Personal\nGoing: Maybe\n\n# Task Scope\n[] Do this\n\n# Description\nNotes",
    );
    expect(parseGoogleEventDescription(text)).toEqual({
      scopeLines: ["Do this"],
      description: "Notes",
    });
  });

  it("keeps a description headed when only props come before it", () => {
    const text = formatGoogleEventDescription({
      details: ["Going: Yes"],
      tasks: [],
      description: "Notes",
    });
    expect(text).toBe("# Todex\nGoing: Yes\n\n# Description\nNotes");
    expect(parseGoogleEventDescription(text)).toEqual({
      scopeLines: [],
      description: "Notes",
    });
  });

  it("writes each scoped task's status, priority and estimate under it", () => {
    const text = formatGoogleEventDescription({
      tasks: [
        {
          summary: "Apply to new jobs",
          status: "in_progress",
          priority: "high",
          estimation: 90,
        },
      ],
      description: "",
    });
    expect(text).toBe(
      "# Task Scope\n[] Apply to new jobs\n    Status: In Progress · Priority: High · Estimate: 1h 30m",
    );
    expect(parseGoogleEventDescription(text).scopeLines).toEqual([
      "Apply to new jobs",
    ]);
  });

  it("ticks a done task and still reads it back by name", () => {
    const text = formatGoogleEventDescription({
      tasks: [{ summary: "Send invoice", status: "done" }],
      description: "",
    });
    expect(text).toBe("# Task Scope\n[x] Send invoice\n    Status: Done");
    expect(parseGoogleEventDescription(text).scopeLines).toEqual([
      "Send invoice",
    ]);
  });

  it("leaves out a repeating task's status on a repeating event", () => {
    const tasks = [
      { summary: "Apply", status: "done", priority: "high", estimation: 60, recurrence: {} },
      { summary: "Invoice", status: "done", priority: "low", estimation: 30, recurrence: null },
    ];
    expect(googleScopeTasks(tasks, true)).toEqual([
      { summary: "Apply", priority: "high", estimation: 60 },
      { summary: "Invoice", status: "done", priority: "low", estimation: 30 },
    ]);
    expect(googleScopeTasks(tasks, false)[0]).toEqual({
      summary: "Apply",
      status: "done",
      priority: "high",
      estimation: 60,
    });
  });

  it("lists an event's space, answer, autoscale mode and buffers", () => {
    expect(
      googleEventDetails(
        {
          rsvpStatus: null,
          autoscaleMode: "fixed_length",
          bufferBeforeMinutes: 15,
          bufferAfterMinutes: 0,
        },
        "Health",
      ),
    ).toEqual([
      "Space: Health",
      "Going: Yes",
      "Autoscale: Fixed length",
      "Buffer: 15m before",
    ]);
  });

  it("describes a task with its props and description", () => {
    expect(
      formatGoogleTaskDescription({
        taskKey: "T-3",
        status: "in_progress",
        priority: "critical",
        spaceName: "Personal",
        estimation: 90,
        description: "<p>Ship it</p>",
      }),
    ).toBe(
      "# Todex Task\nKey: T-3\nStatus: In Progress\nPriority: Critical\nSpace: Personal\nEstimate: 1h 30m\n\n# Description\n<p>Ship it</p>",
    );
  });
});

describe("calendar event rules", () => {
  const start = "2026-10-07T10:00:00.000Z";
  const end = "2026-10-07T11:00:00.000Z";

  it("rejects a task from another space and a scope with no space", () => {
    expect(() =>
      assertTaskScope({
        spaceId: "space-a",
        taskIds: ["task-1"],
        tasks: [{ id: "task-1", spaceId: "space-b" }],
      }),
    ).toThrow("Task must belong to the event space");
    expect(() =>
      assertTaskScope({
        spaceId: null,
        taskIds: ["task-1"],
        tasks: [{ id: "task-1", spaceId: "space-a" }],
      }),
    ).toThrow("Select a space to add tasks");
  });

  it("rejects a timed range under 15 minutes and allows all-day", () => {
    expect(() =>
      assertTimedEventRange({
        allDay: false,
        start: new Date(start),
        end: new Date("2026-10-07T10:10:00.000Z"),
      }),
    ).toThrow("Timed events must be at least 15 minutes");
    expect(() =>
      assertTimedEventRange({
        allDay: true,
        start: new Date(start),
        end: new Date("2026-10-07T10:10:00.000Z"),
      }),
    ).not.toThrow();
  });

  it("maps a short google row and rejects color on write", () => {
    const mapped = mapCalendarEvent({
      id: "event-1",
      workspaceId: "workspace-1",
      spaceId: null,
      seriesEventId: null,
      title: "Imported",
      start: new Date(start),
      end: new Date("2026-10-07T10:05:00.000Z"),
      allDay: false,
      timeZone: "UTC",
      recurrence: null,
      rawRrule: null,
      description: "",
      taskScope: [],
      participants: [],
      rsvpStatus: null,
      googleEventId: "google-1",
      googleEtag: null,
      googleUpdatedAt: null,
      organizerSelf: false,
      originalStart: null,
      cancelled: false,
      autoscaleMode: null,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      meetingUrl: null,
      createdAt: new Date(start),
      updatedAt: new Date(start),
    });
    expect(mapped.end).toBe("2026-10-07T10:05:00.000Z");
    expect(mapped).not.toHaveProperty("color");
    expect(
      CreateCalendarEventBodySchema.safeParse({
        title: "Plan",
        start,
        end,
        timeZone: "UTC",
        color: "#B8A4D1",
      }).success,
    ).toBe(false);
    expect(
      UpdateCalendarEventBodySchema.safeParse({ color: "#B8A4D1" }).success,
    ).toBe(false);
  });
});
