"use client";

import type { CSSProperties } from "react";
import { TaskStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { ChevronIcon } from "@components/icons";

import type { BoardDropData } from "./task-board-dnd";
import { BoardDropZone, DraggableTask, TaskTitleInput } from "./task-board.ui";
import { useSubtasksOf } from "./subtask-draft";
import { TaskLock } from "./task-blocked";
import {
  TaskDateChips,
  TaskEstimateChip,
  TaskPriorityChip,
  TaskRepeatLabel,
  TaskStageLabel,
} from "./task-chips";
import { TaskContextMenu } from "./task-context-menu";
import { statusAfterDoneToggle, type NestedTask } from "./task-helpers";
import { useTasks } from "./tasks-provider";
import { useTaskItem } from "./use-task-item";

export function TaskRow({
  node,
  spaceName,
  depth = 0,
  drop,
  spaceId,
}: TaskRowProps) {
  const {
    state: { selectedTaskIds },
    actions: { updateTaskStatus },
  } = useTasks();
  const subtasks = useSubtasksOf(node.id);
  const item = useTaskItem(node);
  const showsSelect = selectedTaskIds.size > 0 || item.atCursor;

  const row = (
    <TaskContextMenu taskId={node.id}>
      <div
        data-task-id={node.id}
        aria-current={item.open || undefined}
        className={cn(
          "group relative flex min-h-11 cursor-pointer [container-type:inline-size] items-center gap-2.5 border-b border-[#222226] pl-[var(--row-indent)] pr-4 text-[13.5px] transition-[background-color,box-shadow] duration-base ease-out-soft hover:bg-white/[0.02] data-[state=open]:bg-surface",
          item.atCursor && "bg-[#17171a] shadow-[inset_2px_0_0_#e9e9ea]",
          item.open && "bg-surface shadow-[inset_2px_0_0_#e9e9ea]",
          item.selected && "bg-[#2a2a2f] hover:bg-[#2a2a2f]",
        )}
        style={{ "--row-indent": `${depth * 20 + 14}px` } as CSSProperties}
        {...item.pointerProps}
      >
        {node.children.length > 0 ? (
          <button
            type="button"
            aria-expanded={subtasks.expanded}
            aria-label={
              subtasks.expanded ? "Collapse subtasks" : "Expand subtasks"
            }
            data-no-dnd=""
            className="absolute left-[calc(var(--row-indent)-14px)] top-1/2 flex h-4 w-3.5 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              subtasks.toggleExpanded();
            }}
          >
            <ChevronIcon
              size={12}
              className={cn(
                "transition-transform duration-base ease-out-soft motion-reduce:transition-none",
                subtasks.expanded && "rotate-90",
              )}
            />
          </button>
        ) : null}
        {/* The key gives its place to the select checkbox, so rows start at the "+". */}
        <span className="relative flex min-w-4 shrink-0 items-center">
          <Checkbox
            data-no-dnd=""
            aria-label={`Select ${node.taskKey}`}
            className={cn(
              "peer absolute left-0 rounded-full opacity-0 focus-visible:opacity-100 group-hover:opacity-100",
              showsSelect && "opacity-100",
            )}
            checked={item.selected}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
            onCheckedChange={item.toggleSelected}
          />
          <span
            className={cn(
              "font-mono text-[11px] text-[#6f6f76] group-hover:opacity-0 peer-focus-visible:opacity-0",
              showsSelect && "opacity-0",
            )}
          >
            {node.taskKey}
          </span>
        </span>
        <Checkbox
          data-no-dnd=""
          aria-label={`Complete ${node.taskKey}`}
          checked={node.status === TaskStatus.DONE}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
          onCheckedChange={() =>
            updateTaskStatus(node.id, statusAfterDoneToggle(node.status))
          }
        />
        <span className="flex min-w-0 flex-1 items-center gap-x-2 gap-y-1 py-1.5 [@container_(max-width:640px)]:flex-wrap">
          {item.renaming ? (
            <TaskTitleInput
              value={node.summary}
              draftRef={item.renameDraftRef}
              className="flex-1 font-medium [@container_(max-width:640px)]:basis-full"
              onSave={item.rename}
              onClose={item.stopRename}
              onAddSubtask={subtasks.startSubtask}
            />
          ) : (
            <span
              className={cn(
                "min-w-0 truncate font-medium [@container_(max-width:640px)]:basis-full",
                node.status === TaskStatus.DONE && "text-muted-foreground",
                node.status === TaskStatus.CANCELLED &&
                  "text-muted-foreground line-through",
              )}
            >
              <TaskLock taskId={node.id} />
              {node.summary}
            </span>
          )}
          <TaskDateChips
            task={node}
            onSchedule={item.setSchedule}
            onDueDate={item.setDueDate}
          />
          <TaskStageLabel task={node} />
          <TaskRepeatLabel task={node} />
        </span>
        {depth === 0 ? (
          <button
            type="button"
            aria-label="Add subtask"
            data-no-dnd=""
            className="shrink-0 rounded-md px-1.5 text-xs text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 [@container_(max-width:640px)]:hidden"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              subtasks.startSubtask();
            }}
          >
            +
          </button>
        ) : null}
        {spaceName ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {spaceName}
          </span>
        ) : null}
        <span className="flex w-[84px] shrink-0">
          <TaskPriorityChip
            priority={node.priority}
            onSelect={item.setPriority}
          />
        </span>
        <span className="flex w-[72px] shrink-0 justify-end">
          <TaskEstimateChip
            estimation={node.estimation}
            onSelect={item.setEstimation}
          />
        </span>
      </div>
    </TaskContextMenu>
  );
  if (depth > 0) return row;
  const draggable = <DraggableTask taskId={node.id}>{row}</DraggableTask>;
  if (!drop) return draggable;
  return (
    <BoardDropZone
      kind="row"
      status={drop.status}
      combined={drop.combined}
      index={null}
      taskId={node.id}
      spaceId={spaceId}
    >
      {draggable}
    </BoardDropZone>
  );
}

interface TaskRowProps {
  node: NestedTask;
  spaceName?: string;
  depth?: number;
  /** Lets a drop on this row change only the status. */
  drop?: Pick<BoardDropData, "status" | "combined">;
  spaceId?: string;
}
