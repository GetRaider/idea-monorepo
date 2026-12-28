import { describe, expect, it } from "vitest";

import { SPACE_TABS, tasksUrlHelper } from "./tasks-url.helper";

const {
  buildBoardUrl,
  buildEpicUrl,
  buildSpaceTabUrl,
  getSpaceIdFromPathname,
  getSpaceTabFromPathname,
  getTaskKeyFromPathname,
  parsePathname,
} = tasksUrlHelper.routing;

const work = { id: "work" };
const inbox = { id: "inbox-id", isInbox: true };

describe("Space planning", () => {
  it("opens a board, a task and a subtask", () => {
    expect(buildBoardUrl(work)).toBe("/space/work/planning");
    expect(buildBoardUrl(work, "T-1")).toBe("/space/work/planning/T-1");
    expect(buildBoardUrl(work, "T-2", "T-1")).toBe(
      "/space/work/planning/T-1/T-2",
    );
  });

  it("reads its own addresses back", () => {
    expect(parsePathname(buildBoardUrl(work))).toEqual({
      kind: "board",
      spaceId: "work",
    });
    expect(getTaskKeyFromPathname(buildBoardUrl(work, "T-1"))).toBe("T-1");
    expect(getTaskKeyFromPathname(buildBoardUrl(work, "T-2", "T-1"))).toBe(
      "T-2",
    );
    expect(getTaskKeyFromPathname(buildBoardUrl(work))).toBeUndefined();
  });

  it("encodes ids and keys", () => {
    const href = buildBoardUrl({ id: "a/b" }, "T 1");
    expect(href).toBe("/space/a%2Fb/planning/T%201");
    expect(parsePathname(href)).toEqual({
      kind: "board",
      spaceId: "a/b",
      taskKey: "T 1",
    });
  });

  it("opens an epic, which is not a task", () => {
    const href = buildEpicUrl("work", "epic-1");
    expect(href).toBe("/space/work/planning/epics/epic-1");
    expect(parsePathname(href)).toEqual({
      kind: "epic",
      spaceId: "work",
      epicId: "epic-1",
    });
    expect(getTaskKeyFromPathname(href)).toBeUndefined();
  });
});

describe("Space sections", () => {
  it("puts every section after the Space", () => {
    for (const tab of SPACE_TABS) {
      const href = buildSpaceTabUrl("work", tab);
      expect(href).toBe(`/space/work/${tab}`);
      expect(parsePathname(href)).toEqual({
        kind: "tab",
        spaceId: "work",
        tab,
      });
      expect(getSpaceTabFromPathname(href)).toBe(tab);
      expect(getTaskKeyFromPathname(href)).toBeUndefined();
    }
    expect(getSpaceTabFromPathname("/space/work/planning/T-1")).toBeNull();
  });

  it("knows no other address", () => {
    for (const pathname of [
      "/space",
      "/space/work/unknown",
      "/space/work/goals/extra",
      "/space/work/planning/T-1/T-2/T-3",
      "/space/work/planning/epics",
      "/goals",
      "/overview",
    ]) {
      expect(parsePathname(pathname)).toBeNull();
    }
  });
});

describe("Inbox", () => {
  it("has an address without an id", () => {
    expect(buildBoardUrl(inbox)).toBe("/inbox");
    expect(buildBoardUrl(inbox, "T-1")).toBe("/inbox/T-1");
    expect(getTaskKeyFromPathname("/inbox/T-1/T-2")).toBe("T-2");
  });

  it("finds its Space once the Spaces are loaded", () => {
    expect(getSpaceIdFromPathname("/inbox", [])).toBeNull();
    expect(getSpaceIdFromPathname("/inbox", [work, inbox])).toBe("inbox-id");
    expect(getSpaceIdFromPathname("/space/work/goals", [])).toBe("work");
    expect(getSpaceIdFromPathname("/goals", [work, inbox])).toBeNull();
  });
});
