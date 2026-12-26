"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { Task } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { queueMessage, runForTasks, splitQueued, taskKeys } from "./task-bulk";

/** Adds several tasks to the execution queue and reports the result in one toast. */
export function useEnqueueTasks() {
  const queryClient = useQueryClient();

  return async function enqueueTasks(selected: Task[]) {
    if (selected.length === 0) return;
    try {
      const { queue } = await todexClient.execution.state();
      const { toAdd, alreadyQueued } = splitQueued(
        selected,
        queue.map((item) => item.taskId),
      );
      const failed = await runForTasks(toAdd, (task) =>
        todexClient.execution.enqueue({ taskId: task.id }),
      );
      const failure =
        failed.length > 0 ? `Could not add ${taskKeys(failed)}` : undefined;
      const added = toAdd.length - failed.length;
      if (failure && added === 0) {
        toast.error(failure);
        return;
      }
      const show = failure
        ? toast.error
        : added > 0
          ? toast.success
          : toast.info;
      show(queueMessage({ added, alreadyQueued: alreadyQueued.length }), {
        description: failure,
      });
    } catch {
      toast.error("Could not read the execution queue");
    } finally {
      void queryClient.invalidateQueries({ queryKey: ["execution"] });
    }
  };
}
