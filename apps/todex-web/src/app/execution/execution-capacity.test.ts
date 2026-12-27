import { describe, expect, it } from "vitest";

import {
  dayCapacity,
  dayTotalMinutes,
  overflowIndex,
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
    const day = { startMinute: 540, endMinute: 1260 };
    const allocation = {
      weekday: 1,
      minutes: 120,
      minMinutes: 0,
      maxMinutes: 120,
    };
    const spaces = [{ allocations: [allocation] }, { allocations: [] }];
    expect(dayTotalMinutes(spaces, 1, day)).toBe(120);
    expect(dayTotalMinutes(spaces, 2, day)).toBe(720);
    expect(dayTotalMinutes([], 1, undefined)).toBe(0);
  });

  it("finds the first task that does not fit", () => {
    expect(overflowIndex([120, 60, 30, 60], 270)).toBeNull();
    expect(overflowIndex([120, 60, 30, 60], 180)).toBe(2);
    expect(overflowIndex([30], 0)).toBe(0);
  });

  it("never overflows without a capacity", () => {
    expect(
      dayCapacity({ totalMinutes: 0, trackedMinutes: 45, queuedMinutes: 270 }),
    ).toEqual({ left: 0, free: 0, over: 0, percent: 0 });
  });
});
