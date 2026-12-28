import { describe, expect, it } from "vitest";
import type { CalendarEvent } from "@repo/api/todex";

import {
  busyEventMinutes,
  dayCapacity,
  dayTotalMinutes,
  overflowIndex,
  plannableWindow,
} from "./execution-capacity";

describe("day capacity", () => {
  it("shows overflow against what is left today", () => {
    expect(
      dayCapacity({
        totalMinutes: 480,
        trackedMinutes: 285,
        queuedMinutes: 270,
      }),
    ).toEqual({ left: 195, free: 0, over: 75, percent: 116 });
    expect(
      dayCapacity({
        totalMinutes: 480,
        trackedMinutes: 600,
        queuedMinutes: 30,
      }),
    ).toEqual({ left: 0, free: 0, over: 30, percent: 131 });
  });

  it("takes the plannable hours while no time is distributed", () => {
    const allocation = {
      weekday: 1,
      minutes: 120,
      minMinutes: 0,
      maxMinutes: 120,
    };
    const input = {
      spaces: [{ allocations: [allocation] }, { allocations: [] }],
      dayBounds: [],
      day: { startMinute: 540, endMinute: 1260 },
      busyMinutes: 60,
    };
    expect(dayTotalMinutes({ ...input, weekday: 1 })).toBe(120);
    expect(dayTotalMinutes({ ...input, weekday: 2 })).toBe(720);
    expect(
      dayTotalMinutes({ ...input, spaces: [], weekday: 1, day: undefined }),
    ).toBeNull();
  });

  it("caps the day at its execution hours, or at what events leave", () => {
    const input = {
      spaces: [],
      dayBounds: [{ weekday: 1, executionMinutes: 300 }],
      weekday: 1,
      day: { startMinute: 540, endMinute: 1080 },
    };
    expect(dayTotalMinutes({ ...input, busyMinutes: 0 })).toBe(300);
    expect(dayTotalMinutes({ ...input, busyMinutes: 360 })).toBe(180);
    expect(dayTotalMinutes({ ...input, busyMinutes: 600 })).toBe(0);
    expect(dayTotalMinutes({ ...input, weekday: 2, busyMinutes: 360 })).toBe(
      540,
    );
  });

  it("counts events without tasks inside the plannable hours once", () => {
    const window = plannableWindow(
      {
        date: "2026-12-28",
        startMinute: 540,
        endMinute: 1080,
        overridden: false,
      },
      "UTC",
    );
    const events = [
      event("early", "08:00", "10:00"),
      event("overlap", "09:30", "11:00"),
      event("travel", "13:00", "14:00", { bufferBeforeMinutes: 30 }),
      event("work", "15:00", "17:00", { taskScope: ["t1"] }),
      event("declined", "15:00", "17:00", { rsvpStatus: "no" }),
      event("holiday", "00:00", "23:59", { allDay: true }),
    ];
    expect(busyEventMinutes(events, window)).toBe(120 + 90);
  });

  it("finds the first task that does not fit", () => {
    expect(overflowIndex([120, 60, 30, 60], 270)).toBeNull();
    expect(overflowIndex([120, 60, 30, 60], 180)).toBe(2);
    expect(overflowIndex([30], 0)).toBe(0);
  });

  it("never overflows without a capacity", () => {
    expect(
      dayCapacity({
        totalMinutes: null,
        trackedMinutes: 45,
        queuedMinutes: 270,
      }),
    ).toEqual({ left: 0, free: 0, over: 0, percent: null });
  });

  it("overflows at once when events take the whole day", () => {
    expect(
      dayCapacity({ totalMinutes: 0, trackedMinutes: 0, queuedMinutes: 30 }),
    ).toEqual({ left: 0, free: 0, over: 30, percent: null });
  });
});

function event(
  id: string,
  start: string,
  end: string,
  overrides: Partial<CalendarEvent> = {},
): CalendarEvent {
  return {
    id,
    workspaceId: "workspace",
    seriesEventId: null,
    title: id,
    start: `2026-12-28T${start}:00.000Z`,
    end: `2026-12-28T${end}:00.000Z`,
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
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}
