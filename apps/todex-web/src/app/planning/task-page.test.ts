import { describe, expect, it } from "vitest";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import { linkableSubtasks } from "./task-helpers";

describe("linkableSubtasks", () => {
  it("offers only linkable tasks as subtasks", () => {
    const parent = task("parent");
    const tasks = [
      parent,
      task("free"),
      task("child", { parentTaskId: "parent" }),
      task("with-child"),
      task("nested", { parentTaskId: "with-child" }),
      task("elsewhere", { spaceId: "home" }),
      task("cancelled", { status: TaskStatus.CANCELLED }),
      task("repeating", {
        recurrence: {
          frequency: "daily",
          interval: 1,
          timeZone: "UTC",
          end: { type: "never" },
        },
      }),
    ];
    expect(linkableSubtasks(tasks, parent).map((item) => item.id)).toEqual([
      "free",
    ]);
  });
});

function task(id: string, overrides: Partial<Task> = {}): Task {
  return {
    id,
    spaceId: "work",
    status: TaskStatus.TODO,
    parentTaskId: null,
    recurrence: null,
    ...overrides,
  } as Task;
}
