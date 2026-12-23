"use client";

import type { ReactElement } from "react";
import { FolderInput, Pencil, Trash2 } from "lucide-react";
import type { DocSummary, Space } from "@repo/api/todex";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  cn,
} from "@repo/ui";

import { OpenMenuItems } from "@/components/shell";
import { InboxIcon, SparkleIcon } from "@components/icons";

import { SpaceTile } from "../planning/space-tile";
import type { TreeItem, TreeItemAction } from "./knowledge-tree-dialogs";

export const UNTITLED_DOC = "Untitled";

/** Right-click menu of a doc or a folder. */
export function KnowledgeItemMenu({
  item,
  onAction,
  children,
}: KnowledgeItemMenuProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <OpenMenuItems
          target={{
            href: knowledgeHref(item),
            label: item.name || UNTITLED_DOC,
            spaceColor: null,
          }}
        />
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => onAction({ kind: "rename", item })}>
          <Pencil className="size-4" aria-hidden />
          Rename
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => onAction({ kind: "move", item })}>
          <FolderInput className="size-4" aria-hidden />
          Move to…
        </ContextMenuItem>
        <ContextMenuItem
          className="text-destructive"
          onSelect={() => onAction({ kind: "delete", item })}
        >
          <Trash2 className="size-4" aria-hidden />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function KnowledgeSpaceTile({ space, size }: KnowledgeSpaceTileProps) {
  return (
    <SpaceTile color={space.color} size={size}>
      {space.isInbox ? <InboxIcon size={Math.round(size * 0.6)} /> : null}
    </SpaceTile>
  );
}

/** Where the research of a doc lives; opens outside of Todex. */
export function ResearchLink({ research, className }: ResearchLinkProps) {
  return (
    <a
      href={research.url}
      target="_blank"
      rel="noreferrer"
      title={research.url}
      className={cn(
        "relative z-10 inline-flex min-w-0 items-center gap-1.5 text-[#c9b8f5] hover:underline",
        className,
      )}
    >
      <SparkleIcon size={12} className="shrink-0" />
      <span className="truncate">{research.name}</span>
    </a>
  );
}

export function knowledgeHref(item: Pick<TreeItem, "kind" | "id">): string {
  return item.kind === "folder"
    ? `/knowledge/folder/${item.id}`
    : `/knowledge/${item.id}`;
}

export function taskCountLabel(count: number): string {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

/** "12 Dec", or "Nov 2025" for another year. */
export function formatUpdated(iso: string): string {
  const date = new Date(iso);
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-GB", {
    month: "short",
    ...(isThisYear ? { day: "numeric" } : { year: "numeric" }),
  });
}

interface KnowledgeItemMenuProps {
  item: TreeItem;
  onAction: (action: TreeItemAction) => void;
  children: ReactElement;
}

interface KnowledgeSpaceTileProps {
  space: Space;
  size: number;
}

interface ResearchLinkProps {
  research: NonNullable<DocSummary["research"]>;
  className?: string;
}
