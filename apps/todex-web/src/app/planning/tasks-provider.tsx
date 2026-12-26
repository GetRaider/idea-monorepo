"use client";

import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  type RefObject,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import type {
  MoveTaskBody,
  ScheduleSlotInput,
  Task,
  TaskCalendarRange,
  Space,
  SpaceFolder,
  CreateSpaceBody,
  UpdateSpaceBody,
  UpdateTaskBody,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { withViewTransition } from "@lib/view-transition";
import { todexClient } from "@lib/todex-client";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import {
  applyRootMove,
  groupRootsByStatus,
  clearRecurrenceOnCancel,
  projectCompletedTask,
  withMovedTask,
  localDayScheduleQuery,
  nestTasks,
  scheduleSlotsFrom,
  type NestedTask,
  type TaskCreateDraft,
  newestCachedTask,
} from "./task-helpers";
import { COUNTERS_QUERY_KEY } from "./counters/use-counters";
import { BLOCKED_TASKS_QUERY_KEY } from "./use-task-blockers";
import {
  ClearScheduleDialog,
  clearSchedulePatch,
  type ClearScheduleChoice,
} from "./clear-schedule-dialog";
import type { DeleteTaskScope } from "./delete-task-dialog";
import { clearsRepeatingSchedule } from "./schedule-slot";
import { applyTaskClick } from "./task-selection";

const TasksContext = createContext<TasksContextValue | null>(null);

export function TasksProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const createInputRef = useRef<HTMLInputElement>(null);
  const dismissedTaskKeyRef = useRef<string | null>(null);
  const pathnameRef = useRef(pathname);
  const didEnsureInboxRef = useRef(false);
  const [selectedTaskId, setSelectedTaskIdState] = useState<string | null>(
    null,
  );
  const [selectedTaskIds, setSelectedTaskIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [renamingTaskId, setRenamingTaskId] = useState<string | null>(null);
  const [cursorTaskId, setCursorTaskId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const renameDraftRef = useRef<string | null>(null);
  const anchorIdRef = useRef<string | null>(null);
  const [search, setSearch] = useState("");
  const [scheduleTargetBoardId, setScheduleTargetBoardId] = useState<
    string | null
  >(null);

  const foldersQuery = useQuery({
    queryKey: ["space-folders"],
    queryFn: () => todexClient.spaceFolders.list(),
  });
  const boardsQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });

  const folders = foldersQuery.data ?? [];
  const boards = boardsQuery.data ?? [];
  const view = resolveTasksView(pathname, boards);

  const selectedBoardId = view.kind === "board" ? view.spaceId : null;
  const selectedBoard =
    boards.find((board) => board.id === selectedBoardId) ?? null;
  const scheduleQuery =
    view.kind === "schedule"
      ? localDayScheduleQuery(view.schedule === "today" ? 0 : 1)
      : null;
  const inboxBoardId = boards.find((board) => board.isInbox)?.id ?? null;
  const resolvedScheduleBoardId =
    (scheduleTargetBoardId &&
    boards.some((board) => board.id === scheduleTargetBoardId)
      ? scheduleTargetBoardId
      : null) ??
    inboxBoardId ??
    boards[0]?.id ??
    null;
  const createBoardId =
    view.kind === "board"
      ? selectedBoardId
      : view.kind === "schedule"
        ? resolvedScheduleBoardId
        : null;

  const boardTasksQuery = useQuery({
    ...spaceTasksQueryOptions(selectedBoardId),
    enabled: view.kind === "board" && !!selectedBoardId,
    placeholderData: keepPreviousData,
  });
  const scheduleTasksQuery = useQuery({
    ...scheduleTasksQueryOptions(scheduleQuery),
    enabled: view.kind === "schedule" && !!scheduleQuery,
    placeholderData: keepPreviousData,
  });

  const loadedTasks = useMemo(() => {
    if (view.kind === "none") return [];
    if (view.kind === "schedule") return scheduleTasksQuery.data ?? [];
    return boardTasksQuery.data ?? [];
  }, [view.kind, scheduleTasksQuery.data, boardTasksQuery.data]);

  const visibleTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return loadedTasks;
    return loadedTasks.filter(
      (task) =>
        task.summary.toLowerCase().includes(query) ||
        task.taskKey.toLowerCase().includes(query),
    );
  }, [loadedTasks, search]);

  const tasks = loadedTasks;
  const isTasksLoading =
    view.kind === "schedule"
      ? scheduleTasksQuery.isLoading
      : boardTasksQuery.isLoading;
  const isTasksStale =
    view.kind === "schedule"
      ? scheduleTasksQuery.isPlaceholderData
      : boardTasksQuery.isPlaceholderData;

  const tree = useMemo(() => nestTasks(visibleTasks), [visibleTasks]);
  const groups = useMemo(() => groupRootsByStatus(tree), [tree]);
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;

  const setSelectedTaskId = (taskId: string | null) => {
    if (taskId == null) {
      dismissedTaskKeyRef.current =
        tasksUrlHelper.routing.getTaskKeyFromPathname(pathname) ?? null;
    } else {
      dismissedTaskKeyRef.current = null;
    }
    setSelectedTaskIdState(taskId);
    anchorIdRef.current = taskId;
    const selected = taskId
      ? loadedTasks.find((task) => task.id === taskId)
      : undefined;
    const parentTaskKey = selected?.parentTaskId
      ? loadedTasks.find((task) => task.id === selected.parentTaskId)?.taskKey
      : undefined;
    const href = hrefForTasksView(view, selected?.taskKey, parentTaskKey);
    if (href && href !== pathname) {
      router.replace(href);
    }
  };

  const viewHref = hrefForTasksView(view);
  const surfacePath = tasksUrlHelper.routing.getTaskKeyFromPathname(pathname)
    ? viewHref
    : pathname;

  useEffect(() => {
    anchorIdRef.current = null;
    setSelectedTaskIds(new Set());
    setRenamingTaskId(null);
    setCursorTaskId(null);
  }, [surfacePath]);

  useEffect(() => {
    const previousPathname = pathnameRef.current;
    pathnameRef.current = pathname;
    if (view.kind === "none") {
      dismissedTaskKeyRef.current = null;
      setSelectedTaskIdState(null);
      return;
    }
    if (isTasksLoading) return;
    const taskKey = tasksUrlHelper.routing.getTaskKeyFromPathname(pathname);
    if (taskKey && taskKey === dismissedTaskKeyRef.current) return;
    if (taskKey) {
      dismissedTaskKeyRef.current = null;
      const match = loadedTasks.find((task) => task.taskKey === taskKey);
      if (match) {
        setSelectedTaskIdState(match.id);
        if (view.kind === "board" && match.parentTaskId) {
          const parentTaskKey = loadedTasks.find(
            (task) => task.id === match.parentTaskId,
          )?.taskKey;
          const nestedHref = hrefForTasksView(
            view,
            match.taskKey,
            parentTaskKey,
          );
          if (nestedHref && nestedHref !== pathname) router.replace(nestedHref);
        }
        return;
      }
      setSelectedTaskIdState(null);
      if (viewHref && viewHref !== pathname) {
        router.replace(viewHref);
      }
      return;
    }
    const previousTaskKey =
      tasksUrlHelper.routing.getTaskKeyFromPathname(previousPathname);
    if (previousPathname !== pathname && previousTaskKey) {
      dismissedTaskKeyRef.current = null;
      setSelectedTaskIdState(null);
    }
  }, [
    isTasksLoading,
    loadedTasks,
    pathname,
    router,
    view,
    view.kind,
    viewHref,
  ]);

  const [clearPrompt, setClearPrompt] = useState<ClearSchedulePrompt | null>(
    null,
  );
  const clearAnswerRef = useRef<Promise<ClearScheduleChoice | null> | null>(
    null,
  );

  const invalidateTasks = () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: BLOCKED_TASKS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["relations"] });
    // The queue and the running session show the same tasks.
    void queryClient.invalidateQueries({ queryKey: ["execution"] });
    void queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
    // Completing, reopening or deleting a Task changes linked Counters.
    void queryClient.invalidateQueries({ queryKey: COUNTERS_QUERY_KEY });
  };

  const invalidateSpaces = () => {
    void queryClient.invalidateQueries({ queryKey: ["space-folders"] });
    void queryClient.invalidateQueries({ queryKey: ["boards"] });
  };

  const removeFolder = useMutation({
    mutationFn: (folderId: string) => todexClient.spaceFolders.remove(folderId),
    onSuccess: () => {
      invalidateSpaces();
      toast.success("Folder deleted");
    },
    onError: () => toast.error("Could not delete folder"),
  });

  const createBoard = useMutation({
    mutationFn: (body: CreateSpaceBody) => todexClient.spaces.create(body),
    onSuccess: (board) => {
      queryClient.setQueryData<Space[]>(["boards"], (current) =>
        current ? [...current, board] : [board],
      );
      toast.success(`Space "${board.name}" created`);
      router.push(tasksUrlHelper.routing.buildBoardUrl(board.id));
    },
    onError: () => toast.error("Could not create the Space"),
  });

  useEffect(() => {
    const currentBoards = boardsQuery.data ?? [];
    if (boardsQuery.isLoading || boardsQuery.isError) return;
    if (currentBoards.some((board) => board.isInbox)) return;
    if (didEnsureInboxRef.current) return;
    didEnsureInboxRef.current = true;
    void todexClient.spaces
      .ensureInbox()
      .then((board) => {
        queryClient.setQueryData<Space[]>(["boards"], (current) => {
          const boards = current ?? [];
          if (boards.some((item) => item.id === board.id)) return boards;
          return [...boards, board];
        });
      })
      .catch(() => {
        didEnsureInboxRef.current = false;
      });
  }, [
    boardsQuery.data,
    boardsQuery.isError,
    boardsQuery.isLoading,
    queryClient,
  ]);

  const updateBoard = useMutation({
    mutationFn: (input: { spaceId: string; body: UpdateSpaceBody }) =>
      todexClient.spaces.update(input.spaceId, input.body),
    onSuccess: (board) => {
      queryClient.setQueryData<Space[]>(
        ["boards"],
        (current) =>
          current?.map((item) => (item.id === board.id ? board : item)) ?? [
            board,
          ],
      );
      toast.success(`Space "${board.name}" saved`);
      if (selectedBoardId === board.id) {
        router.replace(
          tasksUrlHelper.routing.buildBoardUrl(board.id, selectedTask?.taskKey),
        );
      }
    },
    onError: () => toast.error("Could not save space"),
  });

  const removeBoard = useMutation({
    mutationFn: (spaceId: string) => todexClient.spaces.remove(spaceId),
    onSuccess: (_result, spaceId) => {
      invalidateSpaces();
      invalidateTasks();
      toast.success("Space deleted");
      if (selectedBoardId === spaceId) {
        setSelectedTaskId(null);
        router.push("/overview");
      }
    },
    onError: () => toast.error("Could not delete space"),
  });

  const createTask = useMutation({
    mutationFn: (
      input: {
        summary: string;
        parentTaskId?: string | null;
      } & TaskCreateDraft,
    ) => {
      const spaceId = input.spaceId ?? createBoardId;
      if (!spaceId) throw new Error("No space");
      return todexClient.tasks.create({
        spaceId,
        summary: input.summary,
        ...(input.parentTaskId ? { parentTaskId: input.parentTaskId } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.priority ? { priority: input.priority } : {}),
        ...(input.sectionId ? { sectionId: input.sectionId } : {}),
        ...(input.progressStageId !== undefined
          ? { progressStageId: input.progressStageId }
          : {}),
        estimation: input.estimation,
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...draftScheduleSlots(input, view.kind, scheduleQuery),
        ...(input.epicId !== undefined ? { epicId: input.epicId } : {}),
      });
    },
    onSuccess: (task) => {
      invalidateTasks();
      toast.success(`Task "${task.summary}" created`);
    },
    onError: (_error, input) =>
      toast.error(`Could not create "${input.summary}"`),
  });

  const updateTask = useMutation({
    mutationFn: (input: {
      taskId: string;
      body: TaskPatch;
      optimistic?: boolean;
      silent?: boolean;
    }) => {
      const current = cachedTask(queryClient, input.taskId);
      const version = input.body.version ?? current?.version;
      if (!version) throw new Error("Task version is missing");
      const closing =
        input.body.status === TaskStatus.DONE ||
        input.body.status === TaskStatus.CANCELLED;
      return todexClient.tasks.update(input.taskId, {
        ...input.body,
        version,
        ...(closing && input.body.transitionId == null
          ? { transitionId: crypto.randomUUID() }
          : {}),
      });
    },
    onMutate: async (input) => {
      if (!input.optimistic) return;
      await queryClient.cancelQueries({ queryKey: ["tasks"] });
      const previous = queryClient.getQueriesData<Task[]>({
        queryKey: ["tasks"],
      });
      queryClient.setQueriesData<Task[]>({ queryKey: ["tasks"] }, (current) =>
        Array.isArray(current)
          ? applyOptimisticTaskPatch(current, input.taskId, input.body)
          : current,
      );
      return { previous };
    },
    onError: (_error, input, context) => {
      context?.previous?.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      if (!input.silent) toast.error("Could not save task");
    },
    onSuccess: (task, input) => {
      queryClient.setQueriesData<Task[]>({ queryKey: ["tasks"] }, (current) =>
        Array.isArray(current)
          ? current.map((item) => (item.id === task.id ? task : item))
          : current,
      );
      if (input.optimistic) return;
      toast.success("Task saved");
    },
    onSettled: (_task, _error, input) => {
      invalidateTasks();
      if (input.body.status !== undefined || input.body.epicId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ["epics"] });
        void queryClient.invalidateQueries({ queryKey: ["epic"] });
      }
      if (input.body.goalId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: ["docs"] });
      }
    },
  });

  const moveTask = useMutation({
    mutationKey: MOVE_TASK_KEY,
    // One at a time, so a second drop waits for the version the first one saves.
    scope: { id: "move-task" },
    mutationFn: (input: { taskId: string; body: TaskMove }) => {
      const current = cachedTask(queryClient, input.taskId);
      if (!current) throw new Error("Task version is missing");
      const closing =
        input.body.status === TaskStatus.DONE ||
        input.body.status === TaskStatus.CANCELLED;
      return todexClient.tasks.move(input.taskId, {
        ...input.body,
        version: current.version,
        ...(closing ? { transitionId: crypto.randomUUID() } : {}),
      });
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["tasks"] });
      const previous = queryClient.getQueriesData<Task[]>({
        queryKey: ["tasks"],
      });
      queryClient.setQueriesData({ queryKey: ["tasks"] }, (current) =>
        withMovedTask(current, input.taskId, input.body),
      );
      return { previous };
    },
    onError: (_error, _input, context) => {
      context?.previous?.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not move task");
    },
    onSuccess: (moved) =>
      queryClient.setQueriesData<Task[]>({ queryKey: ["tasks"] }, (current) =>
        Array.isArray(current)
          ? current.map((item) =>
              item.id === moved.id ? { ...item, version: moved.version } : item,
            )
          : current,
      ),
    onSettled: () => {
      // A refetch now would undo the drops still waiting.
      if (queryClient.isMutating({ mutationKey: MOVE_TASK_KEY }) > 1) return;
      invalidateTasks();
      void queryClient.invalidateQueries({ queryKey: ["epics"] });
      void queryClient.invalidateQueries({ queryKey: ["epic"] });
    },
  });

  const removeTask = useMutation({
    mutationFn: ({
      taskId,
      scope,
    }: {
      taskId: string;
      scope?: DeleteTaskScope;
    }) => {
      const current = cachedTask(queryClient, taskId);
      if (!current) throw new Error("Task version is missing");
      return todexClient.tasks.remove(taskId, {
        version: current.version,
        transitionId: crypto.randomUUID(),
        scope,
      });
    },
    onSuccess: (_result, { taskId }) => {
      setSelectedTaskId(null);
      deselectTasks([taskId]);
      invalidateTasks();
      toast.success("Task deleted");
    },
    onError: () => toast.error("Could not delete task"),
  });

  function clickTask(
    taskId: string,
    gesture: { shift: boolean; toggle: boolean },
    orderedIds: readonly string[],
  ) {
    setCursorTaskId(taskId);
    const next = applyTaskClick({
      selectedIds: selectedTaskIds,
      anchorId: anchorIdRef.current ?? selectedTaskId,
      taskId,
      orderedIds,
      shift: gesture.shift,
      toggle: gesture.toggle,
    });
    anchorIdRef.current = next.anchorId;
    if (next.opens) {
      setSelectedTaskId(taskId);
      return;
    }
    setSelectedTaskIds(next.selectedIds);
  }

  /** Selects from where the selection began, or `fromTaskId`, to `taskId`. */
  function extendTaskSelection(
    fromTaskId: string | null,
    taskId: string,
    orderedIds: readonly string[],
  ) {
    if (selectedTaskIds.size === 0) anchorIdRef.current = fromTaskId;
    clickTask(taskId, { shift: true, toggle: false }, orderedIds);
  }

  function startRename(taskId: string) {
    if (selectedTaskId) setSelectedTaskId(null);
    renameDraftRef.current = null;
    setRenamingTaskId(taskId);
  }

  function clearTaskSelection() {
    anchorIdRef.current = selectedTaskId;
    setSelectedTaskIds(new Set());
  }

  function deselectTasks(taskIds: string[]) {
    setSelectedTaskIds((current) => {
      const next = new Set(current);
      for (const taskId of taskIds) next.delete(taskId);
      return next;
    });
  }

  /** Tasks cleared together share one question. */
  function askClearSchedule() {
    clearAnswerRef.current ??= new Promise<ClearScheduleChoice | null>(
      (resolve) => setClearPrompt({ resolve }),
    ).finally(() => {
      clearAnswerRef.current = null;
      setClearPrompt(null);
    });
    return clearAnswerRef.current;
  }

  function removeTasks(taskIds: string[], scope?: DeleteTaskScope) {
    void Promise.all(
      taskIds.map((taskId) => {
        const current = cachedTask(queryClient, taskId);
        if (!current) throw new Error("Task version is missing");
        return todexClient.tasks.remove(taskId, {
          version: current.version,
          transitionId: crypto.randomUUID(),
          scope,
        });
      }),
    )
      .then(() => {
        if (selectedTaskId && taskIds.includes(selectedTaskId)) {
          setSelectedTaskId(null);
        }
        deselectTasks(taskIds);
        invalidateTasks();
        toast.success(
          taskIds.length === 1
            ? "Task deleted"
            : `${taskIds.length} tasks deleted`,
        );
      })
      .catch(() => toast.error("Could not delete task"));
  }

  const value: TasksContextValue = {
    state: {
      folders,
      boards,
      tasks,
      groups,
      view,
      selectedBoard,
      selectedTask,
      selectedTaskId,
      selectedTaskIds,
      renamingTaskId,
      cursorTaskId,
      expandedIds,
      search,
      createBoardId,
    },
    actions: {
      setSelectedTaskId,
      clickTask,
      extendTaskSelection,
      startRename,
      stopRename: () => setRenamingTaskId(null),
      clearTaskSelection,
      selectTasks: (taskIds) => setSelectedTaskIds(new Set(taskIds)),
      setCursorTaskId,
      setExpandedIds,
      setSearch,
      setScheduleTargetBoardId,
      removeFolder: async (folderId) => {
        await removeFolder.mutateAsync(folderId);
      },
      createBoard: (body) => createBoard.mutateAsync(body),
      updateBoard: (spaceId, body) =>
        updateBoard.mutateAsync({ spaceId, body }),
      removeBoard: async (spaceId) => {
        await removeBoard.mutateAsync(spaceId);
      },
      createTask: (summary, parentTaskId, draft) =>
        createTask.mutateAsync({ summary, parentTaskId, ...draft }).then(
          () => true,
          () => false,
        ),
      updateTask: async (taskId, body, options) => {
        const current = cachedTask(queryClient, taskId);
        let patch = body;
        if (current && clearsRepeatingSchedule(current, body.scheduleSlots)) {
          const choice = await askClearSchedule();
          if (choice) {
            patch = { ...body, ...clearSchedulePatch(choice) };
          } else {
            const { scheduleSlots: _kept, ...rest } = body;
            if (Object.keys(rest).length === 0) return current;
            patch = rest;
          }
        }
        return updateTask.mutateAsync({
          taskId,
          body: patch,
          optimistic: options?.quiet,
          silent: options?.silent,
        });
      },
      updateTaskStatus: (taskId, status) => {
        const previousStatus = cachedTask(queryClient, taskId)?.status;
        withViewTransition(
          () =>
            updateTask.mutate(
              { taskId, body: { status }, optimistic: true },
              {
                onSuccess: (updated) => {
                  if (status !== TaskStatus.CANCELLED || !previousStatus)
                    return;
                  toast.success("Task cancelled", {
                    undo: () =>
                      updateTask.mutate({
                        taskId,
                        body: {
                          status: previousStatus,
                          version: updated.version,
                        },
                        optimistic: true,
                      }),
                  });
                },
              },
            ),
          taskId,
        );
      },
      moveTask: (taskId, body) => moveTask.mutate({ taskId, body }),
      removeTask: (taskId, scope) => removeTask.mutate({ taskId, scope }),
      removeTasks,
    },
    meta: {
      createInputRef,
      renameDraftRef,
      isLoading: foldersQuery.isLoading || boardsQuery.isLoading,
      isTasksLoading,
      isTasksStale,
    },
  };

  return (
    <TasksContext.Provider value={value}>
      {children}
      {clearPrompt ? (
        <ClearScheduleDialog onChoose={clearPrompt.resolve} />
      ) : null}
    </TasksContext.Provider>
  );
}

