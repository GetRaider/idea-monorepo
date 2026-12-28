import { describe, expect, it } from "vitest";
import type { DocSummary, Space, Task } from "@repo/api/todex";

import { searchHits, type SearchCatalog } from "./search-hits";

const catalog: SearchCatalog = {
  spaces: [{ id: "work", name: "Work" } as Space],
  tasks: ["Plan the beta", "Beta notes", "One", "Two", "Three"].map(
    (summary, index) =>
      ({
        id: `task-${index}`,
        summary,
        taskKey: `WRK-${index}`,
        spaceId: "work",
        status: "todo",
      }) as Task,
  ),
  docs: [
    { id: "doc", type: "common", title: "Beta brief", spaceId: null },
    { id: "goal", type: "goal", title: "Ship the beta", spaceId: "work" },
  ].map((doc) => ({ docKey: "", ...doc }) as DocSummary),
  epics: [],
  events: [],
  counters: [],
};

describe("searchHits", () => {
  it("groups matches by kind, titles that start with the query first", () => {
    const hits = searchHits({ ...catalog, query: "BETA", filter: "all" });
    expect(hits.map(({ title }) => title)).toEqual([
      "Beta notes",
      "Plan the beta",
      "Beta brief",
      "Ship the beta",
    ]);
    expect(hits[0]?.detail).toBe("WRK-1 · Work");
  });

  it("finds a task by its key and keeps to one kind with a filter", () => {
    const titles = (query: string, filter: "all" | "goals" | "tasks") =>
      searchHits({ ...catalog, query, filter }).map(({ title }) => title);
    expect(titles("wrk-3", "all")).toEqual(["Two"]);
    expect(titles("beta", "goals")).toEqual(["Ship the beta"]);
  });

  it("lists the first of each kind before anything is typed", () => {
    const count = (filter: "all" | "tasks") =>
      searchHits({ ...catalog, query: "", filter }).filter(
        ({ kind }) => kind === "task",
      ).length;
    expect(count("all")).toBe(4);
    expect(count("tasks")).toBe(5);
  });
});
