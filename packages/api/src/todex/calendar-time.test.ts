import { describe, expect, it } from "vitest";

import { formatWallDateTime } from "./calendar-time";
import { expandRecurrenceStarts } from "./recurrence";

describe("wall time", () => {
  it.each([
    "Europe/Kyiv",
    "America/New_York",
    "Australia/Lord_Howe",
    "Asia/Kathmandu",
    "Pacific/Apia",
    "UTC",
  ])("matches Intl through a year of offset changes in %s", (timeZone) => {
    const formatter = new Intl.DateTimeFormat("sv-SE", {
      timeZone,
      dateStyle: "short",
      timeStyle: "medium",
    });
    const start = Date.UTC(2026, 0, 1, 0, 7, 13, 250);
    const wrong = Array.from(
      { length: 365 * 48 },
      (_, index) => new Date(start + index * 30 * 60_000),
    ).filter(
      (instant) =>
        formatWallDateTime(instant, timeZone) !==
        formatter.format(instant).replace(" ", "T"),
    );
    expect(wrong).toEqual([]);
  });

  it("keeps a repeat at its local time across a clock change", () => {
    const starts = expandRecurrenceStarts({
      start: new Date("2026-03-28T07:00:00.000Z"),
      rule: {
        frequency: "daily",
        interval: 1,
        timeZone: "Europe/Kyiv",
        end: { type: "never" },
      },
      rangeStart: new Date("2026-03-28T00:00:00.000Z"),
      rangeEnd: new Date("2026-03-31T00:00:00.000Z"),
    });
    expect(starts.map((start) => start.toISOString())).toEqual([
      "2026-03-28T07:00:00.000Z",
      "2026-03-29T06:00:00.000Z",
      "2026-03-30T06:00:00.000Z",
    ]);
  });
});
