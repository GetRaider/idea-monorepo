"use client";

import {
  Fragment,
  useState,
  type CSSProperties,
  type DragEvent,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import Link from "next/link";
import type { Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import {
  ChevronIcon,
  FileTextIcon,
  FolderIcon,
  KnowledgeIcon,
} from "@components/icons";

import { SpaceTile } from "../planning/space-tile";
import { TaskCard } from "../planning/task-section.ui";
import { useDocs } from "./docs-provider";
import {
  KnowledgeItemMenu,
  ResearchLink,
  UNTITLED_DOC,
  formatUpdated,
  knowledgeHref,
  taskCountLabel,
} from "./knowledge.ui";
import {
  buildKnowledgeRows,
  buildTreeRows,
  canDropInto,
  type TreeRow,
} from "./knowledge-tree";
import {
  moveChange,
  type TreeItem,
  type TreeItemAction,
} from "./knowledge-tree-dialogs";
import { useClosedBranches } from "./knowledge-tree-prefs";

/** Spaces, folders and docs as a tree; a doc or folder can be dragged to a new place. */
export function KnowledgeTree({
  space,
  folderId,
  onAction,
}: KnowledgeTreeProps) {
  const {
    state: { docs, folders, spaces },
    actions: { changeTree },
  } = useDocs();
  const { closed, toggle } = useClosedBranches();
  const [dragged, setDragged] = useState<TreeItem | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const rows = space
    ? buildTreeRows({
        folders,
        docs,
        spaceId: space.id,
        parentId: folderId,
        closed,
      })
    : buildKnowledgeRows({ spaces, folders, docs, closed });

  const hasFolders = (spaceId: string) =>
    folders.some((folder) => folder.spaceId === spaceId);

  function endDrag() {
    setDragged(null);
    setDropTargetId(null);
  }

  function canDrop(row: BranchRow): boolean {
    if (!dragged) return false;
    if (row.kind === "folder")
      return (
        dragged.id !== row.folder.id &&
        canDropInto(folders, dragged, row.folder.id)
      );
    return dragged.kind === "doc" || !row.space.isInbox;
  }

  function dropProps(row: BranchRow) {
    const { id } = branch(row);
    const allowDrop = (event: DragEvent) => {
      if (!canDrop(row)) return;
      event.preventDefault();
      setDropTargetId(id);
    };
    return {
      onDragOver: allowDrop,
      onDragEnter: allowDrop,
      onDragLeave: () =>
        setDropTargetId((current) => (current === id ? null : current)),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        if (dragged && canDrop(row))
          void changeTree(
            moveChange(dragged, {
              spaceId: branch(row).spaceId,
              folderId: row.kind === "folder" ? row.folder.id : null,
            }),
          );
        endDrag();
      },
    };
  }

  function dragProps(item: TreeItem) {
    return {
      draggable: true,
      onDragStart: (event: DragEvent) => {
        event.dataTransfer.effectAllowed = "move";
        setDragged(item);
      },
      onDragEnd: endDrag,
    };
  }

  function renderRow(row: TreeRow, index: number) {
    if (row.kind === "doc") {
      const { doc } = row;
      const item = { kind: "doc" as const, id: doc.id, name: doc.title };
      return (
        <KnowledgeItemMenu key={doc.id} item={item} onAction={onAction}>
          <Row
            depth={row.depth}
            className={cn(dragged?.id === doc.id && "opacity-50")}
            {...dragProps(item)}
          >
            <Cell className="flex-1">
              <span aria-hidden className="w-3.5 shrink-0" />
              <FileTextIcon size={14} className="shrink-0 text-[#8d8d93]" />
              <Link
                href={knowledgeHref(item)}
                draggable={false}
                className="truncate outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {doc.title || UNTITLED_DOC}
              </Link>
            </Cell>
            {doc.research ? (
              <Cell className="max-w-40 text-[11.5px]">
                <ResearchLink research={doc.research} />
              </Cell>
            ) : null}
            <Cell className={COLUMN}>
              {doc.usedInTasks > 0 ? (
                taskCountLabel(doc.usedInTasks)
              ) : (
                <span aria-label="No tasks" className="text-[#48484e]">
                  —
                </span>
              )}
            </Cell>
            <Cell className={COLUMN}>{formatUpdated(doc.updatedAt)}</Cell>
          </Row>
        </KnowledgeItemMenu>
      );
    }

    const { id, name, icon } = branch(row);
    const isOpenable = row.kind === "space" || row.hasChildren;
    const content = (
      <Row
        depth={row.depth}
        aria-expanded={isOpenable ? row.isOpen : undefined}
        className={cn(
          "font-medium",
          row.kind === "space" && "h-[38px]",
          dragged?.id === id && "opacity-50",
          dropTargetId === id && "bg-[#1b1b1f] ring-1 ring-primary",
        )}
        {...(row.kind === "folder"
          ? dragProps({ kind: "folder", id, name })
          : {})}
        {...dropProps(row)}
      >
        <Cell className="flex-1">
          <span className="flex w-3.5 shrink-0 justify-center text-[#6f6f76]">
            {isOpenable ? (
              <ChevronIcon
                size={12}
                className={cn(
                  "transition-transform motion-reduce:transition-none",
                  row.isOpen && "rotate-90",
                )}
              />
            ) : null}
          </span>
          {icon}
          {isOpenable ? (
            <button
              type="button"
              aria-expanded={row.isOpen}
              className="truncate outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
              onClick={() => toggle(id)}
            >
              {name}
            </button>
          ) : (
            <span className="truncate">{name}</span>
          )}
          <span className="ml-1.5 text-xs font-normal tabular-nums text-[#6f6f76]">
            {row.docCount}
          </span>
        </Cell>
      </Row>
    );
    if (row.kind === "space") {
      return (
        <Fragment key={id}>
          {index > 0 ? (
            <div aria-hidden className="m-1 border-t border-[#1f1f23]" />
          ) : null}
          {content}
          {row.isOpen && row.docCount === 0 && !hasFolders(id) ? (
            <Row
              depth={1}
              className="text-muted-foreground hover:bg-transparent"
            >
              <Cell className="flex-1">
                <span aria-hidden className="w-3.5 shrink-0" />
                No docs yet
              </Cell>
            </Row>
          ) : null}
        </Fragment>
      );
    }
    return (
      <KnowledgeItemMenu
        key={id}
        item={{ kind: "folder", id, name }}
        onAction={onAction}
      >
        {content}
      </KnowledgeItemMenu>
    );
  }

  return (
    <TaskCard
      label="Docs"
      header={
        <div
          aria-hidden
          className="flex flex-1 items-center gap-2 pr-0.5 text-xs font-medium text-[#7d7d84]"
        >
          <span className="flex-1">Name</span>
          <span className={COLUMN}>Used in</span>
          <span className={COLUMN}>Updated</span>
        </div>
      }
    >
      <div role="treegrid" aria-label="Docs" className="p-1.5">
        <div role="row" className="sr-only">
          <span role="columnheader">Name</span>
          <span role="columnheader">Used in</span>
          <span role="columnheader">Updated</span>
        </div>
        {rows.length > 0 ? (
          rows.map(renderRow)
        ) : (
          <EmptyState
            size="lg"
            icon={folderId ? FolderIcon : KnowledgeIcon}
            title={folderId ? "This folder is empty" : "No docs yet"}
            text="Create a doc or a folder with the buttons above."
          />
        )}
      </div>
    </TaskCard>
  );
}

function Row({ depth, className, style, children, ...props }: RowProps) {
  return (
    <div
      role="row"
      aria-level={depth + 1}
      className={cn(
        "relative flex h-[34px] items-center gap-2 rounded-lg pl-[calc(10px+var(--depth)*22px)] pr-3 text-[13.5px] hover:bg-[#1b1b1f]",
        className,
      )}
      style={{ ...style, "--depth": depth } as CSSProperties}
      {...props}
    >
      {children}
    </div>
  );
}

function Cell({ className, children }: CellProps) {
  return (
    <div
      role="gridcell"
      className={cn("flex min-w-0 items-center gap-2", className)}
    >
      {children}
    </div>
  );
}

function branch(row: BranchRow) {
  return row.kind === "space"
    ? {
        id: row.space.id,
        spaceId: row.space.id,
        name: row.space.name,
        icon: <SpaceTile space={row.space} size={18} />,
      }
    : {
        id: row.folder.id,
        spaceId: row.folder.spaceId,
        name: row.folder.name,
        icon: <FolderIcon size={14} className="shrink-0 text-[#c9b98a]" />,
      };
}

const COLUMN =
  "w-14 shrink-0 justify-end whitespace-nowrap text-right text-xs tabular-nums text-[#7d7d84]";

type BranchRow = Exclude<TreeRow, { kind: "doc" }>;

interface KnowledgeTreeProps {
  space?: Space;
  folderId: string | null;
  onAction: (action: TreeItemAction) => void;
}

interface RowProps extends HTMLAttributes<HTMLDivElement> {
  depth: number;
}

interface CellProps {
  className?: string;
  children: ReactNode;
}
