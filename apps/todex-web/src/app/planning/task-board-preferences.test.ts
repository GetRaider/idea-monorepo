import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BOARD_COLLAPSED_COLUMNS_STORAGE_KEY,
  BOARD_FILTERS_STORAGE_KEY,
  BOARD_LIST_GROUP_STORAGE_KEY,
  BOARD_LIST_SORT_STORAGE_KEY,
  BOARD_VIEW_MODE_STORAGE_KEY,
  isBoardViewMode,
  isListSortState,
  isTaskGroupBy,
  readBoardListSort,
  readBoardViewMode,
  readCollapsedColumns,
  readTaskFilters,
  readTaskGroupBy,
  writeJsonObject,
} from "./task-board-preferences";
import { DEFAULT_TASK_FILTERS } from "./task-filters";

describe("task board preferences", () => {
  const memory = new Map<string, string>();

  beforeEach(() => {
    memory.clear();
    const localStorageStub = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
      clear: () => {
        memory.clear();
      },
    };
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: localStorageStub,
    });
  });

  afterEach(() => {
    memory.clear();
  });

  it("defaults view mode to kanban", () => {
    expect(readBoardViewMode("board-1")).toBe("kanban");
  });

  it("reads a stored view mode per context key", () => {
    writeJsonObject(BOARD_VIEW_MODE_STORAGE_KEY, {
      "board-1": "list",
      "space-1": "kanban",
    });
    expect(readBoardViewMode("board-1")).toBe("list");
    expect(readBoardViewMode("space-1")).toBe("kanban");
  });

  it("reads list grouping and sort per context key", () => {
    writeJsonObject(BOARD_LIST_GROUP_STORAGE_KEY, { "board-1": "openClosed" });
    writeJsonObject(BOARD_LIST_SORT_STORAGE_KEY, {
      "board-1": { enabled: true, field: "due", direction: "desc" },
    });
    expect(readTaskGroupBy("board-1")).toBe("openClosed");
    expect(readTaskGroupBy("board-2")).toBe("status");
    expect(readBoardListSort("board-1")).toEqual({
      enabled: true,
      field: "due",
      direction: "desc",
    });
  });

  it("collapses closed columns by default", () => {
    expect(readCollapsedColumns("board-1")).toEqual(["done", "cancelled"]);
    writeJsonObject(BOARD_COLLAPSED_COLUMNS_STORAGE_KEY, {
      "board-1": [],
      "board-2": ["done", "todo", 1],
    });
    expect(readCollapsedColumns("board-1")).toEqual([]);
    expect(readCollapsedColumns("board-2")).toEqual(["done"]);
  });

  it("ignores invalid stored filters", () => {
    const valid = {
      priorities: ["high"],
      hasDueDate: true,
      schedule: { kind: "date", date: "2026-09-10" },
    };
    writeJsonObject(BOARD_FILTERS_STORAGE_KEY, {
      valid,
      priority: { ...valid, priorities: ["urgent"] },
      schedule: { ...valid, schedule: { kind: "someday" } },
      date: { ...valid, schedule: { kind: "date", date: "soon" } },
      shape: "high",
    });
    expect(readTaskFilters("valid")).toEqual(valid);
    for (const contextKey of [
      "priority",
      "schedule",
      "date",
      "shape",
      "missing",
    ]) {
      expect(readTaskFilters(contextKey)).toEqual(DEFAULT_TASK_FILTERS);
    }
  });

  it("rejects invalid stored values", () => {
    expect(isBoardViewMode("calendar")).toBe(false);
    expect(isTaskGroupBy("grouped")).toBe(false);
    expect(isListSortState({ field: "dueDate", direction: "asc" })).toBe(false);
  });
});
