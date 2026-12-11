import { describe, expect, it } from "vitest";

import {
  formatDurationLabel,
  fullCalendarEventBounds,
} from "./calendar-datetime";

describe("fullCalendarEventBounds", () => {
  it("uses the wall dates for an all-day event", () => {
    expect(
      fullCalendarEventBounds(
        new Date("2026-12-10T23:00:00.000Z"),
        new Date("2026-12-11T23:00:00.000Z"),
        true,
        "Europe/Warsaw",
      ),
    ).toEqual({ start: "2026-12-11", end: "2026-12-12" });
  });
});

describe("formatDurationLabel", () => {
  it("shows minutes, hours, or both", () => {
    expect(formatDurationLabel(45)).toBe("45m");
    expect(formatDurationLabel(60)).toBe("1h");
    expect(formatDurationLabel(270)).toBe("4h 30m");
  });
});
