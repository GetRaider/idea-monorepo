import { describe, expect, it } from "vitest";
import { DocType, type DocSummary } from "@repo/api/todex";

import { isTreeDoc } from "./tree-doc";

function summary(overrides: Partial<DocSummary>): DocSummary {
  return {
    id: "doc-1",
    workspaceId: "ws-1",
    spaceId: "space-1",
    folderId: null,
    databaseId: null,
    properties: {},
    docKey: "D-1",
    title: "Notes",
    type: DocType.COMMON,
    goalStatus: null,
    goalPriority: null,
    goalDeadline: null,
    goalYear: null,
    goalQuarter: null,
    goalTasks: null,
    progressPercent: null,
    hostsDatabase: false,
    usedInTasks: 0,
    research: null,
    createdAt: "2026-12-08T00:00:00.000Z",
    updatedAt: "2026-12-08T00:00:00.000Z",
    ...overrides,
  };
}

describe("isTreeDoc", () => {
  it("keeps Knowledge docs and hides database docs and goals", () => {
    expect(isTreeDoc(summary({}))).toBe(true);
    expect(isTreeDoc(summary({ databaseId: "db-1" }))).toBe(false);
    expect(isTreeDoc(summary({ type: DocType.GOAL }))).toBe(false);
  });
});
