import { describe, expect, it } from "vitest";

import { scopeSlotWindow } from "./calendar-scope";

const now = new Date("2026-12-07T11:20:00.000Z");

describe("scopeSlotWindow", () => {
  it("uses a one-off event's own time", () => {
    expect(
      scopeSlotWindow(
        {
          start: new Date("2026-12-09T10:00:00.000Z"),
          end: new Date("2026-12-09T11:00:00.000Z"),
          recurrence: null,
          rawRrule: null,
        },
        now,
      ),
    ).toEqual({
      startAt: "2026-12-09T10:00:00.000Z",
      endAt: "2026-12-09T11:00:00.000Z",
    });
  });

  it("uses today's occurrence of a repeating event, even once it has ended", () => {
    expect(
      scopeSlotWindow(
        {
          start: new Date("2026-12-01T10:00:00.000Z"),
          end: new Date("2026-12-01T11:00:00.000Z"),
          recurrence: {
            frequency: "daily",
            interval: 1,
            timeZone: "UTC",
            end: { type: "never" },
          },
          rawRrule: null,
        },
        now,
      ),
    ).toEqual({
      startAt: "2026-12-07T10:00:00.000Z",
      endAt: "2026-12-07T11:00:00.000Z",
    });
  });

  it("leaves tasks alone for a Google rule it cannot expand", () => {
    expect(
      scopeSlotWindow(
        {
          start: new Date("2026-12-01T10:00:00.000Z"),
          end: new Date("2026-12-01T11:00:00.000Z"),
          recurrence: null,
          rawRrule: "RRULE:FREQ=DAILY",
        },
        now,
      ),
    ).toBeNull();
  });
});
