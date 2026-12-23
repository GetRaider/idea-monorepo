"use client";

import { useEffect, useRef, type RefObject } from "react";

import { orderedTaskIds } from "./task-selection";
import { useTasks } from "./tasks-provider";

/**
 * J/K or arrows, with Shift to select, X, E, Enter, Shift+Enter and Esc for
 * the tasks inside `surfaceRef`.
 */
export function useTaskShortcuts(
  surfaceRef: RefObject<HTMLElement | null>,
  onAddSubtask?: (taskId: string) => void,
) {
  const { state, actions } = useTasks();
  const handlerRef = useRef<(event: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    handlerRef.current = (event) => {
      if (event.defaultPrevented || !acceptsShortcut(event)) return;
      if (event.key === "Escape") {
        if (state.selectedTaskId) actions.setSelectedTaskId(null);
        else if (state.selectedTaskIds.size > 0) actions.clearTaskSelection();
        return;
      }
      if (document.querySelector("[data-task-fullscreen]")) return;
      const taskIds = orderedTaskIds(surfaceRef.current);
      const currentTaskId = state.cursorTaskId ?? state.selectedTaskId;
      const cursorIndex = currentTaskId ? taskIds.indexOf(currentTaskId) : -1;
      if (event.key === "Enter" && event.shiftKey) {
        const taskId =
          hoveredTaskId(surfaceRef.current) ?? taskIds[cursorIndex];
        if (!taskId || !onAddSubtask || event.repeat) return;
        event.preventDefault();
        onAddSubtask(taskId);
        return;
      }
      const step = CURSOR_STEP[event.key.toLowerCase()];
      if (step !== undefined) {
        const nextTaskId =
          taskIds[cursorIndex === -1 ? 0 : cursorIndex + step] ?? null;
        // Without a task to move from, the arrows keep scrolling the page.
        if (cursorIndex === -1 && event.key.startsWith("Arrow")) return;
        event.preventDefault();
        if (!nextTaskId) return;
        if (event.shiftKey) {
          actions.extendTaskSelection(currentTaskId, nextTaskId, taskIds);
        } else {
          actions.setCursorTaskId(nextTaskId);
          if (state.selectedTaskId) actions.setSelectedTaskId(nextTaskId);
        }
        surfaceRef.current
          ?.querySelector(`[data-task-id="${CSS.escape(nextTaskId)}"]`)
          ?.scrollIntoView({ block: "nearest" });
        return;
      }
      const taskId = taskIds[cursorIndex];
      if (!taskId || event.repeat) return;
      if (event.key === "Enter") {
        if (isActivatable(event.target)) return;
        event.preventDefault();
        actions.setSelectedTaskId(taskId);
      } else if (event.key.toLowerCase() === "x") {
        event.preventDefault();
        actions.clickTask(taskId, { shift: false, toggle: true }, []);
      } else if (event.key.toLowerCase() === "e") {
        event.preventDefault();
        actions.startRename(taskId);
      }
    };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handlerRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** The task under the pointer. */
function hoveredTaskId(surface: HTMLElement | null): string | null {
  return (
    surface
      ?.querySelector("[data-task-id]:hover")
      ?.getAttribute("data-task-id") ?? null
  );
}

function acceptsShortcut(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.isComposing) return false;
  if (event.target instanceof Element && event.target.closest(EDITABLE)) {
    return false;
  }
  return document.querySelector(OVERLAY) === null;
}

/** Enter already presses a focused button; a draggable task is only a wrapper. */
function isActivatable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.matches("button, a, [role='button']:not(:has([data-task-id]))")
  );
}

const EDITABLE = "input, textarea, select, [contenteditable='true']";
const OVERLAY =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']";
const CURSOR_STEP: Record<string, number | undefined> = {
  j: 1,
  arrowdown: 1,
  k: -1,
  arrowup: -1,
};
