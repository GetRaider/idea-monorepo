import type { ReactNode } from "react";

export function filterNewTabSections(
  sections: NewTabSection[],
  query: string,
): NewTabSection[] {
  const needle = query.trim().toLowerCase();
  return sections
    .map((section) => ({
      ...section,
      items: needle
        ? section.items.filter((item) =>
            `${item.label} ${item.hint ?? ""}`.toLowerCase().includes(needle),
          )
        : section.items,
    }))
    .filter((section) => section.items.length > 0);
}

export function firstNewTabItem(sections: NewTabSection[]) {
  return sections[0]?.items[0] ?? null;
}

export interface NewTabSection {
  title: string;
  items: NewTabItem[];
}

export interface NewTabItem {
  key: string;
  label: string;
  href: string;
  spaceColor: string | null;
  icon: ReactNode;
  /** Dim text on the right: a task key or what the item is. */
  hint?: string;
}
