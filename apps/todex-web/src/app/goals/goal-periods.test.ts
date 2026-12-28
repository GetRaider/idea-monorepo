import { describe, expect, it } from "vitest";
import {
  DocType,
  GoalStatus,
  TaskPriority,
  type DocSummary,
} from "@repo/api/todex";

import {
  addableYears,
  dueDatePeriod,
  formatGoalDate,
  goalPeriodLabel,
  groupGoals,
  yearChoices,
} from "./goal-periods";

describe("addableYears", () => {
  it("offers the years around the current one that are not shown", () => {
    expect(addableYears(2026, [2026, 2028])).toEqual([
      2025, 2027, 2029, 2030, 2031,
    ]);
  });
});

describe("groupGoals", () => {
  it("keeps an added year without goals", () => {
    const { years } = groupGoals(
      [goal("this year", { goalYear: 2026 })],
      [2028, 2026],
    );
    expect(
      years.map(({ year, count, averageProgress }) => [
        year,
        count,
        averageProgress,
      ]),
    ).toEqual([
      [2026, 1, 0],
      [2028, 0, 0],
    ]);
  });

  it("groups goals by year and quarter", () => {
    const { years, backlog } = groupGoals([
      goal("later", { goalYear: 2027, goalQuarter: 3 }),
      goal("someday"),
      goal("this year", { goalYear: 2026, goalQuarter: 4 }),
      goal("any time", { goalYear: 2027 }),
      goal("soon", { goalYear: 2027, goalQuarter: 1 }),
    ]);

    expect(
      years.map(({ year, count, quarters }) => ({
        year,
        count,
        quarters: quarters.map((group) => [
          group.quarter,
          group.goals.map((item) => item.title),
        ]),
      })),
    ).toEqual([
      { year: 2026, count: 1, quarters: [[4, ["this year"]]] },
      {
        year: 2027,
        count: 3,
        quarters: [
          [1, ["soon"]],
          [3, ["later"]],
          [null, ["any time"]],
        ],
      },
    ]);
    expect(backlog.map((item) => item.title)).toEqual(["someday"]);
  });

  it("averages progress of a year", () => {
    const { years } = groupGoals([
      goal("a", { goalYear: 2027, progressPercent: 35 }),
      goal("b", { goalYear: 2027, progressPercent: 60 }),
      goal("c", { goalYear: 2027, progressPercent: 0 }),
    ]);
    expect(years[0]?.averageProgress).toBe(32);
  });

  it("puts the nearest due date first and goals without one last", () => {
    const { backlog } = groupGoals([
      goal("none"),
      goal("late", { goalDeadline: "2027-03-31" }),
      goal("early", { goalDeadline: "2027-02-15" }),
    ]);
    expect(backlog.map((item) => item.title)).toEqual([
      "early",
      "late",
      "none",
    ]);
  });
});

describe("goal dates", () => {
  it("leaves out the current year", () => {
    expect(formatGoalDate("2026-12-31", 2026)).toBe("31 Dec");
    expect(formatGoalDate("2027-03-31", 2026)).toBe("31 Mar 2027");
  });

  it("names a period", () => {
    expect(goalPeriodLabel(2027, 1)).toBe("Q1 2027");
    expect(goalPeriodLabel(2027, null)).toBe("2027");
    expect(goalPeriodLabel(null, null)).toBe("Backlog");
  });
});

describe("planning a goal", () => {
  it("fills the period from a due date", () => {
    expect(dueDatePeriod("2027-02-15")).toEqual({
      deadline: "2027-02-15",
      year: 2027,
      quarter: 1,
    });
    expect(dueDatePeriod("2026-12-31")).toMatchObject({ quarter: 4 });
  });

  it("keeps the period when the due date is cleared", () => {
    expect(dueDatePeriod("")).toEqual({ deadline: null });
  });

  it("offers the goal's own year when it is out of range", () => {
    expect(yearChoices(2026, 2027)).toEqual([2026, 2027, 2028]);
    expect(yearChoices(2026, 2024)).toEqual([2024, 2026, 2027, 2028]);
  });
});

function goal(title: string, change: Partial<DocSummary> = {}): DocSummary {
  return {
    id: title,
    workspaceId: "workspace",
    spaceId: "space",
    folderId: null,
    databaseId: null,
    properties: {},
    type: DocType.GOAL,
    docKey: "D-1",
    title,
    research: null,
    hostsDatabase: false,
    usedInTasks: 0,
    goalStatus: GoalStatus.TODO,
    goalPriority: TaskPriority.MEDIUM,
    goalDeadline: null,
    goalYear: null,
    goalQuarter: null,
    goalTasks: { total: 0, done: 0 },
    progressPercent: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...change,
  };
}
