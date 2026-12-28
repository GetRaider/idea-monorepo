"use client";

import { useQuery } from "@tanstack/react-query";
import { formatEstimation } from "@repo/api/todex";
import type { Space, SpaceFolder } from "@repo/api/todex";

import { Button } from "@components/ui";
import { FolderIcon, TrashIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import {
  dailyMinutes,
  DISTRIBUTION_QUERY_KEY,
} from "../calendar/time-distribution-helpers";
import { useSpaceDialogs } from "../planning/space-dialogs";
import { SpaceTile } from "../planning/space-tile";
import { useTasks } from "../planning/tasks-provider";
import {
  SettingsAddRow,
  SettingsGroup,
  SettingsMessage,
  SettingsRow,
} from "./settings.ui";

export function SpacesSettings() {
  const {
    state: { boards, folders },
    meta: { isLoading },
  } = useTasks();
  const dialogs = useSpaceDialogs();
  const distributionQuery = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
  });
  const spaces = boards.filter((space) => !space.isInbox);

  function dailyTime(space: Space): string | null {
    const allocations = distributionQuery.data?.spaces.find(
      (item) => item.spaceId === space.id,
    )?.allocations;
    if (!allocations) return null;
    const minutes = dailyMinutes(allocations);
    if (minutes === null) return "Time differs per weekday";
    return minutes > 0 ? `${formatEstimation(minutes)} a day` : null;
  }

  return (
    <>
      <SettingsGroup title="Spaces">
        {isLoading ? <SettingsMessage>Loading…</SettingsMessage> : null}
        {spaces.map((space) => (
          <SettingsRow
            key={space.id}
            icon={<SpaceTile space={space} size={18} />}
            label={space.name}
            description={[folderLabel(space, folders), dailyTime(space)]
              .filter(Boolean)
              .join(" · ")}
          >
            <EditAndDelete
              name={space.name}
              onEdit={() => dialogs.openEditSpace(space)}
              onDelete={() => dialogs.openDeleteSpace(space)}
            />
          </SettingsRow>
        ))}
        <SettingsAddRow onClick={() => dialogs.openCreateSpace()}>
          New Space
        </SettingsAddRow>
      </SettingsGroup>
      <SettingsGroup
        title="Folders"
        note="Inbox is built in and can’t be renamed or deleted."
      >
        {folders.map((folder) => (
          <SettingsRow
            key={folder.id}
            icon={<FolderIcon size={15} />}
            label={folder.name}
            description={
              spaces
                .filter((space) => space.folderId === folder.id)
                .map((space) => space.name)
                .join(", ") || "Empty"
            }
          >
            <EditAndDelete
              name={`folder ${folder.name}`}
              onEdit={() => dialogs.openEditFolder(folder)}
              onDelete={() => dialogs.openDeleteFolder(folder)}
            />
          </SettingsRow>
        ))}
        <SettingsAddRow onClick={dialogs.openCreateFolder}>
          New folder
        </SettingsAddRow>
      </SettingsGroup>
    </>
  );
}

function EditAndDelete({ name, onEdit, onDelete }: EditAndDeleteProps) {
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        aria-label={`Edit ${name}`}
        onClick={onEdit}
      >
        Edit
      </Button>
      <button
        type="button"
        aria-label={`Delete ${name}`}
        className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-white/5 hover:text-[#f0a0a0]"
        onClick={onDelete}
      >
        <TrashIcon size={14} />
      </button>
    </>
  );
}

function folderLabel(space: Space, folders: SpaceFolder[]): string {
  const folder = folders.find((item) => item.id === space.folderId);
  return folder ? `Folder: ${folder.name}` : "No folder";
}

interface EditAndDeleteProps {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}
