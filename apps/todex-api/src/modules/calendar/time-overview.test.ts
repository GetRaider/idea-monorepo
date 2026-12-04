import { describe, expect, it } from "vitest";
import {
  buildTimeOverview,
  expandEventOccurrences,
  plannedIntervals,
  TimeOverviewQuerySchema,
  type CalendarEvent,
} from "@repo/api/todex";

const GROWTH = "growth";
const PERSONAL = "personal";
const at = (iso: string) => new Date(iso);

describe("buildTimeOverview", () => {
  it("returns allocated and planned for the PRD default day", () => {
    // Thursday 2026-12-03 in UTC: Software Growth has 5:00 allocated and two
    // blocks, 11:30–16:00 and 19:00–20:00, so 5:30 planned.
    const overview = buildTimeOverview({
      from: "2026-12-03",
      to: "2026-12-03",
      timeZone: "UTC",
      now: at("2026-12-03T12:00:00.000Z"),
      allocations: [{ spaceId: GROWTH, weekday: 4, minutes: 300 }],
      planned: [
        span(GROWTH, "2026-12-03T11:30:00.000Z", "2026-12-03T16:00:00.000Z"),
        span(GROWTH, "2026-12-03T19:00:00.000Z", "2026-12-03T20:00:00.000Z"),
      ],
      actual: [],
    });

    expect(overview.days).toEqual([
      {
        date: "2026-12-03",
        weekday: 4,
        spaces: [{ spaceId: GROWTH, allocated: 300, planned: 330, actual: 0 }],
      },
    ]);
  });

  it("splits time at local midnight in the given time zone", () => {
    // 22:30–00:30 in Berlin (UTC+1) crosses into Friday.
    const overview = buildTimeOverview({
      from: "2026-12-03",
      to: "2026-12-04",
      timeZone: "Europe/Berlin",
      now: at("2026-12-05T00:00:00.000Z"),
      allocations: [],
      planned: [
        span(GROWTH, "2026-12-03T21:30:00.000Z", "2026-12-03T23:30:00.000Z"),
      ],
      actual: [],
    });

    expect(overview.days.map((day) => day.spaces[0]?.planned)).toEqual([
      90, 30,
    ]);
  });

  it("counts overlapping time in one Space once", () => {
    const overview = buildTimeOverview({
      from: "2026-12-03",
      to: "2026-12-03",
      timeZone: "UTC",
      now: at("2026-12-04T00:00:00.000Z"),
      allocations: [],
      planned: [
        span(GROWTH, "2026-12-03T09:00:00.000Z", "2026-12-03T11:00:00.000Z"),
        span(GROWTH, "2026-12-03T10:00:00.000Z", "2026-12-03T12:00:00.000Z"),
        span(PERSONAL, "2026-12-03T10:00:00.000Z", "2026-12-03T11:00:00.000Z"),
      ],
      actual: [],
    });

    expect(overview.days[0]?.spaces).toEqual([
      { spaceId: GROWTH, allocated: 0, planned: 180, actual: 0 },
      { spaceId: PERSONAL, allocated: 0, planned: 60, actual: 0 },
    ]);
  });

  it("sums actual sessions and runs an open one up to now", () => {
    const overview = buildTimeOverview({
      from: "2026-12-03",
      to: "2026-12-03",
      timeZone: "UTC",
      now: at("2026-12-03T15:00:00.000Z"),
      allocations: [{ spaceId: GROWTH, weekday: 4, minutes: 300 }],
      planned: [],
      actual: [
        span(GROWTH, "2026-12-02T23:00:00.000Z", "2026-12-03T01:00:00.000Z"),
        { spaceId: GROWTH, start: at("2026-12-03T14:15:00.000Z"), end: null },
      ],
    });

    expect(overview.days[0]?.spaces[0]).toEqual({
      spaceId: GROWTH,
      allocated: 300,
      planned: 0,
      actual: 105,
    });
  });
});

