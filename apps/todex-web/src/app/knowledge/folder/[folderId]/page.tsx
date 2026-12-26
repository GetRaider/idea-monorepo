"use client";

import { use } from "react";

import { PageHeader, spaceCrumb, usePageCrumbs } from "@/components/shell";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { docsSectionClassName } from "../../doc-collection";
import { KnowledgeActions } from "../../docs-header";
import { useDocs } from "../../docs-provider";
import { KnowledgeDocs } from "../../knowledge-docs";
import { folderPath } from "../../knowledge-tree";

export default function KnowledgeFolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = use(params);
  const {
    state: { folders, spaces, isLoading },
  } = useDocs();
  const folder = folders.find((item) => item.id === folderId);
  const space = spaces.find((item) => item.id === folder?.spaceId);
  usePageCrumbs(
    folder && space
      ? [
          spaceCrumb(space),
          {
            label: "Knowledge",
            href: tasksUrlHelper.routing.buildSpaceTabUrl(
              space.id,
              "knowledge",
            ),
          },
          ...folderPath(folders, folderId).map((item) => ({
            label: item.name,
            href:
              item.id === folderId ? undefined : `/knowledge/folder/${item.id}`,
          })),
        ]
      : null,
  );

  if (!isLoading && (!folder || !space)) {
    return (
      <section className={docsSectionClassName()}>
        <p className="text-sm text-muted-foreground">
          This folder is unavailable.
        </p>
      </section>
    );
  }

  return (
    <section className={docsSectionClassName()}>
      <PageHeader
        title={folder?.name ?? "Folder"}
        actions={<KnowledgeActions spaceId={space?.id} folderId={folderId} />}
      />
      <KnowledgeDocs space={space} folderId={folderId} />
    </section>
  );
}