export function useTasks() {
  const value = use(TasksContext);
  if (!value) throw new Error("useTasks must be used within TasksProvider");
  return value;
}

export function allTasksQueryOptions(spaces: Space[]) {
  return {
    queryKey: ["tasks", "root", spaces.map((space) => space.id).join("\n")],
    queryFn: () =>
      Promise.all(
        spaces.map((space) => todexClient.tasks.list({ spaceId: space.id })),
      ).then((lists) => lists.flat()),
  };
}

export function spaceTasksQueryOptions(spaceId: string | null) {
  return {
    queryKey: ["tasks", spaceId],
    queryFn: () => todexClient.tasks.list({ spaceId: spaceId! }),
  };
}

export function scheduleTasksQueryOptions(range: ScheduleRange | null) {
  return {
    queryKey: ["tasks", "schedule", range?.scheduleFrom, range?.scheduleTo],
    queryFn: () =>
      todexClient.tasks.list(range!).then((result) => result.tasks),
  };
}

/** Repeats of the day that become tasks only once their time comes. */
export function upcomingRepeatsQueryOptions(range: ScheduleRange | null) {
  return {
    // The Calendar's key: it caches the same whole answer.
    queryKey: [
      "tasks",
      "calendar-range",
      range?.scheduleFrom,
      range?.scheduleTo,
    ],
    queryFn: () => todexClient.tasks.list(range!),
    select: (result: TaskCalendarRange) => result.previews,
  };
}

