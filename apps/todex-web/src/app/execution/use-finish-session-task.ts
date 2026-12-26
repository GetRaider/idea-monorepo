import { useQueryClient } from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { spaceTasksQueryOptions, useTasks } from "../planning/tasks-provider";
import { useExecution } from "./execution-provider";
import { isCountingTime, isFinishedTask, nextOpenTask } from "./execution-time";

/** Marks a task of the running session done and returns the next open one. */
export function useFinishSessionTask() {
  const queryClient = useQueryClient();
  const {
    state: { tasks },
  } = useExecution();
  const {
    actions: { updateTask },
  } = useTasks();

  return async function finishTask(taskId: string) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task || isFinishedTask(task)) return undefined;
    const next = nextOpenTask(tasks, taskId);
    const counting = tasks.filter(isCountingTime);
    const isOnlyCounting = counting.length === 1 && counting[0]?.id === taskId;
    const isCounting = isCountingTime(task);
    try {
      // The task's version comes from the Space list.
      const spaceTasks = await queryClient.ensureQueryData(
        spaceTasksQueryOptions(task.spaceId),
      );
      // Closing is refused while time runs for the task or its subtasks.
      const running = counting.filter(
        (item) =>
          item.id === taskId ||
          spaceTasks.find((other) => other.id === item.id)?.parentTaskId ===
            taskId,
      );
      for (const item of running) {
        await todexClient.execution.release({ taskId: item.id });
      }
      try {
        await updateTask(
          taskId,
          { status: TaskStatus.DONE },
          { quiet: true, silent: true },
        );
      } catch (error) {
        if (isCounting) await todexClient.execution.track({ taskId });
        throw error;
      }
      if (next && isOnlyCounting) {
        await todexClient.execution.track({ taskId: next.id });
      }
      return next;
    } catch {
      toast.error(`Could not mark ${task.taskKey} done`);
      return undefined;
    } finally {
      await queryClient.invalidateQueries({ queryKey: ["execution"] });
    }
  };
}
