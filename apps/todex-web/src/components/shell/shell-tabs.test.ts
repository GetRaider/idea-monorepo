import { describe, expect, it } from "vitest";

import {
  closeTab,
  EMPTY_TABS,
  openTab,
  syncActive,
  type ShellTabsState,
  type TabTarget,
} from "./shell-tabs";

const overview = target("/overview", "Overview");
const calendar = target("/planning/calendar", "Calendar");
const goals = target("/planning/goals", "Goals");

describe("shell tabs", () => {
  it("opens two tabs when none exist", () => {
    const state = openTab(EMPTY_TABS, overview, calendar, options());
    expect(state).toEqual({
      tabs: [
        { id: "t1", ...overview },
        { id: "t2", ...calendar },
      ],
      activeId: "t1",
    });
  });

  it("inserts right of active", () => {
    const state = openTab(threeTabs("b"), overview, goals, {
      ...options("new"),
      activate: false,
    });
    expect(state.tabs.map((tab) => tab.id)).toEqual(["a", "b", "new", "c"]);
    expect(state.activeId).toBe("b");
  });

  it("activates the new tab when asked", () => {
    const state = openTab(threeTabs("a"), overview, goals, {
      ...options("new"),
      activate: true,
    });
    expect(state.activeId).toBe("new");
  });

  it("closing active activates right then left", () => {
    expect(closeTab(threeTabs("b"), "b").activeId).toBe("c");
    expect(closeTab(threeTabs("c"), "c").activeId).toBe("b");
    expect(closeTab(threeTabs("a"), "c").activeId).toBe("a");
  });

  it("single remaining tab clears state", () => {
    const two = closeTab(threeTabs("a"), "c");
    expect(closeTab(two, "b")).toEqual(EMPTY_TABS);
  });

  it("navigation rewrites active tab", () => {
    const state = syncActive(threeTabs("b"), goals);
    expect(state.tabs[1]).toEqual({ id: "b", ...goals });
    expect(state.tabs[0]?.href).toBe("/a");
  });
});

function threeTabs(activeId: string): ShellTabsState {
  return {
    tabs: ["a", "b", "c"].map((id) => ({ id, ...target(`/${id}`, id) })),
    activeId,
  };
}

function options(prefix = "t") {
  let counter = 0;
  return {
    activate: false,
    createId: () => (prefix === "t" ? `t${++counter}` : prefix),
  };
}

function target(href: string, label: string): TabTarget {
  return { href, label, spaceColor: null };
}
