import type { Task } from "@repo/api/todex";

import { isClosedStatus } from "../../app/planning/task-helpers";

export function buildSidebarCounts({
  tasks,
  queueLength,
  sessionLive,
}: SidebarCountsInput): SidebarCounts {
  const spaces: Record<string, number> = {};
  for (const task of tasks.filter(isCountable)) {
    spaces[task.spaceId] = (spaces[task.spaceId] ?? 0) + 1;
  }
  return {
    spaces,
    execution: sessionLive || queueLength === 0 ? null : queueLength,
  };
}

function isCountable(task: Task) {
  return task.parentTaskId === null && !isClosedStatus(task.status);
}

export interface SidebarCounts {
  /** Open tasks by Space, subtasks left out. */
  spaces: Record<string, number>;
  execution: number | null;
}

interface SidebarCountsInput {
  /** Tasks of every Space. */
  tasks: Task[];
  queueLength: number;
  sessionLive: boolean;
}
