"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import type { DocSummary } from "@repo/api/todex";
import Link from "next/link";
import { FolderInput, Link2, Pencil, Trash2 } from "lucide-react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  cn,
} from "@repo/ui";

import { ChevronIcon, FileTextIcon, FolderIcon } from "@components/icons";
import { ListSkeleton } from "@components/list-skeleton";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { docsSectionClassName } from "./doc-collection";
import { DocsCanvasHeader, type DocsCrumb } from "./docs-header";
import { useDocs } from "./docs-provider";
import {
  buildTreeRows,
  canDropInto,
  inboxRows,
  searchTree,
  type TreeRow,
} from "./knowledge-tree";
import {
  DeleteItemDialog,
  MoveDialog,
  RenameDialog,
  moveChange,
  type TreeItem,
} from "./knowledge-tree-dialogs";
import { useExpandedFolders } from "./knowledge-tree-prefs";
import { OpenMenuItems } from "@/components/shell";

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
  return (
    <section className={docsSectionClassName()}>
      <DocsCanvasHeader
        crumbs={crumbs}
        spaceId={spaceId}
        folderId={folderId}
        trailing={trailing}
      />
      <KnowledgeTree spaceId={spaceId} folderId={folderId} ready={ready} />
    </section>
  );
}

/** The tree itself, without a page header. */
export function KnowledgeTree({
  spaceId,
  folderId = null,
  ready = true,
}: {
  spaceId: string | null;
  folderId?: string | null;
  ready?: boolean;
}) {
  const {
    state: { docs, folders, spaces, search, isLoading },
    actions: { changeTree },
  } = useDocs();
  const { expanded, toggle } = useExpandedFolders();
  const [dialog, setDialog] = useState<TreeDialog | null>(null);
  const [dragged, setDragged] = useState<TreeItem | null>(null);
  const gate = useSkeletonGate(isLoading || !ready);
  const space = spaces.find((item) => item.id === spaceId) ?? null;
  const query = search.trim();

  const rows = resolveRows();

  function resolveRows(): RowView[] {
    if (query) {
      return searchTree({ folders, docs, spaces, query }).map((result) => ({
        ...result,
        depth: 0,
        hasChildren: false,
        expanded: false,
      }));
    }
    if (!space) return [];
    const tree: TreeRow[] = space.isInbox
      ? inboxRows(docs, space.id)
      : buildTreeRows({
          folders,
          docs,
          spaceId: space.id,
          parentId: folderId,
          expanded,
        });
    return tree.map((row) =>
      row.kind === "folder"
        ? { ...row, hostsDatabase: false, path: null }
        : { ...row, hasChildren: false, expanded: false, path: null },
    );
  }

  function dropOnFolder(target: { id: string; spaceId: string }) {
    if (!dragged || dragged.id === target.id) return;
    if (!canDropInto(folders, dragged, target.id)) return;
    void changeTree(
      moveChange(dragged, {
        spaceId: target.spaceId,
        folderId: target.id,
        label: "",
        depth: 0,
      }),
    );
  }

  return (
    <>
      {gate.hold ? (
        <div className="flex-1" />
      ) : gate.showSkeleton ? (
        <ListSkeleton rows={8} />
      ) : (
        <div className={gate.contentClassName}>
          <TreeList
            rows={rows}
            emptyLabel={emptyLabel(query, folderId, space?.isInbox ?? false)}
            folderSpaceId={(id) =>
              folders.find((folder) => folder.id === id)?.spaceId ?? null
            }
            dragged={dragged}
            canDrop={(id) =>
              dragged !== null &&
              dragged.id !== id &&
              canDropInto(folders, dragged, id)
            }
            onDragStart={setDragged}
            onDragEnd={() => setDragged(null)}
            onDrop={dropOnFolder}
            onToggle={toggle}
            onAction={(kind, item) => setDialog({ kind, item })}
          />
        </div>
      )}
      {dialog ? (
        <TreeItemDialog dialog={dialog} onClose={() => setDialog(null)} />
      ) : null}
    </>
  );
}

function TreeItemDialog({
  dialog,
  onClose,
}: {
  dialog: TreeDialog;
  onClose: () => void;
}) {
  if (dialog.kind === "rename") {
    return <RenameDialog item={dialog.item} onClose={onClose} />;
  }
  if (dialog.kind === "move") {
    return <MoveDialog item={dialog.item} onClose={onClose} />;
  }
  return <DeleteItemDialog item={dialog.item} onClose={onClose} />;
}

