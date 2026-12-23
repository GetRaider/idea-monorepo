"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { Epic, Task, UpdateEpicBody } from "@repo/api/todex";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  Select,
  SelectValue,
  cn,
} from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import {
  ConfirmDialog,
  DropdownMenuContent,
  DropdownMenuItem,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@components/ui";
import {
  CloseIcon,
  DockRightIcon,
  EllipsisIcon,
  ExpandIcon,
  TaskIcon,
} from "@components/icons";
import { todexClient } from "@lib/todex-client";
import type { TaskViewMode } from "@/helpers/panel-layout";
import { writeTaskViewMode } from "@/helpers/task-view-layout";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { useBoardAxes } from "./board-axes";
import { EpicTaskCard } from "./epic-row";
import { PagerButton } from "./task-actions";
import {
  AreaMark,
  BoardGlyph,
  BoardMark,
  PriorityGlyph,
  StatusGlyph,
  TaskProgressBar,
  TasksBreadcrumb,
} from "./task-board.ui";
import { TaskComposer } from "./task-composer";
import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { TaskDescriptionEditor } from "./task-description-editor";
import { TaskFrame } from "./task-frame";
import {
  compareTasksForNavigation,
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
} from "./task-helpers";
import { useTasks } from "./tasks-provider";
import { useUpdateEpic } from "./use-update-epic";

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
  const spaceName =
    boards.find((board) => board.id === spaceId)?.name ?? "Space";
  const spaceHref = tasksUrlHelper.routing.buildBoardUrl(spaceId);

  function close() {
    setSelectedTaskId(null);
  }

  return (
    <TaskFrame
      docked={isDocked}
      state="open"
      width={panelWidth}
      onWidth={onWidth}
    >
      <header
        className={cn(
          "flex items-center gap-3 border-b border-border",
          isDocked ? "px-3 py-1.5" : "px-6 py-3",
        )}
      >
        {isDocked ? (
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">
            {epicQuery.data?.epic.name ?? "Epic"}
          </span>
        ) : (
          <TasksBreadcrumb
            className="min-w-0 flex-1 text-2xl font-semibold tracking-tight"
            spaceName={spaceName}
            boardHref={spaceHref}
            epicName={epicQuery.data?.epic.name ?? "Epic"}
            trailing={<BoardGlyph />}
          />
        )}
        <div className="flex shrink-0 items-center gap-1">
          {epicQuery.data ? (
            <EpicViewMenu
              name={epicQuery.data.epic.name}
              onDelete={async () => {
                await todexClient.epics.remove(epicId);
                close();
              }}
            />
          ) : null}
          {isLargeScreen ? (
            <PagerButton
              label={isDocked ? "Expand epic" : "Dock epic to the side"}
              onClick={() => {
                const nextMode = isDocked ? "fullscreen" : "docked";
                onMode(nextMode);
                writeTaskViewMode(nextMode);
              }}
            >
              {isDocked ? (
                <ExpandIcon size={14} />
              ) : (
                <DockRightIcon size={14} />
              )}
            </PagerButton>
          ) : null}
          <PagerButton label="Close epic" onClick={close}>
            <CloseIcon size={14} />
          </PagerButton>
        </div>
      </header>
      {epicQuery.isLoading ? null : epicQuery.isError || !epicQuery.data ? (
        <p className="px-6 py-10 text-sm text-destructive">
          Could not load epic.
        </p>
      ) : (
        <OpenedEpicBody
          key={epicQuery.data.epic.id}
          epic={epicQuery.data.epic}
          spaceName={spaceName}
          stacked={isDocked}
        />
      )}
    </TaskFrame>
  );
}

