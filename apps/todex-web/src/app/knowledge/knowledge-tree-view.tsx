"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { ConfirmDialog, cn } from "@repo/ui";

import { ChevronIcon, FileTextIcon, FolderIcon } from "@components/icons";
import { ListSkeleton } from "@components/list-skeleton";
import { todexClient } from "@lib/todex-client";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { DocRows, docsSectionClassName, filterDocs } from "./doc-collection";
import { DocsCanvasHeader, type DocsCrumb } from "./docs-header";
import { useDocs } from "./docs-provider";
import { buildTreeRows, inboxRows, type TreeRow } from "./knowledge-tree";
import { useExpandedFolders } from "./knowledge-tree-prefs";
import { isTreeDoc } from "./tree-doc";

/** One Space's tree from its root or from a folder, with the New button creating there. */
export function KnowledgeTreeView({
  crumbs,
  spaceId,
  folderId = null,
  trailing,
  ready = true,
}: {
  crumbs: DocsCrumb[];
  spaceId: string | null;
  folderId?: string | null;
  trailing?: ReactNode;
  ready?: boolean;
}) {
  const {
    state: { docs, folders, spaces, search, isLoading },
  } = useDocs();
  const { expanded, toggle } = useExpandedFolders();
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(
    null,
  );
  const gate = useSkeletonGate(isLoading || !ready);
  const space = spaces.find((item) => item.id === spaceId) ?? null;
  const query = search.trim();

  const rows = resolveRows();

  function resolveRows(): TreeRow[] {
    if (!space) return [];
    if (space.isInbox) return inboxRows(docs, space.id);
    return buildTreeRows({
      folders,
      docs,
      spaceId: space.id,
      parentId: folderId,
      expanded,
    });
  }

  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader
        crumbs={crumbs}
        spaceId={spaceId}
        folderId={folderId}
        trailing={trailing}
      />
      {gate.hold ? (
        <div className="flex-1" />
      ) : gate.showSkeleton ? (
        <ListSkeleton rows={8} />
      ) : (
        <div className={gate.contentClassName}>
          {query ? (
            <DocRows
              docs={filterDocs(
                docs.filter((doc) => isTreeDoc(doc) && doc.spaceId === spaceId),
                query,
              )}
              emptyLabel="Nothing matches this search."
            />
          ) : (
            <TreeList
              rows={rows}
              emptyLabel={emptyLabel(folderId, space?.isInbox ?? false)}
              onToggle={toggle}
              onDelete={(row) => setDeleting(row)}
            />
          )}
        </div>
      )}
      {deleting ? (
        <DeleteFolderDialog
          folder={deleting}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  );
}

function TreeList({
  rows,
  emptyLabel,
  onToggle,
  onDelete,
}: {
  rows: TreeRow[];
  emptyLabel: string;
  onToggle: (folderId: string) => void;
  onDelete: (folder: { id: string; name: string }) => void;
}) {
  if (rows.length === 0) {
    return (
      <p className="px-2 py-2 text-sm text-muted-foreground">{emptyLabel}</p>
    );
  }

  return (
    <div role="treegrid" aria-label="Knowledge" className="flex flex-col">
      <div
        role="row"
        className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b border-border px-2 pb-2 text-xs font-medium text-muted-foreground"
      >
        <span role="columnheader">Name</span>
        <span role="columnheader">Updated</span>
      </div>
      {rows.map((row) => (
        <div
          key={`${row.kind}-${row.id}`}
          role="row"
          aria-level={row.depth + 1}
          aria-expanded={
            row.kind === "folder" && row.hasChildren ? row.expanded : undefined
          }
          className="group grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 rounded-md px-2 text-sm hover:bg-surface"
        >
          <div
            role="gridcell"
            className="flex min-w-0 items-center gap-1.5"
            style={{ paddingLeft: row.depth * 20 }}
          >
            <TreeToggle row={row} onToggle={onToggle} />
            <Link
              href={
                row.kind === "folder"
                  ? `/knowledge/folder/${row.id}`
                  : `/knowledge/${row.id}`
              }
              className="flex min-w-0 flex-1 items-center gap-2 py-2"
            >
              {row.kind === "folder" ? (
                <FolderIcon
                  size={16}
                  className="shrink-0 text-muted-foreground"
                />
              ) : (
                <FileTextIcon
                  size={16}
                  className="shrink-0 text-muted-foreground"
                />
              )}
              <span className="truncate">{row.name || "Untitled"}</span>
            </Link>
            {row.kind === "folder" ? (
              <button
                type="button"
                aria-label={`Delete folder ${row.name}`}
                className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
                onClick={() => onDelete({ id: row.id, name: row.name })}
              >
                <Trash2 size={14} />
              </button>
            ) : null}
          </div>
          <span role="gridcell" className="text-xs text-muted-foreground">
            {formatUpdated(row.updatedAt)}
          </span>
        </div>
      ))}
    </div>
  );
}

function TreeToggle({
  row,
  onToggle,
}: {
  row: TreeRow;
  onToggle: (folderId: string) => void;
}) {
  if (row.kind !== "folder" || !row.hasChildren) {
    return <span className="size-5 shrink-0" aria-hidden="true" />;
  }
  return (
    <button
      type="button"
      aria-label={row.expanded ? `Collapse ${row.name}` : `Expand ${row.name}`}
      className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"
      onClick={() => onToggle(row.id)}
    >
      <ChevronIcon
        size={14}
        className={cn("transition-transform", row.expanded && "rotate-90")}
      />
    </button>
  );
}

function DeleteFolderDialog({
  folder,
  onClose,
}: {
  folder: { id: string; name: string };
  onClose: () => void;
}) {
  const {
    actions: { deleteFolder },
  } = useDocs();
  const preview = useQuery({
    queryKey: ["doc-folder-delete-preview", folder.id],
    queryFn: () => todexClient.docFolders.deletePreview(folder.id),
  });

  return (
    <ConfirmDialog
      title="Delete folder"
      description={deleteFolderDescription(folder.name, preview.data)}
      confirmLabel="Delete"
      onClose={onClose}
      onConfirm={() => deleteFolder(folder.id)}
    />
  );
}

export function deleteFolderDescription(
  name: string,
  counts: { folders: number; docs: number } | undefined,
) {
  if (!counts) {
    return `Delete folder "${name}" with its subfolders and docs? This can't be undone.`;
  }
  if (counts.folders === 0 && counts.docs === 0) {
    return `Delete the empty folder "${name}"?`;
  }
  const parts = [
    counts.folders > 0 ? plural(counts.folders, "folder") : null,
    counts.docs > 0 ? plural(counts.docs, "doc") : null,
  ].filter(Boolean);
  return `Delete folder "${name}" and ${parts.join(" and ")} inside it? Their mentions and links go too. This can't be undone.`;
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function emptyLabel(folderId: string | null, isInbox: boolean) {
  if (folderId) return "Nothing in this folder.";
  if (isInbox) return "No docs in Inbox.";
  return "No folders or docs yet.";
}

function formatUpdated(iso: string) {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}
