"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { SpaceFolder } from "@repo/api/todex";
import { useDialogClose } from "@repo/ui";

import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogCancelButton,
} from "@components/ui";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { SpaceTile } from "./space-tile";
import { useTasks } from "./tasks-provider";

/** Creates a folder, or edits `folder`, together with the Spaces in it. */
export function FolderFormDialog({ folder, onClose }: FolderFormDialogProps) {
  return (
    <Dialog
      title={folder ? "Edit folder" : "New folder"}
      maxWidth={460}
      onClose={onClose}
    >
      <FolderForm folder={folder} />
    </Dialog>
  );
}

function FolderForm({ folder }: { folder: SpaceFolder | undefined }) {
  const {
    state: { boards, folders },
  } = useTasks();
  const queryClient = useQueryClient();
  const close = useDialogClose();
  const spaces = boards.filter((space) => !space.isInbox);
  const [name, setName] = useState(folder?.name ?? "");
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        folder
          ? spaces
              .filter((space) => space.folderId === folder.id)
              .map((space) => space.id)
          : [],
      ),
  );
  const [isSaving, setIsSaving] = useState(false);

  function toggle(spaceId: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(spaceId)) next.add(spaceId);
      return next;
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) return;
    setIsSaving(true);
    try {
      const saved = folder
        ? await todexClient.spaceFolders.update(folder.id, { name: nextName })
        : await todexClient.spaceFolders.create({ name: nextName });
      for (const space of spaces) {
        const isInside = folder ? space.folderId === folder.id : false;
        if (picked.has(space.id) === isInside) continue;
        await todexClient.spaces.update(space.id, {
          folderId: isInside ? null : saved.id,
        });
      }
      toast.success(`Folder "${saved.name}" ${folder ? "saved" : "created"}`);
    } catch {
      toast.error("Could not save the whole folder");
    }
    await Promise.all(
      [["space-folders"], ["boards"]].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
    close();
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => void submit(event)}
    >
      <input
        autoFocus
        aria-label="Folder name"
        placeholder="Folder name, e.g. Work"
        maxLength={200}
        value={name}
        className="w-full bg-transparent text-lg font-semibold outline-none placeholder:text-[#5b5b62]"
        onChange={(event) => setName(event.target.value)}
      />
      {spaces.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-1.5">
          <legend className="mb-1.5 text-xs font-medium text-muted-foreground">
            Spaces in this folder
          </legend>
          <div className="flex max-h-[200px] flex-col gap-0.5 overflow-auto rounded-[10px] border border-[#26262b] bg-[#0b0b0d] p-1">
            {spaces.map((space) => {
              const other = folders.find(
                (item) => item.id === space.folderId && item.id !== folder?.id,
              );
              return (
                <label
                  key={space.id}
                  className="flex min-h-8 cursor-pointer items-center gap-2.5 rounded-[7px] px-2 text-[13px] hover:bg-[#1c1c20]"
                >
                  <Checkbox
                    checked={picked.has(space.id)}
                    onCheckedChange={() => toggle(space.id)}
                  />
                  <SpaceTile space={space} size={18} />
                  <span className="min-w-0 flex-1 truncate">{space.name}</span>
                  {other ? (
                    <span className="shrink-0 text-xs text-[#6f6f76]">
                      in {other.name}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
          <p className="text-[11.5px] text-[#6f6f76]">
            A Space lives in one folder. Folders only group the sidebar.
          </p>
        </fieldset>
      ) : null}
      <DialogActions className="mt-2">
        <DialogCancelButton />
        <Button type="submit" loading={isSaving} disabled={!name.trim()}>
          {folder ? "Save" : "Create folder"}
        </Button>
      </DialogActions>
    </form>
  );
}

interface FolderFormDialogProps {
  folder?: SpaceFolder;
  onClose: () => void;
}
