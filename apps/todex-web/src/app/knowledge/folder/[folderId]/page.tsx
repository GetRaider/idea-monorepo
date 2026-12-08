"use client";

import { use } from "react";

import { useDocs } from "../../docs-provider";
import { folderPath } from "../../knowledge-tree";
import { KnowledgeTreeView } from "../../knowledge-tree-view";

export default function KnowledgeFolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = use(params);
  const {
    state: { folders, spaces },
  } = useDocs();
  const folder = folders.find((item) => item.id === folderId);
  const space = folder
    ? spaces.find((item) => item.id === folder.spaceId)
    : undefined;
  const path = folderPath(folders, folderId);

  return (
    <KnowledgeTreeView
      crumbs={[
        { label: "Knowledge", href: "/knowledge" },
        ...(space
          ? [{ label: space.name, href: `/knowledge/space/${space.id}` }]
          : []),
        ...path.map((item) =>
          item.id === folderId
            ? { label: item.name }
            : { label: item.name, href: `/knowledge/folder/${item.id}` },
        ),
      ]}
      spaceId={folder?.spaceId ?? null}
      folderId={folderId}
    />
  );
}
