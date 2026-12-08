"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import Link from "next/link";
import { MoreHorizontal, Table2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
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
    </section>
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
        className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b border-border px-2 pb-2 text-xs font-medium text-muted-foreground"
      >
        <span role="columnheader">Name</span>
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
          <div
            key={`${row.kind}-${row.id}`}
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
              setDropTarget((current) => (current === row.id ? null : current))
            }
            onDrop={(event) => {
              event.preventDefault();
              setDropTarget(null);
              const spaceId = isFolder ? folderSpaceId(row.id) : null;
              if (spaceId) onDrop({ id: row.id, spaceId });
            }}
            className={cn(
              "group grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 rounded-md px-2 text-sm hover:bg-surface",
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
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Actions for ${row.name || "Untitled"}`}
                    className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
                  >
                    <MoreHorizontal size={14} />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onAction("rename", item)}>
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onAction("move", item)}>
                    Move to…
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onAction("delete", item)}>
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <span role="gridcell" className="text-xs text-muted-foreground">
              {formatUpdated(row.updatedAt)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function RowIcon({ row }: { row: RowView }) {
  const className = "shrink-0 text-muted-foreground";
  if (row.kind === "folder")
    return <FolderIcon size={16} className={className} />;
  if (row.hostsDatabase) {
    return (
      <Table2 size={16} className={className} aria-label="Has a database" />
    );
  }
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
}

interface TreeDialog {
  kind: "rename" | "move" | "delete";
  item: TreeItem;
}
