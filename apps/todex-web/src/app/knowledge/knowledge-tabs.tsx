"use client";

import { SectionTabs } from "@components/shell";

import { useDocs } from "./docs-provider";
import { isTreeDoc } from "./tree-doc";

export function KnowledgeTabs() {
  const {
    state: { docs },
  } = useDocs();

  return (
    <SectionTabs
      label="Knowledge"
      tabs={[
        {
          href: "/knowledge",
          label: "All docs",
          count: docs.filter(isTreeDoc).length,
        },
        { href: "/knowledge/templates", label: "Templates" },
      ]}
    />
  );
}
