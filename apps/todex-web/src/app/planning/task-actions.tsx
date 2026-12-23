"use client";

import { useState, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import type { Task, TaskReference } from "@repo/api/todex";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  cn,
} from "@repo/ui";

import {
  ChevronIcon,
  CloseIcon,
  EllipsisIcon,
  PlayIcon,
  PlusIcon,
} from "@components/icons";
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
    <div
      role="group"
      aria-label="Task view"
      className="flex h-8 items-center gap-0.5 rounded-[9px] border border-[#1c1c1f] bg-[#0b0b0d] p-0.5"
    >
      {MODES.map((option) => (
        <button
          key={option.mode}
          type="button"
          aria-pressed={option.mode === mode}
          className={cn(
            "h-full rounded-[7px] px-2.5 text-[12.5px]",
            option.mode === mode
              ? "bg-[#232327] text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onMode(option.mode)}
        >
          {option.label}
        </button>
      ))}
    </div>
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
      variant="outline"
      size="sm"
      disabled={isQueued}
      onClick={() => void enqueue(taskId)}
    >
      {isQueued ? (
        "In queue ✓"
      ) : (
        <>
          <PlusIcon size={13} />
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
      size="sm"
      className="primary-noise"
      onClick={() => void execute([taskId])}
    >
      <PlayIcon size={13} />
      Execute
    </Button>
  );
}

/** Previous and next task, the ⋯ menu and close. */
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
      {taskIndex >= 0 ? (
        <>
          <PagerButton
            label="Previous task"
            disabled={!previousTask}
            onClick={() => {
              if (previousTask) setSelectedTaskId(previousTask.id);
            }}
          >
            <ChevronIcon size={14} className="rotate-180" />
          </PagerButton>
          <span className="min-w-8 text-center text-[11px] tabular-nums text-muted-foreground">
            {taskIndex + 1}/{orderedTasks.length}
          </span>
          <PagerButton
            label="Next task"
            disabled={!nextTask}
            onClick={() => {
              if (nextTask) setSelectedTaskId(nextTask.id);
            }}
          >
            <ChevronIcon size={14} />
          </PagerButton>
        </>
      ) : null}
      <TaskMenu
        summary={task.summary}
        repeats={Boolean(task.seriesId)}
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

function TaskMenu({ summary, repeats, onDuplicate, onDelete }: TaskMenuProps) {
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
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onDuplicate}>Duplicate</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setIsDeleteOpen(true)}>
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

const MODES = [
  { mode: "docked", label: "Short" },
  { mode: "fullscreen", label: "Full" },
] as const;

interface TaskModeSwitchProps {
  mode: TaskViewMode;
  onMode: (mode: TaskViewMode) => void;
}

interface TaskMenuProps {
  summary: string;
  repeats: boolean;
  onDuplicate: () => void;
  onDelete: (scope: DeleteTaskScope) => void;
}
