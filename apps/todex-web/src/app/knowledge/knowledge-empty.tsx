"use client";

import type { Space } from "@repo/api/todex";

import { useOpenCreateMenu } from "@components/create-menu";
import { EmptyCard } from "@components/empty-state";
import { FolderIcon, KnowledgeIcon } from "@components/icons";
import { Button } from "@components/ui";

import { useDocs } from "./docs-provider";

/** Stands in for the list or the tree; without a Space, New doc asks for one. */
export function KnowledgeEmpty({ space, folderId }: KnowledgeEmptyProps) {
  const openCreateMenu = useOpenCreateMenu();
  const {
    state: { creatingDoc },
    actions: { createDoc },
  } = useDocs();
  return (
    <EmptyCard
      icon={folderId ? FolderIcon : KnowledgeIcon}
      title={folderId ? "This folder is empty" : "No docs yet"}
      text={
        folderId
          ? "Add a doc here, or move one in from the tree."
          : space
            ? "Keep briefs, notes and research next to the tasks they belong to."
            : "Notes, research and specs live here, next to the tasks and goals that use them."
      }
    >
      <Button
        loading={creatingDoc}
        onClick={() =>
          space
            ? void createDoc({ spaceId: space.id, folderId })
            : openCreateMenu({ kind: "doc" })
        }
      >
        New doc
      </Button>
    </EmptyCard>
  );
}

interface KnowledgeEmptyProps {
  space?: Space;
  folderId: string | null;
}
