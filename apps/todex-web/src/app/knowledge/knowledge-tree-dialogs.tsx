"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@repo/ui";

import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogActions,
  DialogCancelButton,
  TextField,
} from "@components/ui";
import { todexClient } from "@lib/todex-client";

import { useDocs } from "./docs-provider";
import { moveDestinations, type MoveDestination } from "./knowledge-tree";

export function RenameDialog({ item, onClose }: TreeItemDialogProps) {
  const {
    actions: { changeTree },
  } = useDocs();
  const [name, setName] = useState(item.name);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    setPending(true);
    try {
      await changeTree(
        item.kind === "folder"
          ? { kind: "folder", id: item.id, body: { name: next } }
          : { kind: "doc", id: item.id, body: { title: next } },
      );
      onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog title="Rename" onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <TextField
          autoFocus
          aria-label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <DialogActions>
          <DialogCancelButton />
          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={!name.trim()}
          >
            Rename
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function MoveDialog({ item, onClose }: TreeItemDialogProps) {
  const {
    state: { spaces, folders },
    actions: { changeTree },
  } = useDocs();
  const [pending, setPending] = useState(false);
  const destinations = moveDestinations({ spaces, folders, item });

  const move = async (destination: MoveDestination) => {
    setPending(true);
    try {
      await changeTree(moveChange(item, destination));
      onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog title={`Move "${item.name}" to…`} onClose={onClose}>
      <ul className="max-h-80 overflow-auto" aria-busy={pending}>
        {destinations.map((destination) => (
          <li key={`${destination.spaceId}-${destination.folderId ?? "root"}`}>
            <button
              type="button"
              disabled={pending}
              className={cn(
                "w-full truncate rounded-md px-2 py-1.5 text-left text-sm hover:bg-surface",
                destination.depth === 0 && "font-medium",
              )}
              style={{ paddingLeft: 8 + destination.depth * 16 }}
              onClick={() => void move(destination)}
            >
              {destination.label}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function DeleteItemDialog({ item, onClose }: TreeItemDialogProps) {
  const {
    actions: { deleteFolder, changeTree },
  } = useDocs();
  const preview = useQuery({
    queryKey: ["doc-folder-delete-preview", item.id],
    queryFn: () => todexClient.docFolders.deletePreview(item.id),
    enabled: item.kind === "folder",
  });

  if (item.kind === "doc") {
    return (
      <ConfirmDialog
        title="Delete doc"
        description={`Delete "${item.name}"? Its databases and their docs go too. This can't be undone.`}
        confirmLabel="Delete"
        onClose={onClose}
        onConfirm={() => changeTree({ kind: "doc", id: item.id, body: null })}
      />
    );
  }

  return (
    <ConfirmDialog
      title="Delete folder"
      description={deleteFolderDescription(item.name, preview.data)}
      confirmLabel="Delete"
      onClose={onClose}
      onConfirm={() => deleteFolder(item.id)}
    />
  );
}

/** The change that puts `item` at `destination`; a folder without a parent lands at the Space root. */
export function moveChange(
  item: TreeItem,
  destination: Pick<MoveDestination, "spaceId" | "folderId">,
) {
  if (item.kind === "doc") {
    return {
      kind: "doc" as const,
      id: item.id,
      body: { spaceId: destination.spaceId, folderId: destination.folderId },
    };
  }
  return {
    kind: "folder" as const,
    id: item.id,
    body: destination.folderId
      ? { parentId: destination.folderId }
      : { spaceId: destination.spaceId, parentId: null },
  };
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

export interface TreeItem {
  kind: "folder" | "doc";
  id: string;
  name: string;
}

export interface TreeItemAction {
  kind: "rename" | "move" | "delete";
  item: TreeItem;
}

interface TreeItemDialogProps {
  item: TreeItem;
  onClose: () => void;
}