describe("plannedIntervals", () => {
  const series = event({
    id: "series",
    spaceId: GROWTH,
    start: "2026-12-01T11:30:00.000Z",
    end: "2026-12-01T16:00:00.000Z",
    recurrence: {
      frequency: "daily",
      interval: 1,
      timeZone: "UTC",
      end: { type: "never" },
    },
  });

  it("expands a series, applying moved and cancelled occurrences", () => {
    const moved = event({
      id: "moved",
      seriesEventId: "series",
      spaceId: GROWTH,
      originalStart: "2026-12-02T11:30:00.000Z",
      start: "2026-12-02T13:00:00.000Z",
      end: "2026-12-02T14:00:00.000Z",
    });
    const cancelled = event({
      id: "cancelled",
      seriesEventId: "series",
      spaceId: GROWTH,
      originalStart: "2026-12-03T11:30:00.000Z",
      start: "2026-12-03T11:30:00.000Z",
      end: "2026-12-03T16:00:00.000Z",
      cancelled: true,
    });

    const intervals = plannedIntervals(
      [series, moved, cancelled],
      at("2026-12-01T00:00:00.000Z"),
      at("2026-12-05T00:00:00.000Z"),
    );

    expect(intervals.map((interval) => interval.start.toISOString())).toEqual([
      "2026-12-01T11:30:00.000Z",
      "2026-12-02T13:00:00.000Z",
      "2026-12-04T11:30:00.000Z",
    ]);
  });

  it("leaves out all-day events and events without a Space", () => {
    const intervals = plannedIntervals(
      [
        event({ id: "no-space" }),
        event({ id: "all-day", spaceId: GROWTH, allDay: true }),
        event({ id: "kept", spaceId: GROWTH }),
      ],
      at("2026-12-01T00:00:00.000Z"),
      at("2026-12-02T00:00:00.000Z"),
    );

    expect(intervals).toEqual([
      {
        spaceId: GROWTH,
        start: at("2026-12-01T11:30:00.000Z"),
        end: at("2026-12-01T16:00:00.000Z"),
      },
    ]);
  });
});

describe("TimeOverviewQuerySchema", () => {
  it("accepts up to 31 days and rejects a reversed or longer range", () => {
    const parse = (from: string, to: string) =>
      TimeOverviewQuerySchema.safeParse({ from, to, timeZone: "UTC" }).success;

    expect(parse("2026-12-01", "2026-12-31")).toBe(true);
    expect(parse("2026-12-05", "2026-12-04")).toBe(false);
    expect(parse("2026-12-01", "2027-01-01")).toBe(false);
  });
});

function span(spaceId: string, start: string, end: string) {
  return { spaceId, start: at(start), end: at(end) };
}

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

describe("expandEventOccurrences", () => {
  const series = event({
    id: "series",
    spaceId: GROWTH,
    start: "2026-12-01T11:30:00.000Z",
    end: "2026-12-01T16:00:00.000Z",
    recurrence: {
      frequency: "daily",
      interval: 1,
      timeZone: "UTC",
      end: { type: "never" },
    },
  });

  it("keys occurrences like the calendar grid and keeps their series", () => {
    const moved = event({
      id: "moved",
      seriesEventId: "series",
      spaceId: GROWTH,
      originalStart: "2026-12-02T11:30:00.000Z",
      start: "2026-12-02T13:00:00.000Z",
      end: "2026-12-02T14:00:00.000Z",
    });
    const single = event({
      id: "single",
      start: "2026-12-02T08:00:00.000Z",
      end: "2026-12-02T09:00:00.000Z",
    });

    const occurrences = expandEventOccurrences(
      [series, moved, single],
      at("2026-12-01T00:00:00.000Z"),
      at("2026-12-03T00:00:00.000Z"),
    );

    expect(
      occurrences.map((occurrence) => ({
        key: occurrence.key,
        event: occurrence.event.id,
        master: occurrence.master?.id ?? null,
        originalStart: occurrence.originalStart,
        start: occurrence.start.toISOString(),
      })),
    ).toEqual([
      {
        key: "series@2026-12-01T11:30:00.000Z",
        event: "series",
        master: "series",
        originalStart: "2026-12-01T11:30:00.000Z",
        start: "2026-12-01T11:30:00.000Z",
      },
      {
        key: "moved@2026-12-02T11:30:00.000Z",
        event: "moved",
        master: "series",
        originalStart: "2026-12-02T11:30:00.000Z",
        start: "2026-12-02T13:00:00.000Z",
      },
      {
        key: "single",
        event: "single",
        master: null,
        originalStart: null,
        start: "2026-12-02T08:00:00.000Z",
      },
    ]);
  });

  it("keeps an occurrence that started before the range and still runs into it", () => {
    const occurrences = expandEventOccurrences(
      [series],
      at("2026-12-02T12:00:00.000Z"),
      at("2026-12-02T13:00:00.000Z"),
    );

    expect(occurrences.map((occurrence) => occurrence.key)).toEqual([
      "series@2026-12-02T11:30:00.000Z",
    ]);
  });
});
