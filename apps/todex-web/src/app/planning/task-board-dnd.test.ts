import { TaskStatus } from "@repo/api/todex";
import { describe, expect, it } from "vitest";

import {
  boardCollisionDetection,
  boardDropId,
  resolveTaskDrops,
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

describe("boardCollisionDetection", () => {
  const zones = [
    zone("column", TaskStatus.DONE, null, {
      left: 600,
      width: 46,
      height: 700,
    }),
    zone("card", TaskStatus.TODO, 0, { left: 0, width: 280, height: 80 }),
    zone("gap", TaskStatus.TODO, 1, {
      left: 0,
      top: 80,
      width: 280,
      height: 8,
    }),
  ];

  it("takes the collapsed column under the pointer, not under the card", () => {
    expect(hit({ x: 620, y: 400 })).toBe(zones[0]?.id);
  });

  it("takes the nearest zone from the gap beside a column", () => {
    expect(hit({ x: 580, y: 400 })).toBe(zones[0]?.id);
    expect(hit({ x: 420, y: 400 })).toBeUndefined();
  });

  it("places after a card from its lower half", () => {
    expect(hit({ x: 100, y: 20 })).toBe(zones[1]?.id);
    expect(hit({ x: 100, y: 60 })).toBe(zones[2]?.id);
  });

  function hit(pointer: { x: number; y: number }) {
    const box = { left: 300, top: 300, width: 280, height: 80 };
    return boardCollisionDetection({
      active: { id: "task" },
      collisionRect: rect(box),
      droppableRects: new Map(zones.map((item) => [item.id, item.rect])),
      droppableContainers: zones,
      pointerCoordinates: pointer,
    } as unknown as Parameters<typeof boardCollisionDetection>[0])[0]?.id;
  }
});

describe("resolveTaskDrops", () => {
  const columns = {
    [TaskStatus.TODO]: [node("todo-1"), node("todo-2")],
    [TaskStatus.IN_PROGRESS]: [node("doing-1")],
    [TaskStatus.DONE]: [],
    [TaskStatus.CANCELLED]: [],
  };
  const task = { ...node("todo-2"), status: TaskStatus.TODO };

  it("drops on a sorted board change only the status", () => {
    const resolve = (target: Partial<BoardDropData>) =>
      resolveTaskDrops({
        tasks: [task],
        drop: drop(target),
        columns,
        reorderEnabled: false,
      });
    expect(resolve({ status: TaskStatus.IN_PROGRESS, index: 0 })).toEqual([
      { taskId: "todo-2", status: TaskStatus.IN_PROGRESS },
    ]);
    expect(resolve({ status: TaskStatus.TODO, index: 0 })).toEqual([]);
  });

  it("saves the position when the board is not sorted", () => {
    const resolve = (target: Partial<BoardDropData>) =>
      resolveTaskDrops({
        tasks: [task],
        drop: drop(target),
        columns,
        reorderEnabled: true,
      });
    expect(resolve({ status: TaskStatus.TODO, index: 0 })).toEqual([
      { taskId: "todo-2", status: TaskStatus.TODO, index: 0 },
    ]);
    expect(resolve({ status: TaskStatus.TODO, index: 1 })).toEqual([]);
    expect(resolve({ status: TaskStatus.IN_PROGRESS, index: 1 })).toEqual([
      { taskId: "todo-2", status: TaskStatus.IN_PROGRESS, index: 1 },
    ]);
  });

  it("puts several tasks next to each other, in their order", () => {
    const resolve = (target: Partial<BoardDropData>, taskIds: string[]) =>
      resolveTaskDrops({
        tasks: taskIds.map((id) => ({
          ...node(id),
          status: id.startsWith("todo")
            ? TaskStatus.TODO
            : TaskStatus.IN_PROGRESS,
        })),
        drop: drop(target),
        columns,
        reorderEnabled: true,
      });
    expect(
      resolve({ status: TaskStatus.IN_PROGRESS, index: 0 }, [
        "todo-1",
        "todo-2",
      ]),
    ).toEqual([
      { taskId: "todo-1", status: TaskStatus.IN_PROGRESS, index: 0 },
      { taskId: "todo-2", status: TaskStatus.IN_PROGRESS, index: 1 },
    ]);
    expect(
      resolve({ status: TaskStatus.TODO, index: 1 }, ["todo-1", "doing-1"]),
    ).toEqual([{ taskId: "doing-1", status: TaskStatus.TODO, index: 1 }]);
  });

  it("keeps the status inside a combined section", () => {
    const resolve = (status: typeof task.status | "cancelled") =>
      resolveTaskDrops({
        tasks: [{ ...task, status }],
        drop: drop({ status: TaskStatus.DONE, combined: "closed" }),
        columns,
        reorderEnabled: false,
      });
    expect(resolve(TaskStatus.CANCELLED)).toEqual([]);
    expect(resolve(TaskStatus.TODO)).toEqual([
      { taskId: "todo-2", status: TaskStatus.DONE },
    ]);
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

function zone(
  kind: BoardDropData["kind"],
  status: TaskStatus,
  index: number | null,
  box: Partial<Box>,
) {
  const data = {
    type: "reorder" as const,
    kind,
    status,
    index,
    spaceId: "work",
  };
  return {
    id: boardDropId(data),
    data: { current: data },
    rect: rect({ left: 0, top: 0, width: 0, height: 0, ...box }),
  };
}

function rect(box: Box) {
  return { ...box, right: box.left + box.width, bottom: box.top + box.height };
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}
