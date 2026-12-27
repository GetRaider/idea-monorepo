import { describe, expect, it } from "vitest";
import { DocType, GoalStatus, TaskPriority } from "@repo/api/todex";

import { mapDocSummary } from "./mappers";

describe("mapDocSummary", () => {
  it("leaves goal fields empty on a common doc", () => {
    expect(mapDocSummary(row(DocType.COMMON))).toMatchObject({
      goalStatus: null,
      goalPriority: null,
      goalDeadline: null,
      progressPercent: null,
    });
  });

  it("reads the state of a goal from their columns, not the body", () => {
    expect(
      mapDocSummary(
        row(
          DocType.GOAL,
          {
            why: { type: "doc", content: [] },
            successCriteria: [],
            preconditions: [],
          },
          {
            goalStatus: GoalStatus.DONE,
            goalPriority: TaskPriority.HIGH,
            goalDeadline: "2026-04-01",
          },
        ),
        { totalTasks: 4, completedTasks: 2, progressPercent: 50 },
      ),
    ).toMatchObject({
      goalStatus: GoalStatus.DONE,
      goalPriority: TaskPriority.HIGH,
      goalDeadline: "2026-04-01",
      goalTasks: { total: 4, done: 2 },
      progressPercent: 50,
    });
  });
});

function row(
  type: typeof DocType.COMMON | typeof DocType.GOAL,
  body: unknown = {},
  goal: {
    goalStatus?: GoalStatus | null;
    goalPriority?: TaskPriority | null;
    goalDeadline?: string | null;
  } = {},
) {
  return {
    id: "doc-1",
    workspaceId: "workspace-1",
    spaceId: "space-1",
    folderId: null,
    databaseId: null,
    properties: {},
    type,
    docKey: "D-1",
    title: "Notes",
    researchName: null,
    researchUrl: null,
    body,
    goalStatus: goal.goalStatus ?? null,
    goalPriority: goal.goalPriority ?? null,
    goalDeadline: goal.goalDeadline ?? null,
    goalYear: null,
    goalQuarter: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-02T00:00:00.000Z"),
  };
}
