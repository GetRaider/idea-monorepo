"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Task } from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  bulkChangeMessage,
  bulkPatch,
  isRoot,
  isSubtask,
  planBulkChange,
  queueMessage,
  runForTasks,
  splitQueued,
  taskKeys,
  undoPatch,
  type BulkChange,
  type BulkPlan,
} from "./task-bulk";
import { useTasks } from "./tasks-provider";

/** Changes several tasks and reports the result in one toast. */
export function useBulkTasks() {
  const {
    state: { tasks, view },
    actions: { updateTask, selectTasks },
  } = useTasks();
  const queryClient = useQueryClient();
  const viewKey = JSON.stringify(view);
  const visibleViewKeyRef = useRef<string | null>(null);

  useEffect(() => {
    visibleViewKeyRef.current = viewKey;
    return () => {
      visibleViewKeyRef.current = null;
    };
  }, [viewKey]);

  async function changeTasks(
    taskIds: ReadonlySet<string>,
    change: BulkChange,
    options: { reselect: boolean },
  ) {
    const plan = planBulkChange(tasks, taskIds, change);
    if (plan.targets.length === 0) return;
    const losesLinks =
      change.kind === "space" && (await hasCalendarLinks(plan.requests));
    const failed = await runForTasks(plan.requests, (task) =>
      updateTask(task.id, bulkPatch(change), { quiet: true, silent: true }),
    );
    const message = bulkChangeMessage(change, plan.targets, failed);
    if (message.allFailed) {
      toast.error(message.failure ?? "Could not change the tasks");
      return;
    }
    const failedIds = new Set(failed.map((task) => task.id));
    const undo = plan.canUndo
      ? () => {
          void undoChange(plan, change, failedIds);
          if (options.reselect && visibleViewKeyRef.current === viewKey) {
            selectTasks(plan.targets.map((task) => task.id));
          }
        }
      : undefined;
    const description = [
      message.failure,
      losesLinks
        ? "Links to calendar events and blocks were removed. Undo does not bring them back."
        : null,
    ]
      .filter(Boolean)
      .join(". ");
    const show = message.failure ? toast.error : toast.success;
    show(message.changed, { undo, description: description || undefined });
  }

  async function undoChange(
    plan: BulkPlan,
    change: BulkChange,
    skippedIds: ReadonlySet<string>,
  ) {
    const snapshot = plan.snapshot.filter(
      (task) =>
        !skippedIds.has(task.id) &&
        !(task.parentTaskId && skippedIds.has(task.parentTaskId)),
    );
    const spaceIds = new Set(snapshot.map((task) => task.spaceId));
    if (change.kind === "space") spaceIds.add(change.spaceId);
    const failed: Task[] = [];
    // Restoring a parent changes its subtasks, so they are read again after it.
    for (const group of [snapshot.filter(isRoot), snapshot.filter(isSubtask)]) {
      if (group.length === 0) continue;
      const current = await currentTasks(spaceIds).catch(() => null);
      failed.push(
        ...(await runForTasks(group, async (before) => {
          const task = current?.get(before.id);
          if (!task) throw new Error("Task not found");
          const patch = undoPatch(change.kind, before, task);
          if (!patch) return;
          await updateTask(
            task.id,
            { ...patch, version: task.version },
            { quiet: true, silent: true },
          );
        })),
      );
    }
    if (failed.length > 0) toast.error(`Could not undo ${taskKeys(failed)}`);
  }

  async function enqueueTasks(taskIds: ReadonlySet<string>) {
    const selected = tasks.filter((task) => taskIds.has(task.id));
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
  }

  return { changeTasks, enqueueTasks };
}

/** Moving a task to another Space removes these links on the server. */
async function hasCalendarLinks(tasks: readonly Task[]): Promise<boolean> {
  const taskIds = new Set(tasks.map((task) => task.id));
  try {
    const [links, templates] = await Promise.all([
      todexClient.calendar.events.taskLinks(),
      todexClient.calendar.templates.list(),
    ]);
    return (
      links.some((link) => taskIds.has(link.taskId)) ||
      templates.some((template) =>
        template.taskScope.some((taskId) => taskIds.has(taskId)),
      )
    );
  } catch {
    return false;
  }
}

async function currentTasks(
  spaceIds: ReadonlySet<string>,
): Promise<Map<string, Task>> {
  const lists = await Promise.all(
    [...spaceIds].map((spaceId) => todexClient.tasks.list({ spaceId })),
  );
  return new Map(lists.flat().map((task) => [task.id, task]));
}
