"use client";

import { SectionTabs } from "@components/shell";

import { useDocs } from "./docs-provider";
import { TEMPLATES_PATH } from "./templates/template-menu";
import { useTemplates } from "./templates/use-templates";
import { isTreeDoc } from "./tree-doc";

export function KnowledgeTabs() {
  const {
    state: { docs },
  } = useDocs();
  const templates = useTemplates();

  return (
    <SectionTabs
      label="Knowledge"
      tabs={[
        {
          href: "/knowledge",
          label: "All docs",
          count: docs.filter(isTreeDoc).length,
        },
        {
          href: TEMPLATES_PATH,
          label: "Templates",
          count: templates.length,
        },
      ]}
    />
  );
}
