import { describe, expect, it } from "vitest";
import type { AutoscaleLock, CalendarEvent } from "@repo/api/todex";

import {
  describeLock,
  editorAutoscale,
  parseBufferMinutes,
} from "./calendar-autoscale-helpers";

const series = event({
  id: "series",
  spaceId: "space",
  recurrence: {
    frequency: "daily",
    interval: 1,
    timeZone: "UTC",
    end: { type: "never" },
  },
  autoscaleMode: "fixed_length",
});
const lock = (
  fromDate: string,
  untilDate: string | null,
  eventId = "series",
): AutoscaleLock => ({
  id: `${eventId}:${fromDate}`,
  eventId,
  fromDate,
  untilDate,
});

describe("editorAutoscale", () => {
  it("reads an opened occurrence of a series on the occurrence's date", () => {
    const result = editorAutoscale({
      event: series,
      events: [series],
      occurrence: "2026-12-03T11:30:00.000Z",
      locks: [
        lock("2026-12-03", "2026-12-03"),
        lock("2026-12-03", null, "other"),
      ],
      timeZone: "UTC",
    });

    expect(result).toEqual({
      seriesId: "series",
      date: "2026-12-03",
      seriesLocks: [lock("2026-12-03", "2026-12-03")],
      resolved: { mode: "locked", reason: "lock" },
      editsOccurrence: false,
    });
  });

  it("reads an edited occurrence against its series and original date", () => {
    const exception = event({
      id: "exception",
      seriesEventId: "series",
      spaceId: "space",
      originalStart: "2026-12-04T11:30:00.000Z",
      start: "2026-12-05T09:00:00.000Z",
      end: "2026-12-05T10:00:00.000Z",
    });
    const result = editorAutoscale({
      event: exception,
      events: [series, exception],
      occurrence: null,
      locks: [lock("2026-12-05", "2026-12-05")],
      timeZone: "UTC",
    });

    expect(result.seriesId).toBe("series");
    expect(result.date).toBe("2026-12-04");
    expect(result.resolved).toEqual({ mode: "fixed_length", reason: "series" });
    expect(result.editsOccurrence).toBe(true);
  });

  it("has no series for a one-off event", () => {
    const single = event({ id: "single", spaceId: "space" });
    const result = editorAutoscale({
      event: single,
      events: [single],
      occurrence: null,
      locks: [],
      timeZone: "UTC",
    });

    expect(result.seriesId).toBeNull();
    expect(result.resolved).toEqual({ mode: "flexible", reason: "default" });
  });
});

describe("describeLock", () => {
  it("names one day, a range and an open-ended lock", () => {
    expect(describeLock(lock("2026-12-10", "2026-12-10"))).toBe("Dec 10, 2026");
    expect(describeLock(lock("2026-12-10", "2026-12-14"))).toBe(
      "Dec 10, 2026 – Dec 14, 2026",
    );
    expect(describeLock(lock("2026-12-20", null))).toBe("From Dec 20, 2026");
  });
});

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: "event",
    workspaceId: "workspace",
    seriesEventId: null,
    title: "Event",
    start: "2026-12-01T11:30:00.000Z",
    end: "2026-12-01T16:00:00.000Z",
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
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("parseBufferMinutes", () => {
  it("reads whole minutes from 0 to 240, and empty as 0", () => {
    expect(parseBufferMinutes("30")).toBe(30);
    expect(parseBufferMinutes(" ")).toBe(0);
    expect(parseBufferMinutes("241")).toBeNull();
    expect(parseBufferMinutes("-5")).toBeNull();
    expect(parseBufferMinutes("1.5")).toBeNull();
  });
});
