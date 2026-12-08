import { describe, expect, it } from "vitest";
import { DocType, type DocFolder, type DocSummary } from "@repo/api/todex";

import { buildTreeRows, folderPath, inboxRows } from "./knowledge-tree";

function folder(id: string, name: string, parentId: string | null = null) {
  return {
    id,
    workspaceId: "ws-1",
    spaceId: "space-1",
    parentId,
    name,
    createdAt: "2026-12-08T00:00:00.000Z",
    updatedAt: "2026-12-08T00:00:00.000Z",
  } satisfies DocFolder;
}

function doc(id: string, title: string, overrides: Partial<DocSummary> = {}) {
  return {
    id,
    workspaceId: "ws-1",
    spaceId: "space-1",
    folderId: null,
    databaseId: null,
    properties: {},
    docKey: id.toUpperCase(),
    title,
    type: DocType.COMMON,
    goalStatus: null,
    goalDeadline: null,
    progressPercent: null,
    createdAt: "2026-12-08T00:00:00.000Z",
    updatedAt: "2026-12-08T00:00:00.000Z",
    ...overrides,
  } satisfies DocSummary;
}

const folders = [
  folder("f-b", "beta"),
  folder("f-a", "Alpha"),
  folder("f-a1", "Nested", "f-a"),
  folder("f-a2", "Deeper", "f-a1"),
];
const docs = [
  doc("d-z", "Zebra"),
  doc("d-m", "mango"),
  doc("d-in", "Inside", { folderId: "f-a" }),
  doc("d-db", "Row", { databaseId: "db-1" }),
  doc("d-other", "Elsewhere", { spaceId: "space-2" }),
];

describe("buildTreeRows", () => {
  it("lists folders first, then docs, each A to Z, hiding database docs", () => {
    const rows = buildTreeRows({
      folders,
      docs,
      spaceId: "space-1",
      parentId: null,
      expanded: new Set(),
    });
    expect(rows.map((row) => row.name)).toEqual([
      "Alpha",
      "beta",
      "mango",
      "Zebra",
    ]);
    expect(rows[0]).toMatchObject({ hasChildren: true, expanded: false });
    expect(rows[1]).toMatchObject({ hasChildren: false });
  });

  it("shows children of expanded folders one level deeper", () => {
    const rows = buildTreeRows({
      folders,
      docs,
      spaceId: "space-1",
      parentId: null,
      expanded: new Set(["f-a", "f-a1"]),
    });
    expect(rows.slice(0, 4).map((row) => [row.name, row.depth])).toEqual([
      ["Alpha", 0],
      ["Nested", 1],
      ["Deeper", 2],
      ["Inside", 1],
    ]);
  });

  it("starts from a folder", () => {
    const rows = buildTreeRows({
      folders,
      docs,
      spaceId: "space-1",
      parentId: "f-a",
      expanded: new Set(),
    });
    expect(rows.map((row) => row.name)).toEqual(["Nested", "Inside"]);
  });
});

describe("inboxRows", () => {
  it("keeps the 10 most recently updated docs", () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      doc(`d-${index}`, `Doc ${index}`, {
        spaceId: "inbox",
        updatedAt: `2026-12-${String(index + 1).padStart(2, "0")}T00:00:00.000Z`,
      }),
    );
    const rows = inboxRows(many, "inbox");
    expect(rows).toHaveLength(10);
    expect(rows[0]?.name).toBe("Doc 11");
    expect(rows.every((row) => row.kind === "doc")).toBe(true);
  });
});

describe("folderPath", () => {
  it("returns ancestors root first", () => {
    expect(folderPath(folders, "f-a2").map((item) => item.name)).toEqual([
      "Alpha",
      "Nested",
      "Deeper",
    ]);
  });
});
