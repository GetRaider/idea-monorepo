import { TaskStatus } from "@repo/api/todex";
import { describe, expect, it } from "vitest";

import {
  boardDropId,
  resolveTaskDrop,
  type BoardDropData,
} from "./task-board-dnd";

describe("boardDropId", () => {
  it("namespaces drop ids by board so stacked boards do not collide", () => {
    const work = boardDropId({
      type: "reorder",
      kind: "gap",
      status: TaskStatus.TODO,
      index: 0,
      spaceId: "work",
    });
    const inbox = boardDropId({
      type: "reorder",
      kind: "gap",
      status: TaskStatus.TODO,
      index: 0,
      spaceId: "inbox",
    });
    expect(work).not.toBe(inbox);
  });
});

describe("resolveTaskDrop", () => {
  const columns = {
    [TaskStatus.TODO]: [node("todo-1"), node("todo-2")],
    [TaskStatus.IN_PROGRESS]: [node("doing-1")],
    [TaskStatus.DONE]: [],
    [TaskStatus.CANCELLED]: [],
  };
  const task = { ...node("todo-2"), status: TaskStatus.TODO };

  it("drops on a sorted board change only the status", () => {
    const resolve = (target: Partial<BoardDropData>) =>
      resolveTaskDrop({
        task,
        drop: drop(target),
        columns,
        reorderEnabled: false,
      });
    expect(resolve({ status: TaskStatus.IN_PROGRESS, index: 0 })).toEqual({
      status: TaskStatus.IN_PROGRESS,
    });
    expect(resolve({ status: TaskStatus.TODO, index: 0 })).toBeNull();
  });

  it("saves the position when the board is not sorted", () => {
    const resolve = (target: Partial<BoardDropData>) =>
      resolveTaskDrop({
        task,
        drop: drop(target),
        columns,
        reorderEnabled: true,
      });
    expect(resolve({ status: TaskStatus.TODO, index: 0 })).toEqual({
      status: TaskStatus.TODO,
      index: 0,
    });
    expect(resolve({ status: TaskStatus.TODO, index: 1 })).toBeNull();
    expect(resolve({ status: TaskStatus.IN_PROGRESS, index: 1 })).toEqual({
      status: TaskStatus.IN_PROGRESS,
      index: 1,
    });
  });

  it("keeps the status inside a combined section", () => {
    const resolve = (status: typeof task.status | "cancelled") =>
      resolveTaskDrop({
        task: { ...task, status },
        drop: drop({ status: TaskStatus.DONE, combined: "closed" }),
        columns,
        reorderEnabled: false,
      });
    expect(resolve(TaskStatus.CANCELLED)).toBeNull();
    expect(resolve(TaskStatus.TODO)).toEqual({ status: TaskStatus.DONE });
  });
});

function node(id: string) {
  return { id, spaceId: "work" };
}

function drop(overrides: Partial<BoardDropData>): BoardDropData {
  return {
    type: "reorder",
    kind: "gap",
    status: TaskStatus.TODO,
    index: null,
    spaceId: "work",
    ...overrides,
  };
}
