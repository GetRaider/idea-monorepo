"use client";

import { useState } from "react";
import type { Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ListSkeleton } from "@components/list-skeleton";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { useDocs } from "./docs-provider";
import { KnowledgeList } from "./knowledge-list";
import {
  DeleteItemDialog,
  MoveDialog,
  RenameDialog,
  type TreeItemAction,
} from "./knowledge-tree-dialogs";
import { KnowledgeTree } from "./knowledge-tree-view";

/** The docs of every Space, of one Space or of one folder, in the chosen view. */
export function KnowledgeDocs({ space, folderId = null }: KnowledgeDocsProps) {
  const {
    state: { view, isLoading, isError },
  } = useDocs();
  const [action, setAction] = useState<TreeItemAction | null>(null);
  const gate = useSkeletonGate(isLoading);
  const close = () => setAction(null);

  if (gate.hold) return <div className="flex-1" />;
  if (gate.showSkeleton) return <ListSkeleton rows={8} />;

  if (isError) {
    return (
      <p className="text-sm text-muted-foreground">Docs are unavailable.</p>
    );
  }

  const Docs = view === "tree" ? KnowledgeTree : KnowledgeList;
  return (
    <div className={cn("shrink-0", gate.contentClassName)}>
      <Docs space={space} folderId={folderId} onAction={setAction} />
      {action?.kind === "rename" ? (
        <RenameDialog item={action.item} onClose={close} />
      ) : null}
      {action?.kind === "move" ? (
        <MoveDialog item={action.item} onClose={close} />
      ) : null}
      {action?.kind === "delete" ? (
        <DeleteItemDialog item={action.item} onClose={close} />
      ) : null}
    </div>
  );
}

interface KnowledgeDocsProps {
  /** Every Space when missing. */
  space?: Space;
  folderId?: string | null;
}
