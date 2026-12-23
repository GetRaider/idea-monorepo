"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Epic } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger, Spinner } from "@repo/ui";

import { EmptyCard } from "@components/empty-state";
import {
  CloseIcon,
  EllipsisIcon,
  EpicIcon,
  TrashIcon,
} from "@components/icons";
import {
  Button,
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { spaceCrumb, usePageCrumbs } from "@/components/shell";
import type { TaskViewMode } from "@/helpers/panel-layout";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { EpicPage } from "./epic-page";
import { EpicPanel } from "./epic-panel";
import { PagerButton } from "./task-actions";
import { TaskFrame } from "./task-frame";
import { useTasks } from "./tasks-provider";
import { useEpicEditor } from "./use-epic-editor";

export function OpenedEpicView({
  spaceId,
  epicId,
  isLargeScreen,
  mode,
  panelWidth,
  onMode,
  onWidth,
}: OpenedEpicViewProps) {
  const {
    state: { boards },
    actions: { setSelectedTaskId },
  } = useTasks();
  const isDocked = isLargeScreen && mode === "docked";
  const epicQuery = useQuery({
    queryKey: ["epic", epicId],
    queryFn: () => todexClient.epics.get(epicId),
  });
  const space = boards.find((board) => board.id === spaceId);
  const epic = epicQuery.data?.epic;
  usePageCrumbs(
    space && epic
      ? [
          spaceCrumb(space),
          {
            label: "Planning",
            href: tasksUrlHelper.routing.buildBoardUrl(space.id),
          },
          { label: epic.name },
        ]
      : null,
  );
  const close = () => setSelectedTaskId(null);

  return (
    <TaskFrame
      docked={isDocked}
      state="open"
      width={panelWidth}
      onWidth={onWidth}
    >
      {epic ? (
        <OpenedEpic
          key={epic.id}
          epic={epic}
          docked={isDocked}
          onMode={isLargeScreen ? onMode : undefined}
          onClose={close}
        />
      ) : epicQuery.isError ? (
        <EmptyCard
          icon={EpicIcon}
          title="Could not load the epic"
          text="It may have been deleted, or the connection dropped."
        >
          <Button variant="secondary" onClick={close}>
            Close
          </Button>
        </EmptyCard>
      ) : (
        <Spinner delay={150} className="flex-1" />
      )}
    </TaskFrame>
  );
}

function OpenedEpic({ epic, docked, onMode, onClose }: OpenedEpicProps) {
  const {
    state: { boards },
  } = useTasks();
  const editor = useEpicEditor(epic);
  const space = boards.find((board) => board.id === epic.spaceId);
  const navigation = (
    <div className="flex items-center gap-0.5">
      <EpicMenu epic={epic} onDeleted={onClose} />
      <PagerButton label="Close epic" onClick={onClose}>
        <CloseIcon size={14} />
      </PagerButton>
    </div>
  );
  if (docked && onMode) {
    return (
      <EpicPanel
        editor={editor}
        space={space}
        navigation={navigation}
        onMode={onMode}
      />
    );
  }
  return (
    <EpicPage
      editor={editor}
      space={space}
      navigation={navigation}
      onMode={onMode}
    />
  );
}

function EpicMenu({ epic, onDeleted }: EpicMenuProps) {
  const queryClient = useQueryClient();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  async function deleteEpic() {
    try {
      await todexClient.epics.remove(epic.id);
    } catch {
      toast.error("Could not delete the epic");
      return;
    }
    onDeleted();
    void queryClient.invalidateQueries({ queryKey: ["epics"] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Epic actions"
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <EllipsisIcon size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem danger onSelect={() => setIsDeleteOpen(true)}>
            <TrashIcon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleteOpen ? (
        <ConfirmDialog
          title="Delete epic"
          description={`Delete "${epic.name}"? Its tasks stay in the Space.`}
          confirmLabel="Delete"
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={deleteEpic}
        />
      ) : null}
    </>
  );
}

interface OpenedEpicViewProps {
  spaceId: string;
  epicId: string;
  isLargeScreen: boolean;
  mode: TaskViewMode;
  panelWidth: number;
  onMode: (mode: TaskViewMode) => void;
  onWidth: (width: number) => void;
}

interface OpenedEpicProps {
  epic: Epic;
  docked: boolean;
  /** Left out on small screens, where an epic always opens Full. */
  onMode?: (mode: TaskViewMode) => void;
  onClose: () => void;
}

interface EpicMenuProps {
  epic: Epic;
  onDeleted: () => void;
}
