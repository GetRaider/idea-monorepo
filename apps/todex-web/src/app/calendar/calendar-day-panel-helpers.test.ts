import { describe, expect, it } from "vitest";
import type { TimeOverview } from "@repo/api/todex";

import {
  formatSignedDuration,
  plannedByWeekday,
  planStatus,
  summarizeOverview,
  weekRange,
} from "./calendar-day-panel-helpers";

const spaces = [
  { id: "growth", name: "Software Growth", color: "#8b5cf6" },
  { id: "personal", name: "Personal", color: "#22c55e" },
];

describe("summarizeOverview", () => {
  it("sums each Space over the days and marks over and under plans", () => {
    const overview: TimeOverview = {
      days: [
        day("2026-12-03", 4, [
          time("personal", 120, 60, 30),
          time("growth", 300, 330, 45),
        ]),
        day("2026-12-04", 5, [time("growth", 300, 300, 0)]),
      ],
    };

    expect(summarizeOverview(overview, spaces)).toEqual({
      rows: [
        {
          spaceId: "growth",
          name: "Software Growth",
          color: "#8b5cf6",
          allocated: 600,
          planned: 630,
          actual: 45,
          left: 555,
          plan: "over",
        },
        {
          spaceId: "personal",
          name: "Personal",
          color: "#22c55e",
          allocated: 120,
          planned: 60,
          actual: 30,
          left: 90,
          plan: "under",
        },
      ],
      totals: { allocated: 720, planned: 690, actual: 75, left: 645 },
      unallocated: 10080 - 720,
    });
  });

  it("calls a plan that matches its allocation even, and keeps unknown Spaces last", () => {
    const summary = summarizeOverview(
      {
        days: [
          day("2026-12-03", 4, [
            time("gone", 0, 30, 0),
            time("personal", 60, 60, 90),
          ]),
        ],
      },
      spaces,
    );

    expect(
      summary.rows.map((row) => [row.spaceId, row.plan, row.left]),
    ).toEqual([
      ["personal", "even", -30],
      ["gone", "over", 0],
    ]);
    expect(summary.rows[1]?.name).toBe("Unknown Space");
  });
});

describe("weekRange", () => {
  it("runs Monday to Sunday around the given date", () => {
    expect(weekRange("2026-12-03")).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
    expect(weekRange("2026-12-06")).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
    expect(weekRange("2026-11-30")).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
    });
  });
});

describe("formatSignedDuration", () => {
  it("shows time over as a negative duration", () => {
    expect(formatSignedDuration(90)).toBe("1:30");
    expect(formatSignedDuration(-30)).toBe("−0:30");
  });
});

function day(
  date: string,
  weekday: number,
  rows: TimeOverview["days"][number]["spaces"],
) {
  return { date, weekday, spaces: rows };
}

function time(
  spaceId: string,
  allocated: number,
  planned: number,
  actual: number,
) {
  return { spaceId, allocated, planned, actual };
}

describe("plannedByWeekday", () => {
  it("reads a Space's planned minutes per weekday", () => {
    const overview: TimeOverview = {
      days: [
        day("2026-11-30", 1, [time("growth", 300, 240, 0)]),
        day("2026-12-01", 2, [time("personal", 60, 60, 0)]),
      ],
    };

    expect(plannedByWeekday(overview, "growth")).toEqual(new Map([[1, 240]]));
  });
});

describe("planStatus", () => {
  it("compares planned time with the allocation", () => {
    expect([planStatus(330, 300), planStatus(200, 300), planStatus(300, 300)]).toEqual([
      "over",
      "under",
      "even",
    ]);
  });
});
