import { describe, expect, it } from "vitest";

import { dayCapacity, overflowIndex } from "./execution-capacity";

describe("day capacity", () => {
  it("shows overflow against what is left today", () => {
    expect(
      dayCapacity({
        totalMinutes: 480,
        trackedMinutes: 285,
        queuedMinutes: 270,
      }),
    ).toEqual({ left: 195, free: 0, over: 75 });
    expect(
      dayCapacity({
        totalMinutes: 480,
        trackedMinutes: 600,
        queuedMinutes: 30,
      }),
    ).toEqual({ left: 0, free: 0, over: 30 });
  });

  it("finds the first task that does not fit", () => {
    expect(overflowIndex([120, 60, 30, 60], 270)).toBeNull();
    expect(overflowIndex([120, 60, 30, 60], 180)).toBe(2);
    expect(overflowIndex([30], 0)).toBe(0);
  });

  it("never overflows without a capacity", () => {
    expect(
      dayCapacity({ totalMinutes: 0, trackedMinutes: 45, queuedMinutes: 270 }),
    ).toEqual({ left: 0, free: 0, over: 0 });
  });
});
