"use client";

import { TaskStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";
import {
  DraggableTask,
  StatusMenu,
  TaskProgressBar,
  TaskTitleInput,
} from "./task-board.ui";
import { SubtaskDraftInput, useSubtasksOf } from "./subtask-draft";
import { TaskLock } from "./task-blocked";
import {
  TaskDateChips,
  TaskEstimateChip,
  TaskPriorityChip,
  TaskRepeatLabel,
  TaskStageLabel,
} from "./task-chips";
import { TaskContextMenu } from "./task-context-menu";
import {
  statusAfterDoneToggle,
  taskChecklistProgress,
  type NestedTask,
} from "./task-helpers";
import { CompactLinesContext } from "./task-section.ui";
import { LinkedTaskLine, SubtasksToggle } from "./task-subtasks";
import { useTasks } from "./tasks-provider";
import { useTaskItem } from "./use-task-item";

export function TaskCard({ node, spaceName, showStatus }: TaskCardProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  const item = useTaskItem(node);
  const { startSubtask, expanded, toggleExpanded } = useSubtasksOf(node.id);
  const progress = taskChecklistProgress({
    acceptanceCriteria: node.acceptanceCriteria,
    subtasks: node.children,
  });

  return (
    <DraggableTask taskId={node.id}>
      <TaskContextMenu taskId={node.id}>
        <div
          data-task-id={node.id}
          aria-current={item.open || undefined}
          className={cn(
            "flex w-full cursor-pointer flex-col gap-2.5 rounded-[10px] border border-[#222226] bg-gradient-to-b from-[#17171a] to-[#141416] p-3 text-left shadow-sm ring-1 ring-inset ring-transparent transition-[border-color,box-shadow] duration-base ease-out-soft hover:border-[#34343a] data-[state=open]:border-[#5c5c64]",
            item.atCursor && "ring-[#5c5c64]",
            item.open && "border-[#5c5c64] ring-[#5c5c64]",
            item.selected && "border-[#8a8a92] ring-[#8a8a92]",
          )}
          {...item.pointerProps}
        >
          <div className="flex items-start gap-2">
            <Checkbox
              data-no-dnd=""
              aria-label={`Complete ${node.taskKey}`}
              className="mt-0.5"
              checked={node.status === TaskStatus.DONE}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              onCheckedChange={() =>
                updateTaskStatus(node.id, statusAfterDoneToggle(node.status))
              }
            />
            {item.renaming ? (
              <TaskTitleInput
                value={node.summary}
                draftRef={item.renameDraftRef}
                className="flex-1 text-[13.5px] font-medium"
                onSave={item.rename}
                onClose={item.stopRename}
                onAddSubtask={startSubtask}
              />
            ) : (
              <span
                className={cn(
                  "line-clamp-3 min-w-0 flex-1 break-words text-[13.5px] font-medium leading-[1.4]",
                  node.status === TaskStatus.DONE && "text-muted-foreground",
                  node.status === TaskStatus.CANCELLED &&
                    "text-muted-foreground line-through",
                )}
              >
                <span className="mr-1.5 inline-block text-[11px] tabular-nums text-[#6f6f76]">
                  {node.taskKey}
                </span>
                <TaskLock taskId={node.id} />
                {node.summary}
              </span>
            )}
          </div>
          <TaskProgressBar
            done={progress.done}
            total={progress.total}
            className="text-xs text-muted-foreground"
          />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <TaskPriorityChip
              priority={node.priority}
              onSelect={item.setPriority}
            />
            {showStatus ? (
              <StatusMenu
                status={node.status}
                onSelect={(status) => updateTaskStatus(node.id, status)}
              />
            ) : null}
            <TaskStageLabel task={node} />
            {spaceName ? (
              <span className="truncate text-xs text-muted-foreground">
                {spaceName}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <TaskDateChips
              task={node}
              onSchedule={item.setSchedule}
              onDueDate={item.setDueDate}
            />
            <TaskEstimateChip
              estimation={node.estimation}
              onSelect={item.setEstimation}
            />
            <TaskRepeatLabel task={node} />
            {node.children.length > 0 ? (
              <SubtasksToggle
                expanded={expanded}
                subtasks={node.children}
                onToggle={toggleExpanded}
              />
            ) : null}
          </div>
          {expanded && node.children.length > 0 ? (
            <div
              data-no-dnd=""
              className="animate-in cursor-default border-t border-[#222226] pt-1.5 fade-in slide-in-from-top-1 duration-base ease-out-soft"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              onDoubleClick={(event) => event.stopPropagation()}
            >
              <CompactLinesContext.Provider value>
                {node.children.map((subtask) => (
                  <LinkedTaskLine key={subtask.id} task={subtask} />
                ))}
              </CompactLinesContext.Provider>
            </div>
          ) : null}
          <SubtaskDraftInput
            parentTaskId={node.id}
            className="-mx-3 -mb-1 border-t border-[#222226] px-3 pt-2.5"
          />
        </div>
      </TaskContextMenu>
    </DraggableTask>
  );
}

interface TaskCardProps {
  node: NestedTask;
  spaceName?: string;
  /** For cards outside a status column, such as tasks inside an epic. */
  showStatus?: boolean;
}
