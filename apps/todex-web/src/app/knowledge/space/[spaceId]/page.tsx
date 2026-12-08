"use client";

import { use, useEffect } from "react";

import { useDocs } from "../../docs-provider";
import { useKnowledgeSpaceId } from "../../knowledge-tree-prefs";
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
  const { setSpaceId } = useKnowledgeSpaceId();

  useEffect(() => {
    setSpaceId(spaceId);
  }, [setSpaceId, spaceId]);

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
