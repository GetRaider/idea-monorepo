"use client";

import { Fragment, useRef } from "react";
import { TaskStatus } from "@repo/api/todex";
import type { Space } from "@repo/api/todex";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import {
  Checkbox,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { InboxIcon, LayersIcon, SearchIcon } from "@components/icons";
import { NewButton } from "@components/new-button";
import { SpaceSwatch } from "@components/space-swatch";
import { staleContentClassName } from "@lib/stale-content";
import { pageCanvasClassName, pageTitleClassName } from "@/components/shell";

import {
  SubtaskDraftInput,
  SubtaskTreeProvider,
  useSubtaskTree,
} from "./subtask-draft";
import { TaskTitleInput } from "./task-board.ui";
import { TaskBulkBar, TaskBulkBarSpacer } from "./task-bulk-bar";
import {
  TaskDateChips,
  TaskEstimateChip,
  TaskPriorityChip,
  TaskRepeatLabel,
} from "./task-chips";
import { TaskContextMenu } from "./task-context-menu";
import {
  openInboxTasks,
  statusAfterDoneToggle,
  type NestedTask,
} from "./task-helpers";
import { SpaceTile } from "./space-tile";
import { TaskCard } from "./task-section.ui";
import { TaskQuickAdd } from "./task-quick-add";
import { useTasks } from "./tasks-provider";
import { useBulkTasks } from "./use-bulk-tasks";
import { useTaskItem } from "./use-task-item";
import { useTaskShortcuts } from "./use-task-shortcuts";

/** Tasks without a Space: do them here, or move each one with a click. */
export function InboxList({ space }: InboxListProps) {
  const {
    state: { groups, boards, search },
    actions: { createTask, clearTaskSelection },
    meta: { createInputRef, isTasksStale },
  } = useTasks();
  const surfaceRef = useRef<HTMLElement>(null);
  const subtaskTree = useSubtaskTree();
  useTaskShortcuts(surfaceRef, subtaskTree.startSubtask);
  const inboxTasks = openInboxTasks(groups);
  const targetSpaces = boards.filter((board) => !board.isInbox);
  const query = search.trim();

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <section
        ref={surfaceRef}
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col overflow-auto",
          pageCanvasClassName,
          isTasksStale && staleContentClassName,
        )}
      >
        <header className="mb-6 flex shrink-0 items-center gap-3">
          <SpaceTile space={space} size={30} />
          <h1 className={cn(pageTitleClassName, "shrink-0")}>{space.name}</h1>
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            Tasks without a Space. Do them here or move each one to its Space.
          </p>
          <div className="-my-[5px] shrink-0">
            <NewButton onClick={() => createInputRef.current?.focus()}>
              New task
            </NewButton>
          </div>
        </header>
        <TaskQuickAdd
          target={space.name}
          layout="card"
          inputRef={createInputRef}
          onCreate={({ summary, ...draft }) =>
            createTask(summary, null, { ...draft, spaceId: space.id })
          }
        />
        <div
          data-task-surface=""
          className="mt-4 shrink-0"
          onClick={(event) => {
            if (event.target === event.currentTarget) clearTaskSelection();
          }}
        >
          <TaskCard
            label="To sort"
            header={
              <>
                <h2 className="text-[15px] font-semibold leading-none">
                  To sort
                </h2>
                <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
                  {inboxTasks.length}
                </span>
                {targetSpaces.length > 0 ? (
                  <span className="ml-auto truncate pl-3 text-[12.5px] text-muted-foreground">
                    Click a Space to move a task there
                  </span>
                ) : null}
              </>
            }
            contentClassName="divide-y divide-[#222226]"
          >
            <SubtaskTreeProvider tree={subtaskTree}>
              {inboxTasks.map((task) => (
                <Fragment key={task.id}>
                  <InboxRow task={task} targetSpaces={targetSpaces} />
                  <SubtaskDraftInput
                    parentTaskId={task.id}
                    className="min-h-11 pl-11 pr-4"
                  />
                </Fragment>
              ))}
            </SubtaskTreeProvider>
            {inboxTasks.length === 0 ? (
              <EmptyState
                size="lg"
                icon={query ? SearchIcon : InboxIcon}
                title={query ? "No matching tasks" : "Inbox is empty"}
                text={
                  query
                    ? `No tasks match “${query}”.`
                    : "Tasks without a Space land here until you sort them."
                }
              />
            ) : null}
          </TaskCard>
        </div>
        <TaskBulkBarSpacer />
      </section>
      <TaskBulkBar />
    </div>
  );
}

