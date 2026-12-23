"use client";

import { createContext, use, type ReactNode } from "react";
import type { Task } from "@repo/api/todex";

import { useTasks } from "./tasks-provider";
import {
  useSpacePreferences,
  type BoardViewMode,
  type TaskGroupBy,
} from "./task-board-preferences";
import type { TaskFilters } from "./task-filters";
import type { ListSortState } from "./task-helpers";

const BoardPreferencesContext = createContext<BoardPreferences | null>(null);

export function BoardPreferencesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const {
    state: { view },
  } = useTasks();
  const contextKey =
    view.kind === "board"
      ? view.spaceId
      : view.kind === "schedule"
        ? `schedule:${view.schedule}`
        : null;
  const preferences = useSpacePreferences(contextKey);

  return (
    <BoardPreferencesContext.Provider value={preferences}>
      {children}
    </BoardPreferencesContext.Provider>
  );
}

export function useBoardPreferences() {
  const value = use(BoardPreferencesContext);
  if (!value) {
    throw new Error(
      "useBoardPreferences must be used within BoardPreferencesProvider",
    );
  }
  return value;
}

interface BoardPreferences {
  viewMode: BoardViewMode;
  groupBy: TaskGroupBy;
  listSort: ListSortState;
  filters: TaskFilters;
  showEpics: boolean;
  collapsedColumns: Task["status"][];
  setViewMode: (next: BoardViewMode) => void;
  setGroupBy: (next: TaskGroupBy) => void;
  setListSort: (next: ListSortState) => void;
  setFilters: (next: TaskFilters) => void;
  setShowEpics: (next: boolean) => void;
  toggleColumnCollapsed: (status: Task["status"]) => void;
}
