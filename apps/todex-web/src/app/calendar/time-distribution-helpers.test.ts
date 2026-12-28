import { describe, expect, it } from "vitest";
import type { SpaceDistribution } from "@repo/api/todex";

import {
  dailyMinutes,
  parseDailyHours,
  syncDraftSpaces,
  distributionTotals,
  formatDuration,
  parseClock,
  parseDuration,
  setAllocationLimit,
  anchorMovedToday,
  shortNights,
  sleepWarning,
  setAllocationMinutes,
} from "./time-distribution-helpers";

describe("durations", () => {
  it("formats minutes as h:mm", () => {
    expect(formatDuration(300)).toBe("5:00");
    expect(formatDuration(45)).toBe("0:45");
    expect(formatDuration(10080)).toBe("168:00");
  });

  it("parses h:mm, whole hours and blanks", () => {
    expect(parseDuration("5:00")).toBe(300);
    expect(parseDuration("1:30")).toBe(90);
    expect(parseDuration("2")).toBe(120);
    expect(parseDuration(" ")).toBe(0);
    expect(parseDuration("1:75")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
    expect(parseDuration("25:00")).toBeNull();
  });
});

describe("clock times", () => {
  it("reads an end at or before the start as the next morning", () => {
    expect(parseClock("08:30")).toBe(510);
    expect(parseClock("12 am", 510)).toBe(1440);
    expect(parseClock("00:00", 510)).toBe(1440);
    expect(parseClock("01:30", 510)).toBe(1530);
    expect(parseClock("23:00", 510)).toBe(1380);
    expect(parseClock("07:00", 510)).toBeNull();
    expect(parseClock("bad")).toBeNull();
  });
});

describe("distributionTotals", () => {
  const spaces: SpaceDistribution[] = [
    {
      spaceId: "software",
      tier: "p1",
      allocations: [
        { weekday: 1, minutes: 300, minMinutes: 0, maxMinutes: 300 },
        { weekday: 4, minutes: 300, minMinutes: 0, maxMinutes: 300 },
      ],
    },
    {
      spaceId: "side",
      tier: "p2",
      allocations: [
        { weekday: 4, minutes: 180, minMinutes: 0, maxMinutes: 180 },
      ],
    },
  ];

  it("sums per Space, per weekday and the week, and leaves the rest of 168 h unallocated", () => {
    const totals = distributionTotals(spaces);

    expect(totals.bySpace.get("software")).toBe(600);
    expect(totals.bySpace.get("side")).toBe(180);
    expect(totals.byWeekday[4]).toBe(480);
    expect(totals.byWeekday[0]).toBe(0);
    expect(totals.week).toBe(780);
    expect(totals.unallocated).toBe(10080 - 780);
  });
});

describe("setAllocationMinutes", () => {
  it("adds a weekday with no floor and the allocation as its cap", () => {
    expect(setAllocationMinutes([], 2, 60)).toEqual([
      { weekday: 2, minutes: 60, minMinutes: 0, maxMinutes: 60 },
    ]);
  });

  it("keeps floor ≤ allocation ≤ cap when the allocation moves", () => {
    const start = [
      { weekday: 2, minutes: 120, minMinutes: 90, maxMinutes: 150 },
    ];
    expect(setAllocationMinutes(start, 2, 180)).toEqual([
      { weekday: 2, minutes: 180, minMinutes: 90, maxMinutes: 180 },
    ]);
    expect(setAllocationMinutes(start, 2, 60)).toEqual([
      { weekday: 2, minutes: 60, minMinutes: 60, maxMinutes: 150 },
    ]);
  });

  it("removes the weekday when the allocation is cleared", () => {
    const start = [
      { weekday: 2, minutes: 120, minMinutes: 0, maxMinutes: 120 },
    ];
    expect(setAllocationMinutes(start, 2, 0)).toEqual([]);
  });
});

describe("setAllocationLimit", () => {
  const start = [{ weekday: 4, minutes: 300, minMinutes: 0, maxMinutes: 300 }];

  it("sets a floor or a cap for one weekday", () => {
    expect(setAllocationLimit(start, 4, "minMinutes", 180)[0]?.minMinutes).toBe(
      180,
    );
    expect(setAllocationLimit(start, 4, "maxMinutes", 360)[0]?.maxMinutes).toBe(
      360,
    );
  });

  it("never lets a floor rise above or a cap fall below the allocation", () => {
    expect(setAllocationLimit(start, 4, "minMinutes", 400)[0]?.minMinutes).toBe(
      300,
    );
    expect(setAllocationLimit(start, 4, "maxMinutes", 60)[0]?.maxMinutes).toBe(
      300,
    );
  });
});

describe("sleepWarning", () => {
  it("warns when today's end to tomorrow's start is under the minimum", () => {
    // 00:00 end, 07:30 start: 7:30 of sleep.
    expect(sleepWarning(1440, 450, 480)).toBe(
      "Sleep would be 7:30, under your 8:00 minimum.",
    );
    expect(sleepWarning(1380, 450, 480)).toBeNull();
    expect(sleepWarning(1440, 480, 480)).toBeNull();
  });
});

describe("shortNights", () => {
  it("lists each night under the minimum, wrapping Saturday to Sunday", () => {
    const nights = shortNights(
      [
        { weekday: 1, startMinute: 510, endMinute: 1470 },
        { weekday: 6, startMinute: 510, endMinute: 1500 },
        { weekday: 0, startMinute: 420, endMinute: 1380 },
      ],
      480,
    );
    // Mon ends 00:30, Tue starts at the 08:30 default: 8:00, not short.
    // Sat ends 01:00, Sun starts 07:00: 6:00.
    expect(nights).toEqual([{ weekday: 6, minutes: 360 }]);
  });
});

describe("anchorMovedToday", () => {
  const bounds = [
    {
      weekday: 4,
      startMinute: 480,
      endMinute: 1410,
      startAnchorEventId: "wake",
    },
  ];

  it("is true when today's occurrence of an anchor series changed", () => {
    const moved = {
      id: "exception",
      seriesEventId: "wake",
      start: "2026-12-03T07:45:00.000Z",
    };
    expect(anchorMovedToday(moved, bounds, "2026-12-03", "UTC")).toBe(true);
  });

  it("is false for another day, another event, or a weekday without anchors", () => {
    const tomorrow = {
      id: "x",
      seriesEventId: "wake",
      start: "2026-12-04T07:45:00.000Z",
    };
    const other = {
      id: "gym",
      seriesEventId: null,
      start: "2026-12-03T08:00:00.000Z",
    };
    expect(anchorMovedToday(tomorrow, bounds, "2026-12-03", "UTC")).toBe(false);
    expect(anchorMovedToday(other, bounds, "2026-12-03", "UTC")).toBe(false);
    expect(anchorMovedToday(tomorrow, bounds, "2026-12-04", "UTC")).toBe(false);
  });
});

describe("syncDraftSpaces", () => {
  const space = (spaceId: string, minutes = 0) => ({
    spaceId,
    tier: null,
    allocations: minutes
      ? [{ weekday: 1, minutes, minMinutes: 0, maxMinutes: minutes }]
      : [],
  });

  it("adds new spaces, drops deleted ones and keeps unsaved edits", () => {
    const draft = { spaces: [space("a", 60), space("gone")], dayBounds: [] };
    const fresh = { spaces: [space("a"), space("new")], dayBounds: [] };

    expect(syncDraftSpaces(draft, fresh).spaces).toEqual([
      space("a", 60),
      space("new"),
    ]);
  });
});

describe("daily time of a Space", () => {
  const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    minutes: 90,
    minMinutes: 0,
    maxMinutes: 90,
  }));

  it("is known only when all weekdays agree", () => {
    expect(dailyMinutes([])).toBe(0);
    expect(dailyMinutes(everyDay)).toBe(90);
    expect(dailyMinutes(everyDay.slice(1))).toBeNull();
  });

  it("reads hours as a decimal or a clock", () => {
    expect(parseDailyHours("1.5")).toBe(90);
    expect(parseDailyHours("1,25")).toBe(75);
    expect(parseDailyHours("1:30")).toBe(90);
    expect(parseDailyHours("4")).toBe(240);
    expect(parseDailyHours("25")).toBeNull();
    expect(parseDailyHours("many")).toBeNull();
  });
});
