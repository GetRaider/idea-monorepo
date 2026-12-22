import { describe, expect, it } from "vitest";

import { plannableBusinessHours } from "./calendar-plannable-shading";

const bounds = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  startMinute: 510,
  endMinute: 1500,
}));

describe("plannableBusinessHours", () => {
  // 2026-12-22 is a Tuesday.
  const from = new Date(2026, 11, 22);
  const to = new Date(2026, 11, 24);

  it("covers the visible days and the night before", () => {
    const hours = plannableBusinessHours(from, to, bounds);
    expect(hours?.map((entry) => entry.startRecur)).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
    ]);
    expect(hours?.[1]).toEqual({
      daysOfWeek: [2],
      startRecur: "2026-12-22",
      endRecur: "2026-12-23",
      startTime: "08:30",
      endTime: "25:00",
    });
  });

  it("uses a day's own hours over its weekday's", () => {
    const hours = plannableBusinessHours(
      from,
      to,
      bounds,
      new Map([["2026-12-22", { startMinute: 600, endMinute: 1200 }]]),
    );
    expect(hours?.map((entry) => entry.startTime)).toEqual([
      "08:30",
      "10:00",
      "08:30",
    ]);
  });

  it("shades nothing until the hours are known", () => {
    expect(plannableBusinessHours(from, to, [])).toBeNull();
  });
});
