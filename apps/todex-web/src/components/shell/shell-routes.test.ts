import { describe, expect, it } from "vitest";
import type { Space } from "@repo/api/todex";

import { defaultCrumbs } from "./shell-routes";

const work = { id: "work", name: "Work", color: "#A1B6A1" } as Space;

describe("defaultCrumbs", () => {
  it("names top-level pages", () => {
    expect(defaultCrumbs("/overview", [])).toEqual([{ label: "Overview" }]);
    expect(defaultCrumbs("/execution/history", [])).toEqual([
      { label: "Execution" },
    ]);
    expect(defaultCrumbs("/planning/calendar/distribution", [])).toEqual([
      { label: "Calendar" },
    ]);
    expect(defaultCrumbs("/planning/goals", [])).toEqual([{ label: "Goals" }]);
  });

  it("prefixes Space pages with the Space", () => {
    expect(defaultCrumbs("/planning/space/work", [work])).toEqual([
      { label: "Work", href: "/planning/space/work", spaceColor: "#A1B6A1" },
      { label: "Planning" },
    ]);
    expect(defaultCrumbs("/knowledge/space/work", [work])[1]).toEqual({
      label: "Knowledge",
    });
  });

  it("returns nothing for unknown routes", () => {
    expect(defaultCrumbs("/oauth/consent", [])).toEqual([]);
  });
});
