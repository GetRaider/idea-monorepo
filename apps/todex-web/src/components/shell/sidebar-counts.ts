import type { Task } from "@repo/api/todex";

import { isClosedStatus } from "../../app/planning/task-helpers";

export function buildSidebarCounts({
  todayTasks,
  inboxTasks,
  inboxId,
  queueLength,
  sessionLive,
}: SidebarCountsInput): SidebarCounts {
  const spaces: Record<string, number> = {};
  for (const task of todayTasks.filter(isCountable)) {
    spaces[task.spaceId] = (spaces[task.spaceId] ?? 0) + 1;
  }
  if (inboxId) {
    delete spaces[inboxId];
    const inboxOpen = inboxTasks.filter(isCountable).length;
    if (inboxOpen > 0) spaces[inboxId] = inboxOpen;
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
  spaces: Record<string, number>;
  execution: number | null;
}

interface SidebarCountsInput {
  todayTasks: Task[];
  inboxTasks: Task[];
  inboxId: string | null;
  queueLength: number;
  sessionLive: boolean;
}