function applyOptimisticTaskPatch(
  tasks: Task[] | undefined,
  taskId: string,
  body: TaskPatch,
): Task[] | undefined {
  if (!tasks) return tasks;
  if (body.status === TaskStatus.DONE) {
    const task = tasks.find((item) => item.id === taskId);
    if (task && task.status !== TaskStatus.DONE) {
      const seeded = tasks.map((item) =>
        item.id === taskId
          ? { ...item, ...taskPatch(body), status: item.status }
          : item,
      );
      return projectCompletedTask(seeded, taskId);
    }
  }
  const statusOnly =
    body.status != null &&
    body.spaceId == null &&
    body.summary == null &&
    body.description == null &&
    body.priority == null &&
    body.dueDate === undefined &&
    body.scheduleSlots === undefined &&
    body.estimation === undefined &&
    body.acceptanceCriteria === undefined &&
    body.recurrence === undefined &&
    body.sectionId === undefined &&
    body.progressStageId === undefined &&
    body.parentTaskId === undefined &&
    body.goalId === undefined;
  if (statusOnly && body.status) {
    const task = tasks.find((item) => item.id === taskId);
    if (task && task.parentTaskId == null && task.status !== body.status) {
      const index = tasks.filter(
        (item) =>
          item.parentTaskId == null &&
          item.spaceId === task.spaceId &&
          item.status === body.status &&
          item.id !== task.id,
      ).length;
      return clearRecurrenceOnCancel(
        applyRootMove(tasks, taskId, body.status, index),
        taskId,
        body.status,
      );
    }
  }
  const patched = tasks.map((task) =>
    task.id === taskId ? { ...task, ...taskPatch(body) } : task,
  );
  return body.status
    ? clearRecurrenceOnCancel(patched, taskId, body.status)
    : patched;
}