function TreeList({
  rows,
  emptyLabel,
  folderSpaceId,
  dragged,
  canDrop,
  onDragStart,
  onDragEnd,
  onDrop,
  onToggle,
  onAction,
}: {
  rows: RowView[];
  emptyLabel: string;
  folderSpaceId: (folderId: string) => string | null;
  dragged: TreeItem | null;
  canDrop: (folderId: string) => boolean;
  onDragStart: (item: TreeItem) => void;
  onDragEnd: () => void;
  onDrop: (target: { id: string; spaceId: string }) => void;
  onToggle: (folderId: string) => void;
  onAction: (kind: TreeDialog["kind"], item: TreeItem) => void;
}) {
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  if (rows.length === 0) {
    return (
      <p className="px-2 py-2 text-sm text-muted-foreground">{emptyLabel}</p>
    );
  }

  return (
    <div role="treegrid" aria-label="Knowledge" className="flex flex-col">
      <div
        role="row"
        className="mb-2 grid grid-cols-[minmax(0,1fr)_10rem_7rem] gap-3 border-b border-border px-2 pb-3 text-xs font-medium text-muted-foreground"
      >
        <span role="columnheader">Name</span>
        <span role="columnheader">Research</span>
        <span role="columnheader">Updated</span>
      </div>
      {rows.map((row) => {
        const item = { kind: row.kind, id: row.id, name: row.name };
        const isFolder = row.kind === "folder";
        const allowDrop = (event: DragEvent) => {
          if (!isFolder || !canDrop(row.id)) return;
          event.preventDefault();
          setDropTarget(row.id);
        };
        return (
          <ContextMenu key={`${row.kind}-${row.id}`}>
            <ContextMenuTrigger asChild>
              <div
                role="row"
                aria-level={row.depth + 1}
                aria-expanded={
                  isFolder && row.hasChildren ? row.expanded : undefined
                }
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  onDragStart(item);
                }}
                onDragEnd={() => {
                  setDropTarget(null);
                  onDragEnd();
                }}
                onDragOver={allowDrop}
                onDragEnter={allowDrop}
                onDragLeave={() =>
                  setDropTarget((current) =>
                    current === row.id ? null : current,
                  )
                }
                onDrop={(event) => {
                  event.preventDefault();
                  setDropTarget(null);
                  const spaceId = isFolder ? folderSpaceId(row.id) : null;
                  if (spaceId) onDrop({ id: row.id, spaceId });
                }}
                className={cn(
                  "group grid grid-cols-[minmax(0,1fr)_10rem_7rem] items-center gap-3 rounded-md px-2 text-sm hover:bg-surface",
                  dragged?.id === row.id && "opacity-50",
                  dropTarget === row.id && "bg-surface ring-1 ring-primary",
                )}
              >
                <div
                  role="gridcell"
                  className="flex min-w-0 items-center gap-1.5"
                  style={{ paddingLeft: row.depth * 20 }}
                >
                  <TreeToggle row={row} onToggle={onToggle} />
                  <Link
                    href={
                      isFolder
                        ? `/knowledge/folder/${row.id}`
                        : `/knowledge/${row.id}`
                    }
                    draggable={false}
                    className="flex min-w-0 flex-1 items-center gap-2 py-2"
                  >
                    <RowIcon row={row} />
                    <span className="truncate">{row.name || "Untitled"}</span>
                    {row.path ? (
                      <span className="truncate text-xs text-muted-foreground">
                        {row.path}
                      </span>
                    ) : null}
                  </Link>
                </div>
                <span role="gridcell" className="min-w-0">
                  <ResearchLink research={row.research} />
                </span>
                <span role="gridcell" className="text-xs text-muted-foreground">
                  {formatUpdated(row.updatedAt)}
                </span>
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent className="w-52">
              <OpenMenuItems
                target={{
                  href: isFolder
                    ? `/knowledge/folder/${row.id}`
                    : `/knowledge/${row.id}`,
                  label: row.name || "Untitled",
                  spaceColor: null,
                }}
              />
              <ContextMenuSeparator />
              <ContextMenuItem onSelect={() => onAction("rename", item)}>
                <Pencil className="size-4" aria-hidden />
                Rename
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => onAction("move", item)}>
                <FolderInput className="size-4" aria-hidden />
                Move to…
              </ContextMenuItem>
              <ContextMenuItem
                className="text-destructive"
                onSelect={() => onAction("delete", item)}
              >
                <Trash2 className="size-4" aria-hidden />
                Delete
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </div>
  );
}

function ResearchLink({ research }: { research: RowView["research"] }) {
  if (!research) return null;
  return (
    <a
      href={research.url}
      target="_blank"
      rel="noreferrer"
      title={research.url}
      className="flex min-w-0 items-center gap-1.5 text-xs text-foreground hover:underline"
      onClick={(event) => event.stopPropagation()}
    >
      <Link2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="truncate">{research.name}</span>
    </a>
  );
}

function RowIcon({ row }: { row: RowView }) {
  const className = "shrink-0 text-muted-foreground";
  if (row.kind === "folder")
    return <FolderIcon size={16} className={className} />;
  return <FileTextIcon size={16} className={className} />;
}

function TreeToggle({
  row,
  onToggle,
}: {
  row: RowView;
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

function emptyLabel(query: string, folderId: string | null, isInbox: boolean) {
  if (query) return "Nothing matches this search.";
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

interface RowView {
  kind: "folder" | "doc";
  id: string;
  name: string;
  updatedAt: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
  hostsDatabase: boolean;
  path: string | null;
  research: DocSummary["research"];
}

interface TreeDialog {
  kind: "rename" | "move" | "delete";
  item: TreeItem;
}
