import { describe, expect, it } from "vitest";

import type { DocDatabaseProperty } from "./doc-database.ts";
import { applyDocDatabaseView } from "./knowledge-query.ts";

function property(
  id: string,
  type: DocDatabaseProperty["type"],
): DocDatabaseProperty {
  return { id, databaseId: "db", name: id, type, options: [], position: 0 };
}

const properties = [
  property("name", "title"),
  property("status", "select"),
  property("score", "number"),
  property("tags", "multi_select"),
];

const docs = [
  {
    title: "Beta",
    position: 0,
    properties: { status: "Active", score: 3, tags: ["a"] },
  },
  { title: "alpha", position: 1, properties: { status: "Done", score: 10 } },
  {
    title: "Gamma",
    position: 2,
    properties: { status: "Active", tags: ["b", "a"] },
  },
];

describe("applyDocDatabaseView", () => {
  it("keeps position order with an empty view", () => {
    expect(
      applyDocDatabaseView(docs, properties, { filters: [], sorts: [] }).map(
        (doc) => doc.title,
      ),
    ).toEqual(["Beta", "alpha", "Gamma"]);
  });

  it("filters by select and sorts by title through the title property", () => {
    const result = applyDocDatabaseView(docs, properties, {
      filters: [{ propertyId: "status", operator: "equals", value: "Active" }],
      sorts: [{ propertyId: "name", direction: "desc" }],
    });
    expect(result.map((doc) => doc.title)).toEqual(["Gamma", "Beta"]);
  });

  it("puts empty values last in either direction and compares numbers", () => {
    const asc = applyDocDatabaseView(docs, properties, {
      filters: [],
      sorts: [{ propertyId: "score", direction: "asc" }],
    });
    const desc = applyDocDatabaseView(docs, properties, {
      filters: [],
      sorts: [{ propertyId: "score", direction: "desc" }],
    });
    expect(asc.map((doc) => doc.title)).toEqual(["Beta", "alpha", "Gamma"]);
    expect(desc.map((doc) => doc.title)).toEqual(["alpha", "Beta", "Gamma"]);
  });

  it("matches multi-select membership, emptiness and contains", () => {
    const view = (
      operator: "equals" | "is_empty" | "contains",
      value?: string,
    ) =>
      applyDocDatabaseView(docs, properties, {
        filters: [
          {
            propertyId: operator === "contains" ? "name" : "tags",
            operator,
            value,
          },
        ],
        sorts: [],
      }).map((doc) => doc.title);
    expect(view("equals", "a")).toEqual(["Beta", "Gamma"]);
    expect(view("is_empty")).toEqual(["alpha"]);
    expect(view("contains", "AL")).toEqual(["alpha"]);
  });

  it("reads cells for table rows", () => {
    const rows = [
      { title: "One", position: 1, cells: { score: 1 } },
      { title: "Two", position: 0, cells: { score: 2 } },
    ];
    const result = applyDocDatabaseView(rows, properties, {
      filters: [{ propertyId: "score", operator: "greater_than", value: 1 }],
      sorts: [],
    });
    expect(result.map((row) => row.title)).toEqual(["Two"]);
  });
});
