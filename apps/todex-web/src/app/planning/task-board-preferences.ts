"use client";

import { useCallback, useEffect, useState } from "react";

import { DEFAULT_LIST_SORT, type ListSortState } from "./task-helpers";

export const BOARD_VIEW_MODE_STORAGE_KEY = "todex:board-view-mode:v1";
export const BOARD_LIST_SUBMODE_STORAGE_KEY = "todex:board-list-submode:v1";
export const BOARD_LIST_SORT_STORAGE_KEY = "todex:board-list-sort:v1";
export const SCHEDULE_COLLAPSED_BOARDS_STORAGE_KEY =
  "todex:schedule-collapsed-boards:v1";
export const SCHEDULE_HIDDEN_COUNTERS_STORAGE_KEY =
  "todex:schedule-hidden-counters:v1";
export const SCHEDULE_COUNTERS_COLLAPSED_STORAGE_KEY =
  "todex:schedule-counters-collapsed:v1";

export const DEFAULT_BOARD_VIEW_MODE: BoardViewMode = "kanban";
export const DEFAULT_BOARD_LIST_SUBMODE: BoardListSubmode = "grouped";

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

export function isBoardListSubmode(value: unknown): value is BoardListSubmode {
  return value === "grouped" || value === "single";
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
      candidate.field === "priority") &&
    (candidate.direction === "asc" || candidate.direction === "desc")
  );
}

export function readBoardViewMode(contextKey: string): BoardViewMode {
  const stored = readJsonObject(BOARD_VIEW_MODE_STORAGE_KEY)[contextKey];
  return isBoardViewMode(stored) ? stored : DEFAULT_BOARD_VIEW_MODE;
}

export function readBoardListSubmode(contextKey: string): BoardListSubmode {
  const stored = readJsonObject(BOARD_LIST_SUBMODE_STORAGE_KEY)[contextKey];
  return isBoardListSubmode(stored) ? stored : DEFAULT_BOARD_LIST_SUBMODE;
}

export function readCollapsedBoardIds(contextKey: string): string[] {
  const stored = readJsonObject(SCHEDULE_COLLAPSED_BOARDS_STORAGE_KEY)[
    contextKey
  ];
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (spaceId): spaceId is string => typeof spaceId === "string",
  );
}

export function writeCollapsedBoardIds(
  contextKey: string,
  spaceIds: Iterable<string>,
): void {
  const map = readJsonObject(SCHEDULE_COLLAPSED_BOARDS_STORAGE_KEY);
  map[contextKey] = [...spaceIds];
  writeJsonObject(SCHEDULE_COLLAPSED_BOARDS_STORAGE_KEY, map);
}

export function readHiddenScheduleCounterIds(): string[] {
  const stored = readJsonObject(SCHEDULE_HIDDEN_COUNTERS_STORAGE_KEY).ids;
  if (!Array.isArray(stored)) return [];
  return stored.filter(
    (counterId): counterId is string => typeof counterId === "string",
  );
}

export function writeHiddenScheduleCounterIds(
  counterIds: Iterable<string>,
): void {
  writeJsonObject(SCHEDULE_HIDDEN_COUNTERS_STORAGE_KEY, {
    ids: [...counterIds],
  });
}

export function readScheduleCountersCollapsed(contextKey: string): boolean {
  return (
    readJsonObject(SCHEDULE_COUNTERS_COLLAPSED_STORAGE_KEY)[contextKey] === true
  );
}

export function writeScheduleCountersCollapsed(
  contextKey: string,
  collapsed: boolean,
): void {
  const map = readJsonObject(SCHEDULE_COUNTERS_COLLAPSED_STORAGE_KEY);
  map[contextKey] = collapsed;
  writeJsonObject(SCHEDULE_COUNTERS_COLLAPSED_STORAGE_KEY, map);
}

