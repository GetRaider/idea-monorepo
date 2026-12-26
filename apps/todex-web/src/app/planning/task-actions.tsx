"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import type { Task, TaskReference } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import {
  Button,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@components/ui";
import {
  ChevronIcon,
  CloseIcon,
  CopyIcon,
  EllipsisIcon,
  PlayIcon,
  PlusSquareIcon,
  TrashIcon,
} from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import type { TaskViewMode } from "@/helpers/panel-layout";

import { useExecutionCommands } from "../execution/execution-commands";
import { useExecution } from "../execution/execution-provider";
import { DeleteTaskDialog, type DeleteTaskScope } from "./delete-task-dialog";
import { compareTasksForNavigation } from "./task-helpers";
import { useTasks } from "./tasks-provider";

/** Everything at the end of the title row of the Full page. */
export function TaskPageActions({
  task,
  onMode,
}: {
  task: Task;
  onMode?: (mode: TaskViewMode) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {onMode ? <TaskModeSwitch mode="fullscreen" onMode={onMode} /> : null}
      <TaskQueueButton taskId={task.id} />
      <TaskExecuteButton taskId={task.id} />
      <TaskNavigation task={task} />
    </div>
  );
}

export function TaskModeSwitch({ mode, onMode }: TaskModeSwitchProps) {
  return (
    <SegmentedControl
      label="Task view"
      options={MODES}
      value={mode}
      onChange={onMode}
    />
  );
}

export function TaskQueueButton({ taskId }: { taskId: string }) {
  const {
    state: { queue },
  } = useExecution();
  const { enqueue } = useExecutionCommands();
  const isQueued = queue.some((item) => item.taskId === taskId);
  return (
    <Button
      type="button"
      variant="secondary"
      disabled={isQueued}
      onClick={() => void enqueue(taskId)}
    >
      {isQueued ? (
        "In queue ✓"
      ) : (
        <>
          <PlusSquareIcon size={14} />
          Add to queue
        </>
      )}
    </Button>
  );
}

export function TaskExecuteButton({ taskId }: { taskId: string }) {
  const { execute } = useExecutionCommands();
  return (
    <Button
      type="button"
      className="primary-noise"
      onClick={() => void execute([taskId])}
    >
      <PlayIcon size={13} />
      Execute
    </Button>
  );
}

/** The ⋯ menu, which also steps through the list, and close. */
export function TaskNavigation({ task }: { task: Task }) {
  const {
    state: { tasks },
    actions: { setSelectedTaskId, removeTask },
  } = useTasks();
  const queryClient = useQueryClient();
  const orderedTasks = tasks.toSorted(compareTasksForNavigation);
  const taskIndex = orderedTasks.findIndex((item) => item.id === task.id);
  const previousTask = orderedTasks[taskIndex - 1];
  const nextTask = taskIndex < 0 ? undefined : orderedTasks[taskIndex + 1];

  return (
    <div className="flex items-center gap-0.5">
      <TaskMenu
        title={
          taskIndex < 0
            ? task.taskKey
            : `${task.taskKey} · ${taskIndex + 1} of ${orderedTasks.length}`
        }
        summary={task.summary}
        repeats={Boolean(task.seriesId)}
        onPrevious={
          previousTask ? () => setSelectedTaskId(previousTask.id) : undefined
        }
        onNext={nextTask ? () => setSelectedTaskId(nextTask.id) : undefined}
        onDuplicate={() =>
          void duplicateTask(task, queryClient, setSelectedTaskId)
        }
        onDelete={(scope) => removeTask(task.id, scope)}
      />
      <PagerButton label="Close task" onClick={() => setSelectedTaskId(null)}>
        <CloseIcon size={14} />
      </PagerButton>
    </div>
  );
}

