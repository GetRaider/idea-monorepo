"use client";

import { use } from "react";

import { useDocs } from "../../docs-provider";
import { KnowledgeTreeView } from "../../knowledge-tree-view";

export default function KnowledgeSpacePage({
  params,
}: {
  params: Promise<{ spaceId: string }>;
}) {
  const { spaceId } = use(params);
  const {
    state: { spaces },
  } = useDocs();
  const space = spaces.find((item) => item.id === spaceId);

  return (
    <KnowledgeTreeView
      crumbs={[
        { label: "Knowledge", href: "/knowledge" },
        { label: space?.name ?? "Space" },
      ]}
      spaceId={spaceId}
    />
  );
}
