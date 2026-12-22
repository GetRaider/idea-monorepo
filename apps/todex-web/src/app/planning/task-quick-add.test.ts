import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { quickAddDates, quickAddWhenFromDate } from "./quick-add-draft";

describe("quick add", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 8, 10, 15));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("maps today to a schedule slot", () => {
    expect(quickAddDates("today")).toEqual({
      scheduleDate: new Date(2026, 8, 10, 9).toISOString(),
      dueDate: null,
    });
    expect(quickAddDates("tomorrow")).toEqual({
      scheduleDate: new Date(2026, 8, 11, 9).toISOString(),
      dueDate: null,
    });
  });

  it("maps a date to a due date", () => {
    expect(quickAddDates("2026-09-15")).toEqual({
      scheduleDate: null,
      dueDate: new Date(2026, 8, 15).toISOString(),
    });
    expect(quickAddDates("")).toEqual({ scheduleDate: null, dueDate: null });
  });

  it("treats a picked today or tomorrow as a schedule", () => {
    expect(quickAddWhenFromDate("2026-09-10")).toBe("today");
    expect(quickAddWhenFromDate("2026-09-11")).toBe("tomorrow");
    expect(quickAddWhenFromDate("2026-09-12")).toBe("2026-09-12");
  });
});
