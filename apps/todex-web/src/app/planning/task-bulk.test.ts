import { describe, expect, it } from "vitest";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import {
  bulkChangeMessage,
  bulkPatch,
  planBulkChange,
  queueMessage,
  runForTasks,
  splitQueued,
  undoPatch,
  type BulkChange,
} from "./task-bulk";

const toHome: BulkChange = {
  kind: "space",
  spaceId: "home",
  spaceName: "Home",
};

describe("planBulkChange", () => {
  it("offers no undo when closing repeating tasks", () => {
    const tasks = [task("a"), task("b", { seriesId: "series" })];
    const ids = new Set(["a", "b"]);
    const plan = (change: BulkChange) => planBulkChange(tasks, ids, change);
    expect(plan({ kind: "status", status: TaskStatus.DONE }).canUndo).toBe(
      false,
    );
    expect(plan({ kind: "status", status: TaskStatus.CANCELLED }).canUndo).toBe(
      false,
    );
    expect(
      plan({ kind: "status", status: TaskStatus.IN_PROGRESS }).canUndo,
    ).toBe(true);
    expect(
      plan({ kind: "priority", priority: TaskPriority.HIGH }).canUndo,
    ).toBe(true);
  });

  it("moves a selected subtask with its parent and remembers every subtask", () => {
    const tasks = [
      task("parent"),
      task("child", { parentTaskId: "parent" }),
      task("other", { parentTaskId: "parent" }),
    ];
    const plan = planBulkChange(tasks, new Set(["parent", "child"]), toHome);
    expect(plan.targets.map((item) => item.id)).toEqual(["parent", "child"]);
    expect(plan.requests.map((item) => item.id)).toEqual(["parent"]);
    expect(plan.snapshot.map((item) => item.id)).toEqual([
      "parent",
      "child",
      "other",
    ]);
  });

  it("closes subtasks before their parent and skips unchanged tasks", () => {
    const tasks = [
      task("parent"),
      task("child", { parentTaskId: "parent" }),
      task("done", { status: TaskStatus.DONE }),
    ];
    const plan = planBulkChange(tasks, new Set(["parent", "child", "done"]), {
      kind: "status",
      status: TaskStatus.DONE,
    });
    expect(plan.requests.map((item) => item.id)).toEqual(["child", "parent"]);
  });
});

describe("undoPatch", () => {
  it("restores each task to its own values", () => {
    const before = [
      task("a", {
        status: TaskStatus.IN_PROGRESS,
        sectionId: "s1",
        epicId: "e1",
        progressStageId: "p1",
      }),
      task("b", { sectionId: "s2", parentTaskId: "x" }),
    ];
    const moved = before.map((item) => ({
      ...item,
      spaceId: "home",
      sectionId: "h1",
      epicId: null,
      progressStageId: null,
      parentTaskId: null,
    }));
    expect(
      before.map((item, index) => undoPatch("space", item, moved[index]!)),
    ).toEqual([
      {
        spaceId: "work",
        sectionId: "s1",
        epicId: "e1",
        progressStageId: "p1",
      },
      {
        spaceId: "work",
        sectionId: "s2",
        epicId: null,
        parentTaskId: "x",
      },
    ]);
    expect(
      undoPatch("status", before[0]!, {
        ...before[0]!,
        status: TaskStatus.DONE,
      }),
    ).toEqual({ status: TaskStatus.IN_PROGRESS, progressStageId: "p1" });
    expect(
      undoPatch("priority", before[1]!, {
        ...before[1]!,
        priority: TaskPriority.CRITICAL,
      }),
    ).toEqual({ priority: TaskPriority.MEDIUM });
  });

  it("restores the section of a subtask that came back with its parent", () => {
    const before = task("child", { sectionId: "s2", parentTaskId: "parent" });
    expect(undoPatch("space", before, { ...before, sectionId: "s1" })).toEqual({
      sectionId: "s2",
      epicId: null,
    });
    expect(undoPatch("space", before, before)).toBeNull();
  });
});

describe("bulk results", () => {
  it("reports failed tasks", async () => {
    const tasks = [task("a"), task("b"), task("c", { parentTaskId: "b" })];
    const failed = await runForTasks(tasks.slice(0, 2), (item) =>
      item.id === "b" ? Promise.reject(new Error("no")) : Promise.resolve(),
    );
    expect(bulkChangeMessage(toHome, tasks, failed)).toEqual({
      changed: "1 task moved to Home",
      failure: "Could not move B, C",
      allFailed: false,
    });
    expect(bulkPatch(toHome)).toEqual({ spaceId: "home" });
    expect(bulkChangeMessage(toHome, tasks, []).failure).toBeNull();
  });

  it("skips queued tasks", () => {
    const { toAdd, alreadyQueued } = splitQueued(
      [task("a"), task("b"), task("c")],
      ["b"],
    );
    expect(toAdd.map((item) => item.id)).toEqual(["a", "c"]);
    expect(
      queueMessage({
        added: toAdd.length,
        alreadyQueued: alreadyQueued.length,
      }),
    ).toBe("Added 2 tasks to the execution queue, 1 already there");
    expect(queueMessage({ added: 0, alreadyQueued: 3 })).toBe(
      "Already in the execution queue",
    );
  });
});

function task(id: string, values: Partial<Task> = {}): Task {
  return {
    id,
    taskKey: id.toUpperCase(),
    spaceId: "work",
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    sectionId: "s1",
    epicId: null,
    progressStageId: null,
    parentTaskId: null,
    recurrence: null,
    seriesId: null,
    ...values,
  } as Task;
}
