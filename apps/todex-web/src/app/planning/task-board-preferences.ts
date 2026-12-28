"use client";

import { useCallback, useEffect, useState } from "react";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import {
  DEFAULT_TASK_FILTERS,
  isTaskFilters,
  type TaskFilters,
} from "./task-filters";
import {
  DEFAULT_LIST_SORT,
  isClosedStatus,
  type ListSortState,
} from "./task-helpers";

export const BOARD_VIEW_MODE_STORAGE_KEY = "todex:board-view-mode:v1";
export const BOARD_LIST_SORT_STORAGE_KEY = "todex:board-list-sort:v1";
export const BOARD_FILTERS_STORAGE_KEY = "todex:board-filters:v1";
export const BOARD_LIST_GROUP_STORAGE_KEY = "todex:board-list-group:v1";
export const BOARD_COLLAPSED_COLUMNS_STORAGE_KEY =
  "todex:board-collapsed-columns:v1";
export const BOARD_HIDDEN_EPICS_STORAGE_KEY = "todex:board-hidden-epics:v1";
export const DEFAULT_BOARD_VIEW_MODE: BoardViewMode = "kanban";
export const DEFAULT_TASK_GROUP_BY: TaskGroupBy = "status";
export const DEFAULT_COLLAPSED_COLUMNS: Task["status"][] = [
  TaskStatus.DONE,
  TaskStatus.CANCELLED,
];

export function readJsonObject(storageKey: string): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function writeJsonObject(
  storageKey: string,
  value: Record<string, unknown>,
): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    /* private mode / quota */
  }
}

export function isBoardViewMode(value: unknown): value is BoardViewMode {
  return value === "kanban" || value === "list";
}

export function isTaskGroupBy(value: unknown): value is TaskGroupBy {
  return value === "status" || value === "openClosed";
}

export function isListSortState(value: unknown): value is ListSortState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as {
    enabled?: unknown;
    field?: unknown;
    direction?: unknown;
  };
  return (
    typeof candidate.enabled === "boolean" &&
    (candidate.field === "title" ||
      candidate.field === "schedule" ||
      candidate.field === "priority" ||
      candidate.field === "due" ||
      candidate.field === "estimate") &&
    (candidate.direction === "asc" || candidate.direction === "desc")
  );
}

export function readBoardViewMode(contextKey: string): BoardViewMode {
  const stored = readJsonObject(BOARD_VIEW_MODE_STORAGE_KEY)[contextKey];
  return isBoardViewMode(stored) ? stored : DEFAULT_BOARD_VIEW_MODE;
}

export function readTaskGroupBy(contextKey: string): TaskGroupBy {
  const stored = readJsonObject(BOARD_LIST_GROUP_STORAGE_KEY)[contextKey];
  return isTaskGroupBy(stored) ? stored : DEFAULT_TASK_GROUP_BY;
}

/** Only Done and Cancelled collapse. */
export function readCollapsedColumns(contextKey: string): Task["status"][] {
  const stored = readJsonObject(BOARD_COLLAPSED_COLUMNS_STORAGE_KEY)[
    contextKey
  ];
  if (!Array.isArray(stored)) return DEFAULT_COLLAPSED_COLUMNS;
  return stored.filter(isClosedStatus);
}

export function readTaskFilters(contextKey: string): TaskFilters {
  const stored = readJsonObject(BOARD_FILTERS_STORAGE_KEY)[contextKey];
  return isTaskFilters(stored) ? stored : DEFAULT_TASK_FILTERS;
}

export function readBoardListSort(contextKey: string): ListSortState {
  const stored = readJsonObject(BOARD_LIST_SORT_STORAGE_KEY)[contextKey];
  return isListSortState(stored) ? stored : DEFAULT_LIST_SORT;
}

export function useSpacePreferences(contextKey: string | null) {
  const [viewMode, setViewModeState] = useState<BoardViewMode>(
    DEFAULT_BOARD_VIEW_MODE,
  );
  const [groupBy, setGroupByState] = useState<TaskGroupBy>(
    DEFAULT_TASK_GROUP_BY,
  );
  const [listSort, setListSortState] =
    useState<ListSortState>(DEFAULT_LIST_SORT);
  const [filters, setFiltersState] =
    useState<TaskFilters>(DEFAULT_TASK_FILTERS);
  const [showEpics, setShowEpicsState] = useState(true);
  const [collapsedColumns, setCollapsedColumns] = useState<Task["status"][]>(
    DEFAULT_COLLAPSED_COLUMNS,
  );

  useEffect(() => {
    if (!contextKey) return;
    setViewModeState(readBoardViewMode(contextKey));
    setGroupByState(readTaskGroupBy(contextKey));
    setListSortState(readBoardListSort(contextKey));
    setFiltersState(readTaskFilters(contextKey));
    setShowEpicsState(
      readJsonObject(BOARD_HIDDEN_EPICS_STORAGE_KEY)[contextKey] !== true,
    );
    setCollapsedColumns(readCollapsedColumns(contextKey));
  }, [contextKey]);

  const setViewMode = useCallback(
    (next: BoardViewMode) => {
      setViewModeState(next);
      writeContextValue(BOARD_VIEW_MODE_STORAGE_KEY, contextKey, next);
    },
    [contextKey],
  );

  const setGroupBy = useCallback(
    (next: TaskGroupBy) => {
      setGroupByState(next);
      writeContextValue(BOARD_LIST_GROUP_STORAGE_KEY, contextKey, next);
    },
    [contextKey],
  );

  const setListSort = useCallback(
    (next: ListSortState) => {
      setListSortState(next);
      writeContextValue(BOARD_LIST_SORT_STORAGE_KEY, contextKey, next);
    },
    [contextKey],
  );

  const setFilters = useCallback(
    (next: TaskFilters) => {
      setFiltersState(next);
      writeContextValue(BOARD_FILTERS_STORAGE_KEY, contextKey, next);
    },
    [contextKey],
  );

  const setShowEpics = useCallback(
    (next: boolean) => {
      setShowEpicsState(next);
      writeContextValue(BOARD_HIDDEN_EPICS_STORAGE_KEY, contextKey, !next);
    },
    [contextKey],
  );

  const toggleColumnCollapsed = useCallback(
    (status: Task["status"]) => {
      const next = collapsedColumns.includes(status)
        ? collapsedColumns.filter((item) => item !== status)
        : [...collapsedColumns, status];
      setCollapsedColumns(next);
      writeContextValue(BOARD_COLLAPSED_COLUMNS_STORAGE_KEY, contextKey, next);
    },
    [collapsedColumns, contextKey],
  );

  return {
    viewMode,
    groupBy,
    listSort,
    filters,
    showEpics,
    collapsedColumns,
    setViewMode,
    setGroupBy,
    setListSort,
    setFilters,
    setShowEpics,
    toggleColumnCollapsed,
  };
}

function writeContextValue(
  storageKey: string,
  contextKey: string | null,
  value: unknown,
): void {
  if (!contextKey) return;
  writeJsonObject(storageKey, {
    ...readJsonObject(storageKey),
    [contextKey]: value,
  });
}

export type BoardViewMode = "kanban" | "list";
export type TaskGroupBy = "status" | "openClosed";
