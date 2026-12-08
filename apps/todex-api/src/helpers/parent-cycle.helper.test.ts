import { describe, expect, it } from "vitest";

import {
  boardTaskKeyPrefix,
  formatTaskKey,
  hasParentCycle,
  uniqueTaskKeyPrefix,
} from "./parent-cycle.helper";

describe("hasParentCycle", () => {
  it("allows detaching", () => {
    expect(hasParentCycle("a", null, new Map())).toBe(false);
  });

  it("rejects self parent", () => {
    expect(hasParentCycle("a", "a", new Map())).toBe(true);
  });

  it("rejects ancestor loops", () => {
    const parentById = new Map<string, string | null>([
      ["b", "a"],
      ["c", "b"],
    ]);
    expect(hasParentCycle("a", "c", parentById)).toBe(true);
  });

  it("allows attaching under an unrelated task", () => {
    const parentById = new Map<string, string | null>([
      ["b", null],
      ["c", "b"],
    ]);
    expect(hasParentCycle("a", "c", parentById)).toBe(false);
  });
});

describe("boardTaskKeyPrefix", () => {
  it("takes the start of one word and the initials of several", () => {
    expect(boardTaskKeyPrefix("Inbox")).toBe("INB");
    expect(boardTaskKeyPrefix("Product")).toBe("PRO");
    expect(boardTaskKeyPrefix("Take and Do")).toBe("TAD");
    expect(boardTaskKeyPrefix("!!!")).toBe("T");
  });
});

describe("uniqueTaskKeyPrefix", () => {
  it("keeps the name prefix until that prefix is taken", () => {
    expect(uniqueTaskKeyPrefix("Product", new Set())).toBe("PRO");
    expect(uniqueTaskKeyPrefix("Product", new Set(["PRO"]))).toBe("PRO2");
  });
});

describe("formatTaskKey", () => {
  it("formats a board prefix and sequence", () => {
    expect(formatTaskKey("INB", 1)).toBe("INB-1");
    expect(formatTaskKey("PRO", 12)).toBe("PRO-12");
  });
});
