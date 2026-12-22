import { describe, expect, it } from "vitest";

import {
  filterNewTabSections,
  firstNewTabItem,
  type NewTabSection,
} from "./new-tab-menu";

const sections: NewTabSection[] = [
  { title: "Recent", items: [item("Fix login bug")] },
  { title: "Pages", items: [item("Overview"), item("Calendar")] },
  { title: "Spaces", items: [item("Inbox"), item("Work")] },
];

describe("new tab menu", () => {
  it("filters sections and hides empty", () => {
    const filtered = filterNewTabSections(sections, "CAL");
    expect(filtered).toEqual([{ title: "Pages", items: [item("Calendar")] }]);
    expect(filterNewTabSections(sections, "zzz")).toEqual([]);
    expect(filterNewTabSections(sections, "  ")).toEqual(sections);
  });

  it("enter opens first visible", () => {
    expect(firstNewTabItem(filterNewTabSections(sections, "o"))?.label).toBe(
      "Fix login bug",
    );
    expect(firstNewTabItem(filterNewTabSections(sections, "wor"))?.label).toBe(
      "Work",
    );
    expect(firstNewTabItem([])).toBeNull();
  });
});

function item(label: string) {
  return { key: label, label, href: `/${label}`, spaceColor: null };
}
