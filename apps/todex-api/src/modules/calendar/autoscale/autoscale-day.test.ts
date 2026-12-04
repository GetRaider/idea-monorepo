import { describe, expect, it } from "vitest";
import type { CalendarEvent } from "@repo/api/todex";

import { buildDayInput, toEventChanges } from "./autoscale-day";

const DAILY = {
  frequency: "daily" as const,
  interval: 1,
  timeZone: "Europe/Berlin",
  end: { type: "never" as const },
};

describe("buildDayInput", () => {
  // Thursday 2026-12-03 in Berlin (UTC+1): local midnight is 23:00 UTC the day before.
  const base = {
    date: "2026-12-03",
    timeZone: "Europe/Berlin",
    bounds: { startMinute: 630, endMinute: 1440 },
    now: new Date("2026-12-03T08:00:00.000Z"),
    locks: [],
    spaces: [],
  };

  it("turns the day's events into engine blocks in minutes from local midnight", () => {
    const series = event({
      id: "series",
      title: "Software Growth",
      spaceId: "growth",
      start: "2026-12-01T10:30:00.000Z",
      end: "2026-12-01T15:00:00.000Z",
      recurrence: DAILY,
      autoscaleMode: "fixed_length",
    });
    const single = event({
      id: "single",
      title: "Gym",
      spaceId: "personal",
      start: "2026-12-03T07:00:00.000Z",
      end: "2026-12-03T08:00:00.000Z",
    });

    const day = buildDayInput({ ...base, events: [series, single] });

    expect(day.dayStart.toISOString()).toBe("2026-12-02T23:00:00.000Z");
    expect(day.blocks).toEqual([
      {
        key: "single",
        eventId: "single",
        seriesEventId: null,
        originalStart: null,
        title: "Gym",
        spaceId: "personal",
        mode: "flexible",
        start: 480,
        end: 540,
      },
      {
        key: "series@2026-12-03T10:30:00.000Z",
        eventId: "series",
        seriesEventId: "series",
        originalStart: "2026-12-03T10:30:00.000Z",
        title: "Software Growth",
        spaceId: "growth",
        mode: "fixed_length",
        start: 690,
        end: 960,
      },
    ]);
    expect(day.engine.window).toEqual({ start: 630, end: 1440 });
    expect(day.engine.now).toBe(540);
    expect(day.engine.blocks.map((block) => block.key)).toEqual(
      day.blocks.map((block) => block.key),
    );
  });

  it("widens a buffered event for the engine and keeps its buffers fixed", () => {
    const gym = event({
      id: "gym",
      spaceId: "personal",
      // 18:00-19:00 Berlin.
      start: "2026-12-03T17:00:00.000Z",
      end: "2026-12-03T18:00:00.000Z",
      bufferBeforeMinutes: 30,
      bufferAfterMinutes: 30,
    });

    const day = buildDayInput({ ...base, events: [gym] });

    expect(day.blocks.map((block) => [block.start, block.end])).toEqual([
      [1080, 1140],
    ]);
    expect(day.engine.blocks).toEqual([
      {
        key: "gym",
        spaceId: "personal",
        mode: "fixed_length",
        start: 1050,
        end: 1170,
        buffer: 60,
      },
    ]);
    expect(
      toEventChanges(
        [
          {
            kind: "moved",
            key: "gym",
            from: { start: 1050, end: 1170 },
            to: { start: 1110, end: 1230 },
          },
        ],
        day.buffers,
      ),
    ).toEqual([
      {
        kind: "moved",
        key: "gym",
        from: { start: 1080, end: 1140 },
        to: { start: 1140, end: 1200 },
      },
    ]);
  });

  it("locks the day's anchor events whatever their mode", () => {
    const wake = event({
      id: "wake",
      spaceId: "personal",
      start: "2026-12-01T06:00:00.000Z",
      end: "2026-12-01T06:15:00.000Z",
      recurrence: DAILY,
      autoscaleMode: "flexible",
    });

    const day = buildDayInput({
      ...base,
      events: [wake],
      anchorEventIds: ["wake"],
    });

    expect(day.blocks.map((block) => block.mode)).toEqual(["locked"]);
  });

  it("keeps blocks after an earlier end, but not the next day's early blocks", () => {
    const late = event({
      id: "late",
      spaceId: "personal",
      // 21:30-22:30 Berlin.
      start: "2026-12-03T20:30:00.000Z",
      end: "2026-12-03T21:30:00.000Z",
    });
    const nextMorning = event({
      id: "next",
      spaceId: "personal",
      // 00:30-01:00 Berlin on the 4th.
      start: "2026-12-03T23:30:00.000Z",
      end: "2026-12-04T00:00:00.000Z",
    });

    const day = buildDayInput({
      ...base,
      bounds: { startMinute: 630, endMinute: 1215 },
      events: [late, nextMorning],
    });

    expect(
      day.blocks.map((block) => [block.key, block.start, block.end]),
    ).toEqual([["late", 1290, 1350]]);
  });

  it("locks an occurrence on a locked date, and anything that started the day before", () => {
    const series = event({
      id: "series",
      spaceId: "growth",
      start: "2026-12-01T10:30:00.000Z",
      end: "2026-12-01T15:00:00.000Z",
      recurrence: DAILY,
    });
    const overnight = event({
      id: "overnight",
      spaceId: "growth",
      start: "2026-12-02T22:00:00.000Z",
      end: "2026-12-03T00:00:00.000Z",
    });

    const day = buildDayInput({
      ...base,
      events: [series, overnight],
      locks: [
        {
          id: "lock",
          eventId: "series",
          fromDate: "2026-12-03",
          untilDate: "2026-12-03",
        },
      ],
    });

    expect(
      day.blocks.map((block) => [block.key, block.mode, block.start]),
    ).toEqual([
      ["overnight", "locked", -60],
      ["series@2026-12-03T10:30:00.000Z", "locked", 690],
    ]);
  });

  it("leaves out all-day events and events that start after the day ends", () => {
    const day = buildDayInput({
      ...base,
      events: [
        event({
          id: "all-day",
          spaceId: "growth",
          allDay: true,
          start: "2026-12-02T23:00:00.000Z",
          end: "2026-12-03T23:00:00.000Z",
        }),
        event({
          id: "tomorrow",
          spaceId: "growth",
          start: "2026-12-03T23:30:00.000Z",
          end: "2026-12-04T00:30:00.000Z",
        }),
      ],
    });

    expect(day.blocks).toEqual([]);
  });

  it("gives each Space its allocation for the weekday, or none", () => {
    const day = buildDayInput({
      ...base,
      events: [],
      spaces: [
        {
          spaceId: "growth",
          tier: "p1",
          allocation: { minutes: 300, minMinutes: 240, maxMinutes: 360 },
        },
        { spaceId: "personal", tier: "p3", allocation: null },
      ],
    });

    expect(day.engine.spaces).toEqual([
      { spaceId: "growth", tier: "p1", allocated: 300, min: 240, max: 360 },
      { spaceId: "personal", tier: "p3", allocated: 0, min: 0, max: 0 },
    ]);
  });
});

function event(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: "event",
    workspaceId: "workspace",
    seriesEventId: null,
    title: "Event",
    start: "2026-12-03T10:00:00.000Z",
    end: "2026-12-03T11:00:00.000Z",
    allDay: false,
    bufferBeforeMinutes: 0,
    bufferAfterMinutes: 0,
    timeZone: "Europe/Berlin",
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
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}
