"use client";

import { useContext, useState, type ReactNode } from "react";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ChevronIcon, LinkIcon, PlusSquareIcon } from "@components/icons";

import { SearchPicker } from "./search-picker";
import { SubtaskDraft } from "./subtask-draft";
import { StatusGlyph, StatusMenu } from "./task-board.ui";
import {
  TaskDateChips,
  TaskEstimateChip,
  TaskPriorityChip,
} from "./task-chips";
import { TaskDoneControl } from "./task-done-control";
import { isClosedStatus, linkableSubtasks } from "./task-helpers";
import {
  CompactLinesContext,
  TaskLine,
  TaskLineNote,
  TaskTextButton,
} from "./task-section.ui";
import { useTasks } from "./tasks-provider";
import { useTaskItem } from "./use-task-item";
import type { TaskEditor } from "./use-task-editor";

export function TaskSubtasks({ editor }: { editor: TaskEditor }) {
  const {
    actions: { updateTask },
  } = useTasks();
  const { task, subtasks, isAddingSubtask, setIsAddingSubtask } = editor;
  const compact = useContext(CompactLinesContext);

  return (
    <>
      {isAddingSubtask ? (
        <SubtaskDraft
          parentTask={task}
          className={compact ? "min-h-8" : "min-h-[46px] px-4"}
          onClose={() => setIsAddingSubtask(false)}
        />
      ) : null}
      {subtasks.map((subtask) => (
        <LinkedTaskLine
          key={subtask.id}
          task={subtask}
          removeLabel={`Remove subtask ${subtask.taskKey}`}
          onRemove={() =>
            void updateTask(
              subtask.id,
              { parentTaskId: null },
              { quiet: true },
            ).catch(() => undefined)
          }
        />
      ))}
      {subtasks.length === 0 && !isAddingSubtask ? (
        <TaskLineNote>No subtasks</TaskLineNote>
      ) : null}
    </>
  );
}

/** A task inside another item: change its status and fields or open it. */
export function LinkedTaskLine({
  task,
  removeLabel,
  onRemove,
  children,
}: LinkedTaskLineProps) {
  const {
    actions: { setSelectedTaskId, updateTaskStatus },
  } = useTasks();
  const item = useTaskItem(task);
  return (
    <TaskLine
      title={task.summary}
      done={isClosedStatus(task.status)}
      lead={
        <>
          {task.parentTaskId ? null : <TaskDoneControl task={task} />}
          <StatusMenu
            status={task.status}
            onSelect={(status) => updateTaskStatus(task.id, status)}
          />
        </>
      }
      fields={
        <>
          <span className="text-xs tabular-nums text-[#6f6f76]">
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
            addable
            task={task}
            onSchedule={item.setSchedule}
            onDueDate={item.setDueDate}
          />
        </>
      }
      onOpen={() => setSelectedTaskId(task.id)}
      removeLabel={removeLabel}
      onRemove={onRemove}
    >
      {children}
    </TaskLine>
  );
}

/** A task line whose subtasks unfold under it. */
export function LinkedTaskTree({ subtasks, ...line }: LinkedTaskTreeProps) {
  const [expanded, setExpanded] = useState(false);
  if (subtasks.length === 0) return <LinkedTaskLine {...line} />;
  return (
    <>
      <LinkedTaskLine {...line}>
        <SubtasksToggle
          expanded={expanded}
          subtasks={subtasks}
          onToggle={() => setExpanded(!expanded)}
        />
      </LinkedTaskLine>
      {expanded ? (
        <div className="ml-6 animate-in fade-in slide-in-from-top-1 duration-base ease-out-soft">
          {subtasks.map((subtask) => (
            <LinkedTaskLine key={subtask.id} task={subtask} />
          ))}
        </div>
      ) : null}
    </>
  );
}

export function SubtasksToggle({
  expanded,
  subtasks,
  onToggle,
}: SubtasksToggleProps) {
  const doneCount = subtasks.filter(
    (subtask) => subtask.status === TaskStatus.DONE,
  ).length;
  return (
    <button
      type="button"
      data-no-dnd=""
      aria-expanded={expanded}
      aria-label={expanded ? "Collapse subtasks" : "Expand subtasks"}
      className="flex shrink-0 items-center gap-1 rounded text-xs tabular-nums text-muted-foreground hover:text-foreground"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <ChevronIcon
        size={12}
        className={cn(
          "transition-transform duration-base ease-out-soft motion-reduce:transition-none",
          expanded && "rotate-90",
        )}
      />
      {doneCount}/{subtasks.length}
    </button>
  );
}

export function TaskSubtaskActions({ editor }: { editor: TaskEditor }) {
  const {
    actions: { updateTask },
  } = useTasks();
  const { task, spaceTasks, setIsAddingSubtask } = editor;

  return (
    <>
      <TaskTextButton onClick={() => setIsAddingSubtask(true)}>
        <PlusSquareIcon size={13} />
        New subtask
      </TaskTextButton>
      <SearchPicker
        trigger={
          <TaskTextButton>
            <LinkIcon size={12} />
            Link existing
          </TaskTextButton>
        }
        hint="Make a task of this Space a subtask"
        placeholder="Search tasks…"
        emptyLabel="No tasks to link"
        items={linkableSubtasks(spaceTasks, task).map((item) => ({
          id: item.id,
          label: item.summary,
          detail: item.taskKey,
          mark: <StatusGlyph status={item.status} />,
        }))}
        onSelect={(taskId) =>
          void updateTask(
            taskId,
            { parentTaskId: task.id },
            { quiet: true },
          ).catch(() => undefined)
        }
      />
    </>
  );
}

interface LinkedTaskLineProps {
  task: Task;
  removeLabel?: string;
  onRemove?: () => void;
  children?: ReactNode;
}

interface LinkedTaskTreeProps extends Omit<LinkedTaskLineProps, "children"> {
  subtasks: Task[];
}

interface SubtasksToggleProps {
  expanded: boolean;
  subtasks: Pick<Task, "status">[];
  onToggle: () => void;
}
