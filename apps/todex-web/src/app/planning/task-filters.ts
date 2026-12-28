import type { Task } from "@repo/api/todex";

import {
  PRIORITY_ORDER,
  STATUS_ORDER,
  dateInputToLocalDayStartIso,
  localDaysBetween,
  type NestedTask,
} from "./task-helpers";

export const DEFAULT_TASK_FILTERS: TaskFilters = {
  priorities: [],
  hasDueDate: false,
  schedule: { kind: "any" },
};

/** The number on the Filter button; Schedule has its own button. */
export function countTaskFilters(filters: TaskFilters): number {
  return filters.priorities.length + (filters.hasDueDate ? 1 : 0);
}

export function hasActiveTaskFilters(filters: TaskFilters): boolean {
  return countTaskFilters(filters) > 0 || filters.schedule.kind !== "any";
}

export function togglePriorityFilter(
  filters: TaskFilters,
  priority: Task["priority"],
): TaskFilters {
  return {
    ...filters,
    priorities: PRIORITY_ORDER.filter(
      (item) => filters.priorities.includes(item) !== (item === priority),
    ),
  };
}

export function matchesTaskFilters(
  task: Task,
  filters: TaskFilters,
  now: Date,
): boolean {
  if (
    filters.priorities.length > 0 &&
    !filters.priorities.includes(task.priority)
  ) {
    return false;
  }
  if (filters.hasDueDate && task.dueDate == null) return false;
  return matchesSchedule(task, filters.schedule, now);
}

/** Top-level tasks are filtered; their subtasks stay with them. */
export function filterTaskGroups(
  groups: Record<Task["status"], NestedTask[]>,
  filters: TaskFilters,
  now: Date,
): Record<Task["status"], NestedTask[]> {
  if (!hasActiveTaskFilters(filters)) return groups;
  const filtered = {} as Record<Task["status"], NestedTask[]>;
  for (const status of STATUS_ORDER) {
    filtered[status] = groups[status].filter((task) =>
      matchesTaskFilters(task, filters, now),
    );
  }
  return filtered;
}

export function isTaskFilters(value: unknown): value is TaskFilters {
  if (!value || typeof value !== "object") return false;
  const candidate = value as {
    priorities?: unknown;
    hasDueDate?: unknown;
    schedule?: unknown;
  };
  return (
    Array.isArray(candidate.priorities) &&
    candidate.priorities.every((priority) =>
      PRIORITY_ORDER.includes(priority),
    ) &&
    typeof candidate.hasDueDate === "boolean" &&
    isScheduleFilter(candidate.schedule)
  );
}

function matchesSchedule(
  task: Task,
  schedule: TaskScheduleFilter,
  now: Date,
): boolean {
  // Closed tasks count too, so Done keeps what was planned for that day.
  const slots = task.scheduleSlots.filter((slot) => slot.retiredAt == null);
  const hasSlotOn = (day: Date) =>
    slots.some((slot) => localDaysBetween(day, new Date(slot.startAt)) === 0);
  switch (schedule.kind) {
    case "any":
      return true;
    case "today":
      return hasSlotOn(now);
    case "tomorrow": {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return hasSlotOn(tomorrow);
    }
    case "regular":
      return task.recurrence != null;
    case "none":
      return slots.length === 0 && task.recurrence == null;
    case "date": {
      const dayStart = dateInputToLocalDayStartIso(schedule.date);
      if (!dayStart) return true;
      const day = new Date(dayStart);
      return (
        hasSlotOn(day) ||
        (task.dueDate != null &&
          localDaysBetween(day, new Date(task.dueDate)) === 0)
      );
    }
  }
}

function isScheduleFilter(value: unknown): value is TaskScheduleFilter {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { kind?: unknown; date?: unknown };
  if (candidate.kind === "date") {
    return (
      typeof candidate.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(candidate.date)
    );
  }
  return SCHEDULE_KINDS.some((kind) => kind === candidate.kind);
}

const SCHEDULE_KINDS = ["any", "today", "tomorrow", "regular", "none"] as const;

export type TaskScheduleFilter =
  { kind: (typeof SCHEDULE_KINDS)[number] } | { kind: "date"; date: string };

export interface TaskFilters {
  priorities: Task["priority"][];
  hasDueDate: boolean;
  schedule: TaskScheduleFilter;
}
