import { describe, expect, it } from "vitest";
import { DocType, type DocFolder, type DocSummary } from "@repo/api/todex";

import type { Space } from "@repo/api/todex";

import {
  buildKnowledgeRows,
  buildTreeRows,
  canDropInto,
  folderPath,
  groupByTopFolder,
  moveDestinations,
  type TreeRow,
} from "./knowledge-tree";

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

const names = (rows: TreeRow[]) =>
  rows.map((row) =>
    row.kind === "doc"
      ? row.doc.title
      : row.kind === "folder"
        ? row.folder.name
        : row.space.name,
  );

describe("buildTreeRows", () => {
  const tree = { folders, docs, spaceId: "space-1", parentId: null };

  it("lists folders first, then docs, each A to Z, hiding database docs", () => {
    const rows = buildTreeRows({ ...tree, closed: new Set(["f-a"]) });
    expect(names(rows)).toEqual(["Alpha", "beta", "mango", "Zebra"]);
    expect(rows[0]).toMatchObject({ docCount: 1, isOpen: false });
    expect(rows[1]).toMatchObject({ docCount: 0, hasChildren: false });
  });

  it("shows children of open folders one level deeper", () => {
    const rows = buildTreeRows({ ...tree, closed: new Set() });
    expect(names(rows.slice(0, 4))).toEqual([
      "Alpha",
      "Nested",
      "Deeper",
      "Inside",
    ]);
    expect(rows.slice(0, 4).map((row) => row.depth)).toEqual([0, 1, 2, 1]);
  });

  it("starts from a folder", () => {
    const rows = buildTreeRows({
      ...tree,
      parentId: "f-a",
      closed: new Set(["f-a1"]),
    });
    expect(names(rows)).toEqual(["Nested", "Inside"]);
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

const spaces = [
  { id: "inbox", name: "Inbox", isInbox: true },
  { id: "space-1", name: "Research", isInbox: false },
] as Space[];

describe("buildKnowledgeRows", () => {
  it("keeps a closed Space in place", () => {
    const rows = buildKnowledgeRows({
      spaces: [
        ...spaces,
        { id: "space-2", name: "Archive", isInbox: false } as Space,
      ],
      folders: [],
      docs,
      closed: new Set(["space-2"]),
    });
    expect(names(rows)).toEqual([
      "Inbox",
      "Archive",
      "Research",
      "mango",
      "Zebra",
    ]);
    expect(rows[1]).toMatchObject({ docCount: 1, isOpen: false });
  });
});

describe("groupByTopFolder", () => {
  it("groups docs by top folder", () => {
    const groups = groupByTopFolder({
      folders,
      docs: [...docs, doc("d-deep", "Deep", { folderId: "f-a2" })],
      spaceId: "space-1",
      parentId: null,
    });
    expect(
      groups.map((group) => [
        group.folder?.name ?? null,
        group.docs.map((item) => [item.doc.title, item.path.join("/")]),
      ]),
    ).toEqual([
      [
        "Alpha",
        [
          ["Inside", ""],
          ["Deep", "Nested/Deeper"],
        ],
      ],
      ["beta", []],
      [
        null,
        [
          ["Zebra", ""],
          ["mango", ""],
        ],
      ],
    ]);
  });
});

describe("moveDestinations", () => {
  it("hides the folder's own subtree and Inbox for folders", () => {
    const labels = moveDestinations({
      spaces,
      folders,
      item: { kind: "folder", id: "f-a1" },
    }).map((destination) => destination.label);
    expect(labels).toEqual(["Research", "Alpha", "beta"]);
  });

  it("offers Inbox root for docs", () => {
    const first = moveDestinations({
      spaces,
      folders,
      item: { kind: "doc", id: "d-z" },
    })[0];
    expect(first).toMatchObject({ spaceId: "inbox", folderId: null });
  });
});

describe("canDropInto", () => {
  it("refuses dropping a folder into its descendant", () => {
    expect(canDropInto(folders, { kind: "folder", id: "f-a" }, "f-a2")).toBe(
      false,
    );
    expect(canDropInto(folders, { kind: "folder", id: "f-a2" }, "f-a")).toBe(
      true,
    );
  });
});