function taskPatch(body: TaskPatch): Partial<Task> {
  const {
    scheduleSlots,
    scheduleScope: _scheduleScope,
    transitionId: _transitionId,
    ...rest
  } = body;
  return {
    ...rest,
    ...(scheduleSlots !== undefined
      ? {
          scheduleSlots: scheduleSlots.map((slot, index) => ({
            id: slot.id ?? `pending-${index}`,
            startAt: slot.startAt,
            endAt: slot.endAt,
            retiredAt: slot.retiredAt ?? null,
          })),
        }
      : {}),
  };
}

function hrefForTasksView(
  view: TasksView,
  taskKey?: string,
  parentTaskKey?: string,
): string | null {
  if (view.kind === "board") {
    return tasksUrlHelper.routing.buildBoardUrl(
      view.spaceId,
      taskKey,
      parentTaskKey,
    );
  }
  if (view.kind === "schedule") {
    return tasksUrlHelper.routing.buildScheduleUrl(view.schedule, taskKey);
  }
  return null;
}

function resolveTasksView(pathname: string, boards: Space[]): TasksView {
  const activeView = tasksUrlHelper.routing.getActiveViewFromPathname(pathname);
  if (activeView === "today" || activeView === "tomorrow") {
    return { kind: "schedule", schedule: activeView };
  }
  if (!activeView) return { kind: "none" };
  const board = boards.find((item) => item.id === activeView);
  return { kind: "board", spaceId: board?.id ?? activeView };
}

