import { describe, expect, it } from "vitest";
import { TaskStatus, type Task } from "@repo/api/todex";

import { buildSidebarCounts } from "./sidebar-counts";

describe("buildSidebarCounts", () => {
  it("counts today per space excluding done/cancelled and subtasks", () => {
    const counts = buildSidebarCounts({
      todayTasks: [
        task("work"),
        task("work"),
        task("work", { status: TaskStatus.DONE }),
        task("work", { status: TaskStatus.CANCELLED }),
        task("work", { parentTaskId: "parent" }),
        task("home"),
        task("inbox"),
      ],
      inboxTasks: [
        task("inbox"),
        task("inbox"),
        task("inbox", { status: TaskStatus.DONE }),
      ],
      inboxId: "inbox",
      queueLength: 3,
      sessionLive: false,
    });

    expect(counts).toEqual({
      spaces: { work: 2, home: 1, inbox: 2 },
      execution: 3,
    });
  });

  it("zero yields no badge", () => {
    const counts = buildSidebarCounts({
      todayTasks: [task("work", { status: TaskStatus.DONE })],
      inboxTasks: [],
      inboxId: "inbox",
      queueLength: 0,
      sessionLive: false,
    });

    expect(counts).toEqual({ spaces: {}, execution: null });
  });

  it("hides the queue count while a session runs", () => {
    const counts = buildSidebarCounts({
      todayTasks: [],
      inboxTasks: [],
      inboxId: null,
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
