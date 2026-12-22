import { describe, expect, it } from "vitest";

import {
  CALENDAR_VIEWS,
  DEFAULT_VIEW_STATE,
  calendarViewName,
  clampDayCount,
  readViewState,
  viewStateEntries,
  withDayCount,
  withMode,
  zoomedHourHeight,
} from "./calendar-view-state";

function stored(values: Record<string, string>) {
  return readViewState((key) => values[key] ?? null);
}

describe("calendar view state", () => {
  it("clamps day count", () => {
    expect(clampDayCount(14)).toBe(14);
    expect(clampDayCount(0)).toBe(1);
    expect(clampDayCount(20)).toBe(14);
    expect(withDayCount(DEFAULT_VIEW_STATE, 20).dayCount).toBe(14);
  });

  it("caps both mode at two days", () => {
    const both = withMode(DEFAULT_VIEW_STATE, "both");
    expect(both.dayCount).toBe(2);
    expect(withDayCount(both, 9).dayCount).toBe(2);
    expect(
      stored({
        "todex.calendar.mode": "both",
        "todex.calendar.dayCount": "7",
      }),
    ).toMatchObject({ dayCount: 2, dayCountBeforeBoth: 7 });
  });

  it("restores the count after both", () => {
    const both = withMode(withDayCount(DEFAULT_VIEW_STATE, 9), "both");
    const reloaded = stored(
      Object.fromEntries(
        viewStateEntries(both).filter(
          (entry): entry is [string, string] => entry[1] !== null,
        ),
      ),
    );
    expect(reloaded).toEqual(both);
    expect(withMode(reloaded, "planned")).toMatchObject({
      dayCount: 9,
      dayCountBeforeBoth: null,
    });
  });

  it("keeps a count picked while in both", () => {
    const both = withMode(DEFAULT_VIEW_STATE, "both");
    expect(withMode(withDayCount(both, 1), "planned").dayCount).toBe(1);
    expect(withMode(withDayCount(both, 2), "planned").dayCount).toBe(3);
  });

  it("remembers the custom count but not Day or Week", () => {
    const five = withDayCount(DEFAULT_VIEW_STATE, 5);
    expect(five.customDayCount).toBe(5);
    expect(withDayCount(five, 1).customDayCount).toBe(5);
    expect(withDayCount(five, 7).customDayCount).toBe(5);
    expect(stored({ "todex.calendar.dayCount": "5" }).customDayCount).toBe(5);
  });

  it("keeps a stored week", () => {
    expect(stored({ "todex.calendar.dayCount": "7" }).dayCount).toBe(7);
  });

  it("ignores invalid stored values", () => {
    expect(
      stored({
        "todex.calendar.mode": "everything",
        "todex.calendar.dayCount": "15",
        "todex.calendar.dayCountBeforeBoth": "many",
        "todex.calendar.customDayCount": "7",
        "todex.calendar.hourHeight": "53",
      }),
    ).toEqual(DEFAULT_VIEW_STATE);
    expect(stored({})).toEqual(DEFAULT_VIEW_STATE);
  });

  it("restores the collapsed all-day row", () => {
    expect(
      stored({ "todex.calendar.allDayCollapsed": "true" }).allDayCollapsed,
    ).toBe(true);
    expect(
      stored({ "todex.calendar.allDayCollapsed": "yes" }).allDayCollapsed,
    ).toBe(false);
    expect(
      viewStateEntries({ ...DEFAULT_VIEW_STATE, allDayCollapsed: true }),
    ).toContainEqual(["todex.calendar.allDayCollapsed", "true"]);
  });

  it("steps the zoom and stops at both ends", () => {
    expect(zoomedHourHeight(52, 1)).toBe(64);
    expect(zoomedHourHeight(52, -1)).toBe(44);
    expect(zoomedHourHeight(100, 1)).toBe(100);
    expect(zoomedHourHeight(36, -1)).toBe(36);
  });

  it("has a view for every day count", () => {
    expect(Object.keys(CALENDAR_VIEWS)).toHaveLength(14);
    expect(CALENDAR_VIEWS[calendarViewName(14)]?.duration).toEqual({
      days: 14,
    });
  });
});