export type TasksView =
  | { kind: "none" }
  | { kind: "board"; spaceId: string }
  | { kind: "schedule"; schedule: "today" | "tomorrow" };

interface TasksContextValue {
  state: {
    folders: SpaceFolder[];
    boards: Space[];
    tasks: Task[];
    groups: Record<Task["status"], NestedTask[]>;
    view: TasksView;
    selectedBoard: Space | null;
    selectedTask: Task | null;
    selectedTaskId: string | null;
    /** Bulk selection only. The open task is `selectedTaskId`. */
    selectedTaskIds: ReadonlySet<string>;
    renamingTaskId: string | null;
    /** The task J/K, X, E and Enter act on. */
    cursorTaskId: string | null;
    /** Unfolded tasks and epics; opening a task mounts the list again, this stays. */
    expandedIds: ReadonlySet<string>;
    search: string;
    createBoardId: string | null;
  };
  actions: {
    setSelectedTaskId: (taskId: string | null) => void;
    clickTask: (
      taskId: string,
      gesture: { shift: boolean; toggle: boolean },
      orderedIds: readonly string[],
    ) => void;
    /** Grows or shrinks the selection to `taskId`, as Shift+arrows do. */
    extendTaskSelection: (
      fromTaskId: string | null,
      taskId: string,
      orderedIds: readonly string[],
    ) => void;
    startRename: (taskId: string) => void;
    stopRename: () => void;
    clearTaskSelection: () => void;
    selectTasks: (taskIds: readonly string[]) => void;
    setCursorTaskId: (taskId: string | null) => void;
    setExpandedIds: Dispatch<SetStateAction<ReadonlySet<string>>>;
    setSearch: (search: string) => void;
    setScheduleTargetBoardId: (spaceId: string) => void;
    removeFolder: (folderId: string) => Promise<void>;
    createBoard: (body: CreateSpaceBody) => Promise<Space>;
    updateBoard: (spaceId: string, body: UpdateSpaceBody) => Promise<Space>;
    removeBoard: (spaceId: string) => Promise<void>;
    /** Resolves to false when the request failed; the error is already shown. */
    createTask: (
      summary: string,
      parentTaskId: string | null,
      draft: TaskCreateDraft,
    ) => Promise<boolean>;
    updateTask: (
      taskId: string,
      body: TaskPatch,
      /** `silent` leaves reporting a failure to the caller. */
      options?: { quiet?: boolean; silent?: boolean },
    ) => Promise<Task>;
    updateTaskStatus: (taskId: string, status: Task["status"]) => void;
    moveTask: (taskId: string, body: TaskMove) => void;
    removeTask: (taskId: string, scope?: DeleteTaskScope) => void;
    removeTasks: (taskIds: string[], scope?: DeleteTaskScope) => void;
  };
  meta: {
    createInputRef: RefObject<HTMLInputElement | null>;
    /** Closing the panel remounts the page; the typed title must survive it. */
    renameDraftRef: MutableRefObject<string | null>;
    isLoading: boolean;
    isTasksLoading: boolean;
    isTasksStale: boolean;
  };
}

