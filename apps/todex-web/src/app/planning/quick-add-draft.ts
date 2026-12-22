import { TaskPriority } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import {
  dateInputToLocalDayStartIso,
  dateInputToScheduleIso,
  isoToDateInput,
  startOfLocalDay,
} from "./task-helpers";

export const DEFAULT_QUICK_ADD_CHIPS: QuickAddChips = {
  priority: TaskPriority.MEDIUM,
  estimation: 30,
  when: "",
};

/** Today and tomorrow schedule the task; any other day is its due date. */
export function quickAddDates(when: QuickAddWhen): QuickAddDates {
  if (when === "today" || when === "tomorrow") {
    return {
      scheduleDate: dateInputToScheduleIso(localDayInput(when)),
      dueDate: null,
    };
  }
  return { scheduleDate: null, dueDate: dateInputToLocalDayStartIso(when) };
}

export function quickAddWhenFromDate(date: string): QuickAddWhen {
  if (date === localDayInput("today")) return "today";
  if (date === localDayInput("tomorrow")) return "tomorrow";
  return date;
}

function localDayInput(day: "today" | "tomorrow"): string {
  return isoToDateInput(startOfLocalDay(day === "today" ? 0 : 1).toISOString());
}

/** "today", "tomorrow", a "YYYY-MM-DD" due date, or empty. */
export type QuickAddWhen = string;

export interface QuickAddChips {
  priority: Task["priority"];
  estimation: number;
  when: QuickAddWhen;
}

export interface QuickAddDates {
  scheduleDate: string | null;
  dueDate: string | null;
}
