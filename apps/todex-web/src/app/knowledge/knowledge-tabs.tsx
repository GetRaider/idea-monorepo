"use client";

import { SectionTabs } from "@components/shell";

import { useDocs } from "./docs-provider";
import { knowledgeSpaces } from "./knowledge-tree";
import { TEMPLATES_PATH } from "./templates/template-menu";
import { useTemplates } from "./templates/use-templates";
import { isTreeDoc } from "./tree-doc";

export function KnowledgeTabs() {
  const {
    state: { docs, spaces },
  } = useDocs();
  const spaceIds = new Set(knowledgeSpaces(spaces).map((space) => space.id));
  const templates = useTemplates();

  return (
    <SectionTabs
      label="Knowledge"
      tabs={[
        {
          href: "/knowledge",
          label: "All docs",
          count: docs.filter(
            (doc) => isTreeDoc(doc) && spaceIds.has(doc.spaceId),
          ).length,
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
