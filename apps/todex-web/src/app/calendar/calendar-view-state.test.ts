import { describe, expect, it } from "vitest";

import {
  CALENDAR_VIEWS,
  DEFAULT_FILTERS,
  DEFAULT_VIEW_STATE,
  calendarViewName,
  clampDayCount,
  countActiveFilters,
  readViewState,
  viewStateEntries,
  withDayCount,
  withMode,
  withSpaceShown,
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
        "todex.calendar.filters": '{"events":"no","hiddenSpaceIds":7}',
      }),
    ).toEqual(DEFAULT_VIEW_STATE);
    expect(stored({ "todex.calendar.filters": "{broken" })).toEqual(
      DEFAULT_VIEW_STATE,
    );
    expect(stored({})).toEqual(DEFAULT_VIEW_STATE);
  });

  it("counts active filters", () => {
    const spaces = [{ id: "space-1" }, { id: "space-2" }];
    expect(countActiveFilters(DEFAULT_FILTERS, spaces)).toBe(0);
    expect(
      countActiveFilters(
        {
          events: false,
          tasks: false,
          taskScope: true,
          busy: true,
          hiddenSpaceIds: ["space-1", "deleted"],
        },
        spaces,
      ),
    ).toBe(4);
  });

  it("restores filters after a reload", () => {
    const filters = {
      ...withSpaceShown(DEFAULT_FILTERS, "space-1", false),
      taskScope: true,
    };
    const entries = viewStateEntries({ ...DEFAULT_VIEW_STATE, filters });
    const [, text] = entries.find(([key]) => key === "todex.calendar.filters")!;
    expect(stored({ "todex.calendar.filters": text! }).filters).toEqual(
      filters,
    );
    expect(withSpaceShown(filters, "space-1", true).hiddenSpaceIds).toEqual([]);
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

  it("keeps the mini month collapsed until it is opened", () => {
    expect(stored({}).miniMonthOpen).toBe(false);
    expect(
      stored({ "todex.calendar.miniMonthOpen": "true" }).miniMonthOpen,
    ).toBe(true);
    expect(
      viewStateEntries({ ...DEFAULT_VIEW_STATE, miniMonthOpen: true }),
    ).toContainEqual(["todex.calendar.miniMonthOpen", "true"]);
  });

  it("steps the zoom and stops at both ends", () => {
    expect(zoomedHourHeight(52, 1)).toBe(64);
    expect(zoomedHourHeight(52, -1)).toBe(44);
    expect(zoomedHourHeight(100, 1)).toBe(100);
    expect(zoomedHourHeight(36, -1)).toBe(36);
  });

  it("pages every view by the days it shows", () => {
    for (const view of Object.values(CALENDAR_VIEWS)) {
      expect(view.dateIncrement).toEqual(view.duration);
    }
  });

  it("has a view for every day count", () => {
    expect(Object.keys(CALENDAR_VIEWS)).toHaveLength(14);
    expect(CALENDAR_VIEWS[calendarViewName(14)]?.duration).toEqual({
      days: 14,
    });
  });
});
