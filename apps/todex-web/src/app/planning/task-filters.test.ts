import { describe, expect, it } from "vitest";
import { TaskPriority } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import {
  DEFAULT_TASK_FILTERS,
  countTaskFilters,
  hasActiveTaskFilters,
  matchesTaskFilters,
  togglePriorityFilter,
  type TaskScheduleFilter,
} from "./task-filters";

const NOW = new Date(2026, 8, 10, 15);

describe("task filters", () => {
  it("filters by priority", () => {
    const filters = {
      ...DEFAULT_TASK_FILTERS,
      priorities: [TaskPriority.HIGH, TaskPriority.LOW],
    };
    const matches = (priority: Task["priority"]) =>
      matchesTaskFilters(task({ priority }), filters, NOW);
    expect(matches(TaskPriority.HIGH)).toBe(true);
    expect(matches(TaskPriority.LOW)).toBe(true);
    expect(matches(TaskPriority.MEDIUM)).toBe(false);
  });

  it("filters by due date", () => {
    const filters = { ...DEFAULT_TASK_FILTERS, hasDueDate: true };
    expect(matchesTaskFilters(task({}), filters, NOW)).toBe(false);
    expect(
      matchesTaskFilters(task({ dueDate: localIso(12) }), filters, NOW),
    ).toBe(true);
  });

  it("filters by schedule", () => {
    const today = task({ scheduleSlots: [slot(10)] });
    const tomorrow = task({ scheduleSlots: [slot(11)] });
    const retired = task({
      scheduleSlots: [{ ...slot(10), retiredAt: localIso(9) }],
    });
    const repeating = task({
      recurrence: {
        frequency: "daily",
        interval: 1,
        timeZone: "UTC",
        end: { type: "never" },
      },
    });
    const due = task({ dueDate: localIso(12) });
    const matching = (schedule: TaskScheduleFilter) =>
      [today, tomorrow, retired, repeating, due].filter((item) =>
        matchesTaskFilters(item, { ...DEFAULT_TASK_FILTERS, schedule }, NOW),
      );
    expect(matching({ kind: "any" })).toHaveLength(5);
    expect(matching({ kind: "today" })).toEqual([today]);
    expect(matching({ kind: "tomorrow" })).toEqual([tomorrow]);
    expect(matching({ kind: "regular" })).toEqual([repeating]);
    expect(matching({ kind: "none" })).toEqual([retired, due]);
    expect(matching({ kind: "date", date: "2026-09-11" })).toEqual([tomorrow]);
    expect(matching({ kind: "date", date: "2026-09-12" })).toEqual([due]);
  });

  it("counts active filters", () => {
    expect(countTaskFilters(DEFAULT_TASK_FILTERS)).toBe(0);
    expect(hasActiveTaskFilters(DEFAULT_TASK_FILTERS)).toBe(false);

    const scheduled = {
      ...DEFAULT_TASK_FILTERS,
      schedule: { kind: "today" as const },
    };
    expect(countTaskFilters(scheduled)).toBe(0);
    expect(hasActiveTaskFilters(scheduled)).toBe(true);

    const filtered = togglePriorityFilter(
      { ...scheduled, hasDueDate: true },
      TaskPriority.HIGH,
    );
    expect(countTaskFilters(filtered)).toBe(2);
    expect(
      togglePriorityFilter(filtered, TaskPriority.HIGH).priorities,
    ).toEqual([]);
  });
});

function localIso(day: number): string {
  return new Date(2026, 8, day, 9).toISOString();
}

function slot(day: number): Task["scheduleSlots"][number] {
  return {
    id: `slot-${day}`,
    startAt: localIso(day),
    endAt: new Date(2026, 8, day, 10).toISOString(),
    retiredAt: null,
  };
}

function task(
  overrides: Partial<
    Pick<Task, "priority" | "dueDate" | "scheduleSlots" | "recurrence">
  >,
): Task {
  return {
    priority: TaskPriority.MEDIUM,
    dueDate: null,
    scheduleSlots: [],
    recurrence: null,
    ...overrides,
  } as Task;
}