export function PagerButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function TaskMenu({
  title,
  summary,
  repeats,
  onPrevious,
  onNext,
  onDuplicate,
  onDelete,
}: TaskMenuProps) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Task actions"
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <EllipsisIcon size={14} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" title={title}>
          <DropdownMenuItem
            disabled={!onPrevious}
            onSelect={() => onPrevious?.()}
          >
            <ChevronIcon className="rotate-180" />
            Previous task
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!onNext} onSelect={() => onNext?.()}>
            <ChevronIcon />
            Next task
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onDuplicate}>
            <CopyIcon />
            Duplicate
          </DropdownMenuItem>
          <DropdownMenuItem danger onSelect={() => setIsDeleteOpen(true)}>
            <TrashIcon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleteOpen ? (
        <DeleteTaskDialog
          description={`Delete "${summary}"?`}
          repeats={repeats}
          onClose={() => setIsDeleteOpen(false)}
          onDelete={onDelete}
        />
      ) : null}
    </>
  );
}

async function duplicateTask(
  task: Task,
  queryClient: QueryClient,
  onOpen: (taskId: string) => void,
) {
  try {
    const activeSlots = task.scheduleSlots.filter(
      (slot) => slot.retiredAt == null,
    );
    const created = await todexClient.tasks.create({
      spaceId: task.spaceId,
      summary: task.summary,
      description: task.description,
      outcome: task.outcome,
      status: task.status,
      priority: task.priority,
      complexity: task.complexity,
      estimation: task.estimation,
      dueDate: task.dueDate,
      acceptanceCriteria: task.acceptanceCriteria.map((criterion) => ({
        id: crypto.randomUUID(),
        text: criterion.text,
        done: criterion.done,
      })),
      ...(task.parentTaskId == null && task.recurrence
        ? { recurrence: task.recurrence }
        : {}),
      sectionId: task.sectionId,
      ...(task.status === TaskStatus.IN_PROGRESS
        ? { progressStageId: task.progressStageId }
        : {}),
      parentTaskId: task.parentTaskId,
      epicId: task.epicId,
      ...(activeSlots.length > 0
        ? {
            scheduleSlots: activeSlots.map((slot) => ({
              startAt: slot.startAt,
              endAt: slot.endAt,
            })),
          }
        : {}),
    });
    const saved = task.goalId
      ? await todexClient.tasks.update(created.id, {
          goalId: task.goalId,
          version: created.version,
        })
      : created;
    const references = await todexClient.tasks.references.list(task.id);
    await Promise.all(
      references.map((reference) => copyReference(saved.id, reference)),
    );
    rememberTask(queryClient, saved);
    onOpen(saved.id);
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    toast.success(`Task "${saved.summary}" duplicated`);
  } catch {
    toast.error("Could not duplicate task");
  }
}

function copyReference(taskId: string, reference: TaskReference) {
  if (reference.kind === "url" && reference.url) {
    return todexClient.tasks.references.create(taskId, {
      kind: "url",
      url: reference.url,
      title: reference.title,
    });
  }
  if (reference.kind === "doc" && reference.docId) {
    return todexClient.tasks.references.create(taskId, {
      kind: "doc",
      docId: reference.docId,
    });
  }
  if (reference.kind === "conversation" && reference.conversationId) {
    return todexClient.tasks.references.create(taskId, {
      kind: "conversation",
      conversationId: reference.conversationId,
    });
  }
  return Promise.resolve();
}

function rememberTask(queryClient: QueryClient, task: Task) {
  const lists = queryClient.getQueriesData<Task[]>({ queryKey: ["tasks"] });
  for (const [queryKey, data] of lists) {
    if (!Array.isArray(data)) continue;
    const sameSpace = data.some((item) => item.spaceId === task.spaceId);
    const keyedToSpace = queryKey.some((part) => part === task.spaceId);
    if (!sameSpace && !keyedToSpace && data.length > 0) continue;
    queryClient.setQueryData(queryKey, [task, ...data]);
  }
}

const MODES: { value: TaskViewMode; label: string }[] = [
  { value: "docked", label: "Short" },
  { value: "fullscreen", label: "Full" },
];

interface TaskModeSwitchProps {
  mode: TaskViewMode;
  onMode: (mode: TaskViewMode) => void;
}

interface TaskMenuProps {
  title: string;
  summary: string;
  repeats: boolean;
  /** Left out at the ends of the list. */
  onPrevious?: () => void;
  onNext?: () => void;
  onDuplicate: () => void;
  onDelete: (scope: DeleteTaskScope) => void;
}
