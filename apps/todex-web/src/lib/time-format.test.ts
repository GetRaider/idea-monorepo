import { describe, expect, it } from "vitest";

import {
  formatMinuteOfDay,
  formatTimeOfDay,
  parseTimeOfDay,
} from "./time-format";

describe("formatMinuteOfDay", () => {
  it("formats midnight and noon", () => {
    expect(formatMinuteOfDay(0, "24h")).toBe("00:00");
    expect(formatMinuteOfDay(0, "12h")).toBe("12 am");
    expect(formatMinuteOfDay(30, "12h")).toBe("12:30 am");
    expect(formatMinuteOfDay(720, "24h")).toBe("12:00");
    expect(formatMinuteOfDay(720, "12h")).toBe("12 pm");
  });

  it("wraps past midnight", () => {
    expect(formatMinuteOfDay(1440, "24h")).toBe("00:00");
    expect(formatMinuteOfDay(1530, "24h")).toBe("01:30");
    expect(formatMinuteOfDay(1530, "12h")).toBe("1:30 am");
  });
});

describe("formatTimeOfDay", () => {
  it("uses the local time of the date", () => {
    const date = new Date(2026, 11, 22, 14, 30);
    expect(formatTimeOfDay(date, "24h")).toBe("14:30");
    expect(formatTimeOfDay(date, "12h")).toBe("2:30 pm");
  });
});

describe("parseTimeOfDay", () => {
  it("parses both formats", () => {
    expect(parseTimeOfDay("14:30")).toBe(870);
    expect(parseTimeOfDay(" 2:30 PM ")).toBe(870);
    expect(parseTimeOfDay("2pm")).toBe(840);
    expect(parseTimeOfDay("8:30")).toBe(510);
    expect(parseTimeOfDay("12 am")).toBe(0);
    expect(parseTimeOfDay("12 pm")).toBe(720);
  });

  it("rejects invalid text", () => {
    for (const text of ["", "abc", "14", "24:00", "14:60", "13 pm", "0 am"]) {
      expect(parseTimeOfDay(text)).toBeNull();
    }
  });
});
