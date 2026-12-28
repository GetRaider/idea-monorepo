"use client";

import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import { Checkbox } from "@components/ui";

import { StatusMenu } from "./task-board.ui";
import { statusAfterDoneToggle } from "./task-helpers";
import { useTasks } from "./tasks-provider";

/** Completes a task: a checkbox, or the status menu of a subtask. */
export function TaskDoneControl({ task, className }: TaskDoneControlProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  if (task.parentTaskId) {
    return (
      <span data-no-dnd="" className={className}>
        <StatusMenu
          status={task.status}
          onSelect={(status) => updateTaskStatus(task.id, status)}
        />
      </span>
    );
  }
  return (
    <Checkbox
      data-no-dnd=""
      aria-label={`Complete ${task.taskKey}`}
      className={className}
      checked={task.status === TaskStatus.DONE}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onCheckedChange={() =>
        updateTaskStatus(task.id, statusAfterDoneToggle(task.status))
      }
    />
  );
}

interface TaskDoneControlProps {
  task: Task;
  className?: string;
}
