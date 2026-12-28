import { useQuery } from "@tanstack/react-query";

import { todexClient } from "@lib/todex-client";

/** Keys of the open tasks that block this one; empty when nothing does. */
export function useTaskBlockers(taskId: string): string[] {
  const { data } = useQuery({
    queryKey: BLOCKED_TASKS_QUERY_KEY,
    queryFn: () => todexClient.relations.blockedTasks(),
    select: (blockedTasks) =>
      blockedTasks
        .find((blocked) => blocked.taskId === taskId)
        ?.blockers.map((blocker) => blocker.taskKey),
  });
  return data ?? [];
}

export const BLOCKED_TASKS_QUERY_KEY = ["blocked-tasks"];
