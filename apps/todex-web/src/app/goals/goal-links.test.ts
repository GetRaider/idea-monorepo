import { describe, expect, it } from "vitest";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { Epic, Task } from "@repo/api/todex";

import { groupByEpic, tasksToLink } from "./goal-links";

describe("goal links", () => {
  it("groups linked tasks by epic", () => {
    const groups = groupByEpic(
      [
        task("copy", { epicId: "site" }),
        task("tap"),
        task("design", { epicId: "site" }),
        task("orphan", { epicId: "deleted" }),
      ],
      new Map([["site", epic("site")]]),
    );
    expect(
      groups.epics.map((group) => [
        group.epic.id,
        group.tasks.map((item) => item.id),
      ]),
    ).toEqual([["site", ["copy", "design"]]]);
    expect(groups.loose.map((item) => item.id)).toEqual(["tap", "orphan"]);
  });

  it("links every task of an epic once, without cancelled ones and subtasks", () => {
    const tasks = [
      task("linked", { epicId: "site" }),
      task("open", { epicId: "site" }),
      task("done", { epicId: "site", status: TaskStatus.DONE }),
      task("cancelled", { epicId: "site", status: TaskStatus.CANCELLED }),
      task("subtask", { epicId: "site", parentTaskId: "open" }),
      task("other", { epicId: "app" }),
    ];
    expect(tasksToLink("site", tasks, ["linked"])).toEqual(["open", "done"]);
  });
});

function epic(id: string): Epic {
  return {
    id,
    spaceId: "work",
    sectionId: "section",
    name: id,
    description: "",
    status: TaskStatus.TODO,
    priority: TaskPriority.MEDIUM,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    progress: { totalTasks: 0, completedTasks: 0, progressPercent: 0 },
  };
}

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
