"use client";

import type { DocSummary } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ListSkeleton } from "@components/list-skeleton";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import {
  DocRows,
  docsSectionClassName,
  filterDocs,
} from "./doc-collection";
import { isTreeDoc } from "./tree-doc";
import { DocsCanvasHeader, type DocsCrumb } from "./docs-header";
import { useDocs } from "./docs-provider";

export function DocListPage({
  crumbs,
  spaceId = null,
  folderId = null,
  emptyLabel,
  match,
}: {
  crumbs: DocsCrumb[];
  spaceId?: string | null;
  folderId?: string | null;
  emptyLabel: string;
  match: (doc: DocSummary) => boolean;
}) {
  const {
    state: { docs, search, isLoading },
  } = useDocs();
  const visibleDocs = filterDocs(docs, search).filter(isTreeDoc).filter(match);
  const gate = useSkeletonGate(isLoading);

  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader crumbs={crumbs} spaceId={spaceId} folderId={folderId} />
      {gate.hold ? (
        <div className="flex-1" />
      ) : gate.showSkeleton ? (
        <ListSkeleton rows={8} />
      ) : (
        <div className={cn("flex flex-col", gate.contentClassName)}>
          <DocRows
            docs={visibleDocs}
            emptyLabel={
              search.trim() ? "Nothing matches this search." : emptyLabel
            }
          />
        </div>
      )}
    </section>
  );
}
