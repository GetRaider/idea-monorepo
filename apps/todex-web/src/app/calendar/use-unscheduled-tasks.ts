"use client";

import { useMemo } from "react";

import { useCalendar } from "./calendar-provider";
import { unscheduledTasks } from "./calendar-task-helpers";

/** What To schedule lists; the toolbar count reads the same list. */
export function useUnscheduledTasks() {
  const {
    state: { tasks, taskLinks, filters },
  } = useCalendar();
  return useMemo(
    () => unscheduledTasks(tasks, taskLinks, filters.hiddenSpaceIds),
    [tasks, taskLinks, filters.hiddenSpaceIds],
  );
}