function OpenedEpicBody({
  epic,
  spaceName,
  stacked,
}: {
  epic: Epic;
  spaceName: string;
  stacked: boolean;
}) {
  const {
    state: { tasks, boards },
    actions: { createTask },
  } = useTasks();
  const [name, setName] = useState(epic.name);
  const [addingTask, setAddingTask] = useState(false);
  const sections = useBoardAxes(epic.spaceId).data?.sections ?? [];
  const isInbox =
    boards.find((board) => board.id === epic.spaceId)?.isInbox ?? false;
  const descriptionRef = useRef<TemplateTarget>(null);
  const pendingUpdateRef = useRef<UpdateEpicBody>({});
  const saveTimerRef = useRef<number | null>(null);
  const epicTasks = tasks
    .filter((task) => task.epicId === epic.id && task.parentTaskId == null)
    .sort(compareTasksForNavigation);
  const assigned = tasks.filter((task) => task.epicId === epic.id);
  const completed = assigned.filter(
    (task) => task.status === TaskStatus.DONE,
  ).length;
  const listedDone = epicTasks.filter(
    (task) => task.status === TaskStatus.DONE,
  ).length;
  const updateEpic = useUpdateEpic();

  function flushPendingUpdate() {
    if (saveTimerRef.current != null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const body = pendingUpdateRef.current;
    if (Object.keys(body).length === 0) return;
    pendingUpdateRef.current = {};
    const savedName = epic.name;
    updateEpic.mutate(
      { epicId: epic.id, body },
      {
        onError: () => {
          if (!body.name) return;
          setName((current) =>
            current.trim() === body.name ? savedName : current,
          );
        },
      },
    );
  }

  function queueUpdate(body: UpdateEpicBody) {
    pendingUpdateRef.current = { ...pendingUpdateRef.current, ...body };
    if (saveTimerRef.current != null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      flushPendingUpdate();
    }, SAVE_DEBOUNCE_MS);
  }

  useEffect(() => {
    return () => {
      flushPendingUpdate();
    };
  }, []);

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-y-auto",
        stacked ? null : "lg:flex-row lg:overflow-hidden",
      )}
    >
      <div
        className={cn(
          "min-w-0 flex-1 py-6",
          stacked ? "px-4" : "px-6 sm:px-10 lg:overflow-y-auto",
        )}
      >
        <textarea
          aria-label="Name"
          value={name}
          rows={2}
          className="w-full resize-none bg-transparent text-2xl font-semibold leading-tight text-foreground outline-none placeholder:text-muted-foreground"
          onChange={(event) => {
            const nextName = event.target.value;
            setName(nextName);
            const trimmed = nextName.trim();
            if (trimmed && trimmed !== epic.name)
              queueUpdate({ name: trimmed });
          }}
          onBlur={() => {
            const nextName = name.trim();
            if (!nextName) {
              setName(epic.name);
              return;
            }
            if (nextName !== epic.name) queueUpdate({ name: nextName });
            flushPendingUpdate();
          }}
        />
        <div className="mt-1">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-lg font-medium text-muted-foreground">
              Description
            </p>
            <EditorTemplateButton editorRef={descriptionRef} />
          </div>
          <TaskDescriptionEditor
            ref={descriptionRef}
            appearance="plain"
            content={epic.description}
            onChange={(html) => {
              if (html === epic.description) return;
              queueUpdate({ description: html });
            }}
          />
        </div>
        <section className="mt-8">
          <div className="mb-3 flex items-center">
            <h2 className="text-lg font-medium text-muted-foreground">Tasks</h2>
            <span className="ml-auto text-sm font-medium tabular-nums text-muted-foreground">
              {listedDone}/{epicTasks.length}
            </span>
          </div>
          {epicTasks.length === 0 ? (
            <EmptyState
              icon={TaskIcon}
              title="No tasks yet"
              text="Set this epic on a task and it is counted here."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {epicTasks.map((task) => (
                <EpicTaskCard key={task.id} task={task} />
              ))}
            </div>
          )}
          <div className="mt-2">
            <TaskComposer
              open={addingTask}
              defaultBoardId={epic.spaceId}
              onOpenChange={setAddingTask}
              onCreate={(values) =>
                createTask(values.summary, null, {
                  estimation: values.estimation,
                  status: values.status,
                  priority: values.priority,
                  spaceId: epic.spaceId,
                  sectionId: epic.sectionId,
                  epicId: epic.id,
                  scheduleDate: values.scheduleDate,
                  dueDate: values.dueDate,
                })
              }
            />
          </div>
        </section>
      </div>
      <aside
        className={cn(
          "flex w-full shrink-0 flex-col gap-3 border-t border-border bg-background p-4",
          stacked
            ? null
            : "lg:w-[22rem] lg:overflow-y-auto lg:border-l lg:border-t-0",
        )}
      >
        <section className="rounded-xl border border-border bg-background p-4">
          <h2 className="text-sm font-medium text-foreground">Details</h2>
          <div className="mt-4 flex flex-col gap-3">
            <DetailRow icon={<StatusDoneIconMark />} label="Progress">
              <TaskProgressBar
                done={completed}
                total={assigned.length}
                className="text-sm"
              />
            </DetailRow>
            <DetailRow
              icon={<StatusGlyph status={epic.status} />}
              label="Status"
            >
              <Select
                value={epic.status}
                onValueChange={(value) =>
                  updateEpic.mutate({
                    epicId: epic.id,
                    body: { status: value as Task["status"] },
                  })
                }
              >
                <SelectTrigger
                  className={cn(
                    "h-7 w-fit gap-1.5 rounded-full px-2.5 text-xs font-medium shadow-none",
                    STATUS_PILL[epic.status],
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_ORDER.map((status) => (
                    <SelectItem key={status} value={status}>
                      <span className="flex items-center gap-2">
                        <StatusGlyph status={status} />
                        {STATUS_LABEL[status]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DetailRow>
            <DetailRow
              icon={<PriorityGlyph priority={epic.priority} />}
              label="Priority"
            >
              <Select
                value={epic.priority}
                onValueChange={(value) =>
                  updateEpic.mutate({
                    epicId: epic.id,
                    body: { priority: value as Task["priority"] },
                  })
                }
              >
                <SelectTrigger
                  className={cn(
                    "h-7 w-fit gap-1.5 rounded-full px-2.5 text-xs font-medium shadow-none",
                    PRIORITY_PILL[epic.priority],
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_ORDER.map((priority) => (
                    <SelectItem key={priority} value={priority}>
                      <span className="flex items-center gap-2">
                        <PriorityGlyph priority={priority} />
                        {PRIORITY_LABEL[priority]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DetailRow>
            <DetailRow icon={<BoardMark />} label="Space">
              <span className="text-sm">{spaceName}</span>
            </DetailRow>
            {isInbox ? null : (
              <DetailRow icon={<AreaMark />} label="Section">
                {sections.some((section) => section.id === epic.sectionId) ? (
                  <Select
                    value={epic.sectionId}
                    onValueChange={(sectionId) =>
                      updateEpic.mutate({
                        epicId: epic.id,
                        body: { sectionId },
                      })
                    }
                  >
                    <SelectTrigger className="h-8 w-full border-0 bg-transparent px-0 text-sm shadow-none">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sections.map((section) => (
                        <SelectItem key={section.id} value={section.id}>
                          {section.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="text-sm text-muted-foreground">General</span>
                )}
              </DetailRow>
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}

function EpicViewMenu({
  name,
  onDelete,
}: {
  name: string;
  onDelete: () => void | Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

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
          <DropdownMenuItem onSelect={() => setIsDeleteOpen(true)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleteOpen ? (
        <ConfirmDialog
          title="Delete epic"
          description={`Delete "${name}"? Its tasks stay in the space.`}
          confirmLabel="Delete"
          onClose={() => setIsDeleteOpen(false)}
          onConfirm={async () => {
            await onDelete();
            await queryClient.invalidateQueries({ queryKey: ["epics"] });
            await queryClient.invalidateQueries({ queryKey: ["tasks"] });
          }}
        />
      ) : null}
    </>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-10 items-center gap-3">
      <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        {icon}
      </span>
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <div className="ml-auto flex min-w-0 items-center justify-end text-sm font-medium">
        {children}
      </div>
    </div>
  );
}

function StatusDoneIconMark() {
  return (
    <span className="h-3.5 w-3.5 rounded-full border-2 border-emerald-400" />
  );
}

const SAVE_DEBOUNCE_MS = 600;

const STATUS_PILL: Record<Task["status"], string> = {
  [TaskStatus.TODO]: "bg-[#3c3228] text-[#f4e7d4]",
  [TaskStatus.IN_PROGRESS]: "bg-sky-900/80 text-sky-100",
  [TaskStatus.DONE]: "bg-emerald-900/70 text-emerald-100",
  [TaskStatus.CANCELLED]: "bg-zinc-800 text-zinc-300",
};

const PRIORITY_PILL: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "bg-zinc-700 text-zinc-100",
  [TaskPriority.MEDIUM]: "bg-sky-900 text-sky-100",
  [TaskPriority.HIGH]: "bg-red-600 text-white",
  [TaskPriority.CRITICAL]: "bg-red-700 text-white",
};

interface OpenedEpicViewProps {
  spaceId: string;
  epicId: string;
  isLargeScreen: boolean;
  mode: TaskViewMode;
  panelWidth: number;
  onMode: (mode: TaskViewMode) => void;
  onWidth: (width: number) => void;
}
