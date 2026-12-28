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
    expect(defaultCrumbs("/goals", [])).toEqual([{ label: "Goals" }]);
  });

  it("prefixes Space pages with the Space", () => {
    expect(defaultCrumbs("/space/work/planning", [work])).toEqual([
      { label: "Work", href: "/space/work/planning", spaceColor: "#A1B6A1" },
      { label: "Planning" },
    ]);
    expect(defaultCrumbs("/space/work/knowledge", [work])[1]).toEqual({
      label: "Knowledge",
    });
  });

  it("names Inbox alone, as it has no tabs", () => {
    const inbox = { ...work, id: "inbox", name: "Inbox", isInbox: true };
    expect(defaultCrumbs("/inbox", [inbox])).toEqual([{ label: "Inbox" }]);
  });

  it("names Space tabs after the Space and others after the last crumb", () => {
    const spaceCrumbs = defaultCrumbs("/space/work/planning", [work]);
    expect(tabLabel(spaceCrumbs)).toBe("Work");
    expect(tabLabel([...spaceCrumbs, { label: "Fix login" }])).toBe(
      "Fix login",
    );
    expect(tabLabel(defaultCrumbs("/overview", []))).toBe("Overview");
  });

  it("names the open space tab", () => {
    const crumbs = defaultCrumbs("/space/work/goals", [work]);
    expect(crumbs).toEqual([
      { label: "Work", href: "/space/work/planning", spaceColor: "#A1B6A1" },
      { label: "Goals" },
    ]);
    expect(tabLabel(crumbs)).toBe("Work · Goals");
    expect(defaultCrumbs("/space/work/knowledge", [work])[1]).toEqual({
      label: "Knowledge",
    });
    expect(defaultCrumbs("/space/work/planning/T-1", [work])[1]).toEqual({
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
    expect(routeKey("/space/work/planning/T-1")).toBe(
      routeKey("/space/work/planning"),
    );
    expect(routeKey("/space/work/goals")).not.toBe(
      routeKey("/space/work/planning"),
    );
  });
});