function InboxRow({ task, targetSpaces }: InboxRowProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  const { changeTasks } = useBulkTasks();
  const item = useTaskItem(task);

  function moveTo(target: Space) {
    void changeTasks(
      new Set([task.id]),
      { kind: "space", spaceId: target.id, spaceName: target.name },
      { reselect: false },
    );
  }

  return (
    <TaskContextMenu taskId={task.id}>
      <div
        data-task-id={task.id}
        aria-current={item.open || undefined}
        className={cn(
          "flex min-h-16 cursor-pointer items-center gap-3 px-4 [container-type:inline-size] hover:bg-white/[0.02] data-[state=open]:bg-surface",
          item.atCursor && "bg-[#17171a] shadow-[inset_2px_0_0_#e9e9ea]",
          item.open && "bg-surface shadow-[inset_2px_0_0_#e9e9ea]",
          item.selected && "bg-[#2a2a2f] hover:bg-[#2a2a2f]",
        )}
        {...item.pointerProps}
      >
        <Checkbox
          aria-label={`Complete ${task.taskKey}`}
          checked={task.status === TaskStatus.DONE}
          onClick={(event) => event.stopPropagation()}
          onCheckedChange={() =>
            updateTaskStatus(task.id, statusAfterDoneToggle(task.status))
          }
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-2">
          {item.renaming ? (
            <TaskTitleInput
              value={task.summary}
              draftRef={item.renameDraftRef}
              className="text-[13.5px] font-medium"
              onSave={item.rename}
              onClose={item.stopRename}
            />
          ) : (
            <span className="truncate text-[13.5px] font-medium">
              {task.summary}
            </span>
          )}
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-mono text-[11px] text-[#6f6f76]">
              {task.taskKey}
            </span>
            <TaskPriorityChip
              priority={task.priority}
              onSelect={item.setPriority}
            />
            <TaskEstimateChip
              estimation={task.estimation}
              onSelect={item.setEstimation}
            />
            <TaskDateChips
              task={task}
              onSchedule={item.setSchedule}
              onDueDate={item.setDueDate}
            />
            <TaskRepeatLabel task={task} />
          </span>
        </div>
        <MoveToSpace
          taskKey={task.taskKey}
          targetSpaces={targetSpaces}
          onMove={moveTo}
        />
      </div>
    </TaskContextMenu>
  );
}

/** One tile per Space; a menu lists them all when the tiles do not fit. */
function MoveToSpace({ taskKey, targetSpaces, onMove }: MoveToSpaceProps) {
  if (targetSpaces.length === 0) return null;
  const tiles = targetSpaces.slice(0, MAX_TILES);
  return (
    <div
      className="flex shrink-0 cursor-default items-center gap-1.5"
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <span className="mr-1 text-xs text-[#6f6f76] [@container_(max-width:640px)]:hidden">
        Move to
      </span>
      {tiles.map((target) => (
        <Tooltip key={target.id}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={`Move ${taskKey} to ${target.name}`}
              className={cn(
                moveButtonClassName,
                "[@container_(max-width:640px)]:hidden",
              )}
              onClick={() => onMove(target)}
            >
              <SpaceTile space={target} size={24} />
            </button>
          </TooltipTrigger>
          <TooltipContent>{target.name}</TooltipContent>
        </Tooltip>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Move ${taskKey} to a Space`}
            className={cn(
              moveButtonClassName,
              targetSpaces.length <= MAX_TILES &&
                "hidden [@container_(max-width:640px)]:grid",
            )}
          >
            <LayersIcon size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-80 w-52">
          {targetSpaces.map((target) => (
            <DropdownMenuItem key={target.id} onSelect={() => onMove(target)}>
              <SpaceSwatch color={target.color} />
              <span className="truncate">{target.name}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const MAX_TILES = 6;

const moveButtonClassName =
  "grid size-8 place-items-center rounded-[9px] border border-[#28282d] bg-[#16161a] outline-none hover:border-[#535359] hover:bg-[#232328] focus-visible:border-[#535359]";

interface InboxListProps {
  space: Space;
}

interface InboxRowProps {
  task: NestedTask;
  targetSpaces: Space[];
}

interface MoveToSpaceProps {
  taskKey: string;
  targetSpaces: Space[];
  onMove: (target: Space) => void;
}
