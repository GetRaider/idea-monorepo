"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Space, SpaceFolder } from "@repo/api/todex";
import {
  ConfirmDangerBtn,
  ConfirmDialog,
  Dialog,
  DialogActions,
  DialogCancelButton,
  useDialogClose,
} from "@repo/ui";

import { todexClient } from "@lib/todex-client";

import { FolderFormDialog } from "./folder-form-dialog";
import { SpaceFormDialog, spaceInputClassName } from "./space-form-dialog";
import { useTasks } from "./tasks-provider";

const SpaceDialogsContext = createContext<SpaceDialogsContextValue | null>(
  null,
);

export function SpaceDialogsProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<SpaceDialog>(null);

  return (
    <SpaceDialogsContext.Provider
      value={{
        openCreateSpace: (folderId = null) =>
          setDialog({ kind: "createSpace", folderId }),
        openEditSpace: (space) => setDialog({ kind: "editSpace", space }),
        openDeleteSpace: (space) => setDialog({ kind: "deleteSpace", space }),
        openCreateFolder: () => setDialog({ kind: "createFolder" }),
        openEditFolder: (folder) => setDialog({ kind: "editFolder", folder }),
        openDeleteFolder: (folder) =>
          setDialog({ kind: "deleteFolder", folder }),
      }}
    >
      {children}
      <SpaceDialogsHost dialog={dialog} onClose={() => setDialog(null)} />
    </SpaceDialogsContext.Provider>
  );
}

export function useSpaceDialogs() {
  const value = use(SpaceDialogsContext);
  if (!value) {
    throw new Error("useSpaceDialogs must be used within SpaceDialogsProvider");
  }
  return value;
}

function SpaceDialogsHost({ dialog, onClose }: SpaceDialogsHostProps) {
  const {
    actions: { removeFolder },
  } = useTasks();

  switch (dialog?.kind) {
    case "createSpace":
      return <SpaceFormDialog folderId={dialog.folderId} onClose={onClose} />;
    case "editSpace":
      return <SpaceFormDialog space={dialog.space} onClose={onClose} />;
    case "deleteSpace":
      return <DeleteSpaceDialog space={dialog.space} onClose={onClose} />;
    case "createFolder":
      return <FolderFormDialog onClose={onClose} />;
    case "editFolder":
      return <FolderFormDialog folder={dialog.folder} onClose={onClose} />;
    case "deleteFolder":
      return (
        <ConfirmDialog
          title={`Delete folder ${dialog.folder.name}?`}
          description="The Spaces inside move out of the folder. Nothing else is deleted."
          confirmLabel="Delete folder"
          onClose={onClose}
          onConfirm={() => removeFolder(dialog.folder.id)}
        />
      );
    default:
      return null;
  }
}

function DeleteSpaceDialog({ space, onClose }: DeleteSpaceDialogProps) {
  return (
    <Dialog title={`Delete ${space.name}?`} maxWidth={460} onClose={onClose}>
      <DeleteSpaceForm space={space} />
    </Dialog>
  );
}

function DeleteSpaceForm({ space }: { space: Space }) {
  const {
    actions: { removeBoard },
  } = useTasks();
  const close = useDialogClose();
  const [typedName, setTypedName] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const { data: preview, isError } = useQuery({
    queryKey: ["space-deletion", space.id],
    queryFn: () => todexClient.spaces.deletionPreview(space.id),
    staleTime: 0,
  });
  const sessionCount = preview?.sessionCount ?? 0;

  if (sessionCount > 0) {
    return (
      <>
        <p className="text-[13px] leading-relaxed text-[#cfcfd3]">
          {space.name} has {sessionCount} execution{" "}
          {sessionCount === 1 ? "session" : "sessions"}. Delete them in
          Execution first, then the Space.
        </p>
        <DialogActions>
          <DialogCancelButton>Close</DialogCancelButton>
        </DialogActions>
      </>
    );
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (typedName !== space.name) return;
        setIsDeleting(true);
        removeBoard(space.id).then(close, () => setIsDeleting(false));
      }}
    >
      <p className="text-[13px] leading-relaxed text-[#cfcfd3]">
        {isError
          ? "This deletes the Space with its tasks, epics, docs and goals."
          : preview
            ? `This deletes the Space with its ${counted(preview.tasks, "task")}, ${counted(preview.epics, "epic")}, ${counted(preview.documents, "doc")} and ${counted(preview.goals, "goal")}.`
            : "Counting what is in this Space…"}{" "}
        Counters, events and templates stay and lose the Space. This can’t be
        undone.
      </p>
      <label className="flex flex-col gap-1.5 text-xs font-medium text-muted-foreground">
        <span>
          Type <b className="text-foreground">{space.name}</b> to confirm
        </span>
        <input
          autoFocus
          value={typedName}
          className={spaceInputClassName}
          onChange={(event) => setTypedName(event.target.value)}
        />
      </label>
      <DialogActions className="mt-2">
        <DialogCancelButton />
        <ConfirmDangerBtn
          type="submit"
          pending={isDeleting}
          disabled={typedName !== space.name || (!preview && !isError)}
        >
          Delete Space
        </ConfirmDangerBtn>
      </DialogActions>
    </form>
  );
}

function counted(count: number, noun: string) {
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

type SpaceDialog =
  | { kind: "createSpace"; folderId: string | null }
  | { kind: "editSpace" | "deleteSpace"; space: Space }
  | { kind: "createFolder" }
  | { kind: "editFolder" | "deleteFolder"; folder: SpaceFolder }
  | null;

interface SpaceDialogsContextValue {
  /** `folderId`: the folder it starts in. */
  openCreateSpace: (folderId?: string | null) => void;
  openEditSpace: (space: Space) => void;
  openDeleteSpace: (space: Space) => void;
  openCreateFolder: () => void;
  openEditFolder: (folder: SpaceFolder) => void;
  openDeleteFolder: (folder: SpaceFolder) => void;
}

interface SpaceDialogsHostProps {
  dialog: SpaceDialog;
  onClose: () => void;
}

interface DeleteSpaceDialogProps {
  space: Space;
  onClose: () => void;
}
