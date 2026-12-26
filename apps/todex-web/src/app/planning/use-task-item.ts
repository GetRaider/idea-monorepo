"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { formatEstimation } from "@repo/api/todex";
import type { Task, UpdateTaskBody } from "@repo/api/todex";

import { toast } from "@lib/toast";

import { withFirstSlot, type SlotTimes } from "./schedule-slot";
import { formatTaskDay, PRIORITY_LABEL } from "./task-helpers";
import { isToggleClick, orderedTaskIds } from "./task-selection";
import { useTasks } from "./tasks-provider";

/** Opening waits this long, so a double-click can rename without opening. */
const OPEN_DELAY_MS = 180;

/** Pointer gestures and in-place edits shared by the task card and row. */
export function useTaskItem(task: Task) {
  const {
    state: { selectedTaskId, selectedTaskIds, renamingTaskId, cursorTaskId },
    actions: {
      clickTask,
      setCursorTaskId,
      startRename,
      stopRename,
      updateTask,
    },
    meta: { renameDraftRef },
  } = useTasks();
  const openTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(openTimerRef.current), []);

  function click(event: MouseEvent<HTMLElement>) {
    if (isNestedControl(event)) return;
    window.clearTimeout(openTimerRef.current);
    const gesture = {
      shift: event.shiftKey,
      toggle: isToggleClick(event, navigator.platform),
    };
    const visibleIds = orderedTaskIds(
      event.currentTarget.closest("[data-task-surface]"),
    );
    if (gesture.shift || gesture.toggle) {
      clickTask(task.id, gesture, visibleIds);
      return;
    }
    if (event.detail > 1) return;
    // Marks the task at once; the wait below is only for the panel.
    setCursorTaskId(task.id);
    openTimerRef.current = window.setTimeout(
      () => clickTask(task.id, gesture, visibleIds),
      OPEN_DELAY_MS,
    );
  }

  function doubleClick(event: MouseEvent<HTMLElement>) {
    if (isNestedControl(event)) return;
    if (event.shiftKey || event.metaKey || event.ctrlKey) return;
    window.clearTimeout(openTimerRef.current);
    startRename(task.id);
  }

  function saveWithUndo(
    next: TaskEdit,
    previous: TaskEdit,
    message: string,
  ): void {
    updateTask(task.id, next, { quiet: true }).then(
      () =>
        toast.success(message, {
          undo: () => {
            updateTask(task.id, previous, { quiet: true }).catch(ignoreError);
          },
        }),
      ignoreError,
    );
  }

  return {
    selected: selectedTaskIds.has(task.id),
    open: selectedTaskId === task.id,
    atCursor: cursorTaskId === task.id,
    renaming: renamingTaskId === task.id,
    stopRename,
    renameDraftRef,
    toggleSelected: () =>
      clickTask(task.id, { shift: false, toggle: true }, []),
    rename: (summary: string) =>
      saveWithUndo(
        { summary },
        { summary: task.summary },
        `Renamed ${task.taskKey}`,
      ),
    setPriority: (priority: Task["priority"]) => {
      if (priority === task.priority) return;
      saveWithUndo(
        { priority },
        { priority: task.priority },
        `${task.taskKey} priority: ${PRIORITY_LABEL[priority]}`,
      );
    },
    setEstimation: (estimation: number) => {
      if (estimation === task.estimation) return;
      saveWithUndo(
        { estimation },
        { estimation: task.estimation },
        `${task.taskKey} estimate: ${formatEstimation(estimation)}`,
      );
    },
    // The popover stays open for a day and a time, so each change saves quietly.
    setSchedule: (times: SlotTimes | null) => {
      updateTask(
        task.id,
        { scheduleSlots: withFirstSlot(task.scheduleSlots, times) },
        { quiet: true },
      ).catch(ignoreError);
    },
    setDueDate: (dueDate: string | null) =>
      saveWithUndo(
        { dueDate },
        { dueDate: task.dueDate },
        dueDate
          ? `${task.taskKey} due ${formatTaskDay(dueDate)}`
          : `${task.taskKey} due date cleared`,
      ),
    pointerProps: {
      onMouseDown: (event: MouseEvent<HTMLElement>) => {
        if (event.shiftKey) event.preventDefault();
      },
      onClick: click,
      onDoubleClick: doubleClick,
    },
  };
}

function isNestedControl(event: MouseEvent<HTMLElement>): boolean {
  return (
    event.target instanceof Element &&
    event.target.closest("button, input, a") !== null
  );
}

/** `updateTask` already reports the failure in a toast. */
function ignoreError() {}

type TaskEdit = Pick<
  UpdateTaskBody,
  "summary" | "priority" | "estimation" | "dueDate"
>;
