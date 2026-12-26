import { describe, expect, it } from "vitest";

import { covers, loadWindow } from "./calendar-window";

const DAY_MS = 86_400_000;

function week(startDay: number) {
  const start = Date.parse("2026-12-21T22:00:00.000Z") + startDay * DAY_MS;
  return {
    from: new Date(start).toISOString(),
    to: new Date(start + 7 * DAY_MS).toISOString(),
  };
}

describe("loadWindow", () => {
  it("still covers the next and previous week from any day", () => {
    for (let day = 0; day < 28; day += 1) {
      const window = loadWindow(week(day));
      expect(covers(window, week(day + 7))).toBe(true);
      expect(covers(window, week(day - 7))).toBe(true);
    }
  });

  it("asks for few different windows while moving day by day", () => {
    const windows = Array.from({ length: 28 }, (_, day) =>
      JSON.stringify(loadWindow(week(day))),
    );
    expect(new Set(windows).size).toBeLessThanOrEqual(5);
  });

  it("does not cover a far date", () => {
    expect(covers(loadWindow(week(0)), week(60))).toBe(false);
  });
});