/** Hidden Counters are one list for Today and Tomorrow. Collapse is per view. */
export function useScheduleCounterPreferences(contextKey: string | null) {
  const [hiddenCounterIds, setHiddenCounterIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [countersCollapsed, setCountersCollapsed] = useState(false);

  useEffect(() => {
    setHiddenCounterIds(new Set(readHiddenScheduleCounterIds()));
    if (!contextKey) return;
    setCountersCollapsed(readScheduleCountersCollapsed(contextKey));
  }, [contextKey]);

  const toggleCounterVisible = useCallback((counterId: string) => {
    setHiddenCounterIds((current) => {
      const next = new Set(current);
      if (next.has(counterId)) next.delete(counterId);
      else next.add(counterId);
      writeHiddenScheduleCounterIds(next);
      return next;
    });
  }, []);

  const toggleCountersCollapsed = useCallback(() => {
    setCountersCollapsed((current) => {
      const next = !current;
      if (contextKey) writeScheduleCountersCollapsed(contextKey, next);
      return next;
    });
  }, [contextKey]);

  return {
    hiddenCounterIds,
    countersCollapsed,
    toggleCounterVisible,
    toggleCountersCollapsed,
  };
}

export function useCollapsedScheduleBoards(contextKey: string | null) {
  const [collapsedBoardIds, setCollapsedBoardIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    if (!contextKey) return;
    setCollapsedBoardIds(new Set(readCollapsedBoardIds(contextKey)));
  }, [contextKey]);

  const toggleBoardCollapsed = useCallback(
    (spaceId: string) => {
      setCollapsedBoardIds((current) => {
        const next = new Set(current);
        if (next.has(spaceId)) next.delete(spaceId);
        else next.add(spaceId);
        if (contextKey) writeCollapsedBoardIds(contextKey, next);
        return next;
      });
    },
    [contextKey],
  );

  return { collapsedBoardIds, toggleBoardCollapsed };
}

export function readBoardListSort(contextKey: string): ListSortState {
  const stored = readJsonObject(BOARD_LIST_SORT_STORAGE_KEY)[contextKey];
  return isListSortState(stored) ? stored : DEFAULT_LIST_SORT;
}

export function useSpacePreferences(contextKey: string | null) {
  const [viewMode, setViewModeState] = useState<BoardViewMode>(
    DEFAULT_BOARD_VIEW_MODE,
  );
  const [listSubmode, setListSubmodeState] = useState<BoardListSubmode>(
    DEFAULT_BOARD_LIST_SUBMODE,
  );
  const [listSort, setListSortState] =
    useState<ListSortState>(DEFAULT_LIST_SORT);

  useEffect(() => {
    if (!contextKey) return;
    setViewModeState(readBoardViewMode(contextKey));
    setListSubmodeState(readBoardListSubmode(contextKey));
    setListSortState(readBoardListSort(contextKey));
  }, [contextKey]);

  const setViewMode = useCallback(
    (next: BoardViewMode) => {
      setViewModeState(next);
      if (!contextKey) return;
      const map = readJsonObject(BOARD_VIEW_MODE_STORAGE_KEY);
      map[contextKey] = next;
      writeJsonObject(BOARD_VIEW_MODE_STORAGE_KEY, map);
    },
    [contextKey],
  );

  const setListSubmode = useCallback(
    (next: BoardListSubmode) => {
      setListSubmodeState(next);
      if (!contextKey) return;
      const map = readJsonObject(BOARD_LIST_SUBMODE_STORAGE_KEY);
      map[contextKey] = next;
      writeJsonObject(BOARD_LIST_SUBMODE_STORAGE_KEY, map);
    },
    [contextKey],
  );

  const setListSort = useCallback(
    (next: ListSortState) => {
      setListSortState(next);
      if (!contextKey) return;
      const map = readJsonObject(BOARD_LIST_SORT_STORAGE_KEY);
      map[contextKey] = next;
      writeJsonObject(BOARD_LIST_SORT_STORAGE_KEY, map);
    },
    [contextKey],
  );

  return {
    viewMode,
    listSubmode,
    listSort,
    setViewMode,
    setListSubmode,
    setListSort,
  };
}

export type BoardViewMode = "kanban" | "list";
export type BoardListSubmode = "grouped" | "single";
