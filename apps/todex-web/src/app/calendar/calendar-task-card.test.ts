import { describe, expect, it } from "vitest";

import { taskPatch, type TaskDraft } from "./calendar-task-helpers";

const saved: TaskDraft = {
  title: "Write spec",
  start: "2030-01-03T09:00:00.000Z",
  end: "2030-01-03T10:00:00.000Z",
  status: "todo",
  priority: "medium",
  spaceId: "space-a",
  estimation: 60,
};

describe("taskPatch", () => {
  it("is empty when nothing changed", () => {
    expect(taskPatch({ ...saved }, saved)).toEqual({});
  });

  it("sends only the changed fields, with both slot ends for a time change", () => {
    expect(
      taskPatch(
        { ...saved, title: " Write the spec ", end: "2030-01-03T10:30:00.000Z", priority: "high" },
        saved,
      ),
    ).toEqual({
      summary: "Write the spec",
      startAt: saved.start,
      endAt: "2030-01-03T10:30:00.000Z",
      priority: "high",
    });
  });

  it("sends a new space and estimate", () => {
    expect(
      taskPatch({ ...saved, spaceId: "space-b", estimation: 90 }, saved),
    ).toEqual({ spaceId: "space-b", estimation: 90 });
  });

  it("never sends a cleared estimate", () => {
    expect(taskPatch({ ...saved, estimation: null }, saved)).toEqual({});
  });
});
