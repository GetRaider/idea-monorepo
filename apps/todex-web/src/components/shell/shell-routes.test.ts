import { describe, expect, it } from "vitest";
import type { Space } from "@repo/api/todex";

import { defaultCrumbs, routeKey, tabLabel } from "./shell-routes";

const work = { id: "work", name: "Work", color: "#A1B6A1" } as Space;

describe("defaultCrumbs", () => {
  it("names top-level pages", () => {
    expect(defaultCrumbs("/overview", [])).toEqual([{ label: "Overview" }]);
    expect(defaultCrumbs("/execution/history", [])).toEqual([
      { label: "Execution" },
    ]);
    expect(defaultCrumbs("/calendar/distribution", [])).toEqual([
      { label: "Calendar" },
    ]);
    expect(defaultCrumbs("/planning/goals", [])).toEqual([{ label: "Goals" }]);
  });

  it("prefixes Space pages with the Space", () => {
    expect(defaultCrumbs("/planning/space/work", [work])).toEqual([
      { label: "Work", href: "/planning/space/work", spaceColor: "#A1B6A1" },
      { label: "Planning" },
    ]);
    expect(defaultCrumbs("/planning/space/work/knowledge", [work])[1]).toEqual({
      label: "Knowledge",
    });
  });

  it("names Inbox alone, as it has no tabs", () => {
    const inbox = { ...work, id: "inbox", name: "Inbox", isInbox: true };
    expect(defaultCrumbs("/planning/space/inbox", [inbox])).toEqual([
      { label: "Inbox" },
    ]);
  });

  it("names Space tabs after the Space and others after the last crumb", () => {
    const spaceCrumbs = defaultCrumbs("/planning/space/work", [work]);
    expect(tabLabel(spaceCrumbs)).toBe("Work");
    expect(tabLabel([...spaceCrumbs, { label: "Fix login" }])).toBe(
      "Fix login",
    );
    expect(tabLabel(defaultCrumbs("/overview", []))).toBe("Overview");
  });

  it("names the open space tab", () => {
    const crumbs = defaultCrumbs("/planning/space/work/goals", [work]);
    expect(crumbs).toEqual([
      { label: "Work", href: "/planning/space/work", spaceColor: "#A1B6A1" },
      { label: "Goals" },
    ]);
    expect(tabLabel(crumbs)).toBe("Work · Goals");
    expect(defaultCrumbs("/planning/space/work/knowledge", [work])[1]).toEqual({
      label: "Knowledge",
    });
    expect(defaultCrumbs("/planning/space/work/T-1", [work])[1]).toEqual({
      label: "Planning",
    });
  });

  it("returns nothing for unknown routes", () => {
    expect(defaultCrumbs("/oauth/consent", [])).toEqual([]);
  });
});

describe("routeKey", () => {
  it("keeps Calendar and its open event on one page", () => {
    expect(routeKey("/calendar/events/event-1")).toBe(routeKey("/calendar"));
    expect(routeKey("/calendar/distribution")).not.toBe(routeKey("/calendar"));
  });

  it("keeps a Space board and its open task together, apart from its tabs", () => {
    expect(routeKey("/planning/space/work/T-1")).toBe(
      routeKey("/planning/space/work"),
    );
    expect(routeKey("/planning/space/work/goals")).not.toBe(
      routeKey("/planning/space/work"),
    );
  });
});
