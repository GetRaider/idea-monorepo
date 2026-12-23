import { describe, expect, it } from "vitest";
import { TaskStatus, type Task } from "@repo/api/todex";

import { buildSidebarCounts } from "./sidebar-counts";

describe("buildSidebarCounts", () => {
  it("counts open tasks per Space without done, cancelled and subtasks", () => {
    const counts = buildSidebarCounts({
      tasks: [
        task("work"),
        task("work", { status: TaskStatus.IN_PROGRESS }),
        task("work", { status: TaskStatus.DONE }),
        task("work", { status: TaskStatus.CANCELLED }),
        task("work", { parentTaskId: "parent" }),
        task("home"),
        task("inbox"),
      ],
      queueLength: 3,
      sessionLive: false,
    });

    expect(counts).toEqual({
      spaces: { work: 2, home: 1, inbox: 1 },
      execution: 3,
    });
  });

  it("zero yields no badge", () => {
    const counts = buildSidebarCounts({
      tasks: [task("work", { status: TaskStatus.DONE })],
      queueLength: 0,
      sessionLive: false,
    });

    expect(counts).toEqual({ spaces: {}, execution: null });
  });

  it("hides the queue count while a session runs", () => {
    const counts = buildSidebarCounts({
      tasks: [],
      queueLength: 4,
      sessionLive: true,
    });

    expect(counts.execution).toBeNull();
  });
});

function task(spaceId: string, overrides: Partial<Task> = {}): Task {
  return {
    spaceId,
    status: TaskStatus.TODO,
    parentTaskId: null,
    ...overrides,
  } as Task;
}