function draftScheduleSlots(
  draft: TaskCreateDraft,
  viewKind: string,
  scheduleQuery: { scheduleFrom: string } | null,
): { scheduleSlots: ScheduleSlotInput[] } | Record<string, never> {
  const startAt =
    draft.scheduleDate !== undefined
      ? draft.scheduleDate
      : viewKind === "schedule" && scheduleQuery
        ? scheduleQuery.scheduleFrom
        : undefined;
  if (!startAt) return {};
  return { scheduleSlots: scheduleSlotsFrom(startAt, draft.estimation) };
}

function cachedTask(
  queryClient: QueryClient,
  taskId: string,
): Task | undefined {
  const lists = queryClient.getQueriesData<Task[]>({ queryKey: ["tasks"] });
  return newestCachedTask(
    lists.map(([, data]) => (Array.isArray(data) ? data : undefined)),
    taskId,
  );
}

const MOVE_TASK_KEY = ["move-task"];

type ScheduleRange = ReturnType<typeof localDayScheduleQuery>;
type TaskPatch = Omit<UpdateTaskBody, "version"> & { version?: number };

interface ClearSchedulePrompt {
  resolve: (choice: ClearScheduleChoice | null) => void;
}

type TaskMove = Omit<MoveTaskBody, "version" | "transitionId">;
