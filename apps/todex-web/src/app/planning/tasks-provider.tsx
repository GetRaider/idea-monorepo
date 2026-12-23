"use client";

import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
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
  Space,
  SpaceFolder,
  UpdateSpaceBody,
  UpdateSpaceFolderBody,
  UpdateTaskBody,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { TASKS_ROOT_VIEW_ID, tasksUrlHelper } from "@/helpers/tasks-url.helper";

import {
  applyRootMove,
  groupRootsByStatus,
  projectCompletedTask,
  localDayScheduleQuery,
  nestTasks,
  scheduleSlotsFrom,
  type NestedTask,
  type TaskCreateDraft,
  newestCachedTask,
} from "./task-helpers";
import { COUNTERS_QUERY_KEY } from "./counters/use-counters";
import { BLOCKED_TASKS_QUERY_KEY } from "./use-task-blockers";
import type { DeleteTaskScope } from "./delete-task-dialog";
import { applyTaskClick, selectionForContextTarget } from "./task-selection";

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
  const renameDraftRef = useRef<string | null>(null);
  const anchorIdRef = useRef<string | null>(null);
  const [search, setSearch] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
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

  const rootTasksQuery = useQuery({
    ...allTasksQueryOptions(boards),
    enabled: view.kind === "root" && boards.length > 0,
    placeholderData: keepPreviousData,
  });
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
    if (view.kind === "root") return rootTasksQuery.data ?? [];
    return boardTasksQuery.data ?? [];
  }, [
    view.kind,
    scheduleTasksQuery.data,
    rootTasksQuery.data,
    boardTasksQuery.data,
  ]);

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
      : view.kind === "root"
        ? boards.length > 0 && rootTasksQuery.isLoading
        : boardTasksQuery.isLoading;
  const isTasksStale =
    view.kind === "schedule"
      ? scheduleTasksQuery.isPlaceholderData
      : view.kind === "root"
        ? rootTasksQuery.isPlaceholderData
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
    if (view.kind === "root" || view.kind === "none") {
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

  const invalidateTasks = () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: BLOCKED_TASKS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["relations"] });
    // The queue and the running session show the same tasks.
    void queryClient.invalidateQueries({ queryKey: ["execution"] });
    // Completing, reopening or deleting a Task changes linked Counters.
    void queryClient.invalidateQueries({ queryKey: COUNTERS_QUERY_KEY });
  };

  const invalidateSpaces = () => {
    void queryClient.invalidateQueries({ queryKey: ["space-folders"] });
    void queryClient.invalidateQueries({ queryKey: ["boards"] });
  };

  const createFolder = useMutation({
    mutationFn: (name: string) => todexClient.spaceFolders.create({ name }),
    onSuccess: (folder) => {
      queryClient.setQueryData<SpaceFolder[]>(["space-folders"], (current) =>
        current ? [...current, folder] : [folder],
      );
      toast.success(`Folder "${folder.name}" created`);
    },
    onError: () => toast.error("Could not create folder"),
  });

  const updateFolder = useMutation({
    mutationFn: (input: { folderId: string; body: UpdateSpaceFolderBody }) =>
      todexClient.spaceFolders.update(input.folderId, input.body),
    onSuccess: (folder) => {
      invalidateSpaces();
      toast.success(`Folder "${folder.name}" saved`);
    },
    onError: () => toast.error("Could not save folder"),
  });

  const removeFolder = useMutation({
    mutationFn: (folderId: string) => todexClient.spaceFolders.remove(folderId),
    onSuccess: () => {
      invalidateSpaces();
      toast.success("Folder deleted");
    },
    onError: () => toast.error("Could not delete folder"),
  });

  const createBoard = useMutation({
    mutationFn: (input: {
      name: string;
      folderId: string | null;
      quiet?: boolean;
      color?: string;
    }) =>
      todexClient.spaces.create({
        name: input.name,
        folderId: input.folderId,
        ...(input.color ? { color: input.color as Space["color"] } : {}),
      }),
    onSuccess: (board, input) => {
      queryClient.setQueryData<Space[]>(["boards"], (current) =>
        current ? [...current, board] : [board],
      );
      if (input.quiet) return;
      toast.success(`Space "${board.name}" created`);
      router.push(tasksUrlHelper.routing.buildBoardUrl(board.id));
    },
    onError: (_error, input) => {
      if (input.quiet) didEnsureInboxRef.current = false;
      toast.error("Could not create space");
    },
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
    createBoard,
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
        router.push(tasksUrlHelper.routing.buildRootUrl());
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
      queryClient.setQueriesData<Task[]>({ queryKey: ["tasks"] }, (current) => {
        if (!current) return current;
        const task = current.find((item) => item.id === input.taskId);
        if (!task || task.parentTaskId) return current;
        if (
          input.body.status === TaskStatus.DONE &&
          task.status !== TaskStatus.DONE
        ) {
          return projectCompletedTask(current, input.taskId);
        }
        const index =
          input.body.index ??
          current.filter(
            (item) =>
              item.parentTaskId == null &&
              item.spaceId === task.spaceId &&
              item.status === input.body.status &&
              item.id !== task.id,
          ).length;
        return clearRecurrenceOnCancel(
          applyRootMove(current, input.taskId, input.body.status, index),
          input.taskId,
          input.body.status,
        );
      });
      return { previous };
    },
    onError: (_error, _input, context) => {
      context?.previous?.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not move task");
    },
    onSettled: () => {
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
    if (next.opens) {
      setSelectedTaskId(taskId);
      return;
    }
    anchorIdRef.current = next.anchorId;
    setSelectedTaskIds(next.selectedIds);
  }

  function startRename(taskId: string) {
    if (selectedTaskId) setSelectedTaskId(null);
    renameDraftRef.current = null;
    setRenamingTaskId(taskId);
  }

  function focusTaskSelection(taskId: string) {
    setSelectedTaskIds((current) => selectionForContextTarget(current, taskId));
    anchorIdRef.current = taskId;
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
      search,
      createBoardId,
      isCreateDialogOpen,
    },
    actions: {
      setSelectedTaskId,
      clickTask,
      startRename,
      stopRename: () => setRenamingTaskId(null),
      focusTaskSelection,
      clearTaskSelection,
      selectTasks: (taskIds) => setSelectedTaskIds(new Set(taskIds)),
      setCursorTaskId,
      setSearch,
      setScheduleTargetBoardId,
      openCreateDialog: () => setIsCreateDialogOpen(true),
      closeCreateDialog: () => setIsCreateDialogOpen(false),
      createFolder: (name) => createFolder.mutateAsync(name),
      updateFolder: (folderId, body) =>
        updateFolder.mutateAsync({ folderId, body }),
      removeFolder: async (folderId) => {
        await removeFolder.mutateAsync(folderId);
      },
      createBoard: (name, folderId, color) =>
        createBoard.mutateAsync({ name, folderId, color }),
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
      updateTask: (taskId, body, options) =>
        updateTask.mutateAsync({
          taskId,
          body,
          optimistic: options?.quiet,
          silent: options?.silent,
        }),
      updateTaskStatus: (taskId, status) => {
        const previousStatus = cachedTask(queryClient, taskId)?.status;
        updateTask.mutate(
          { taskId, body: { status }, optimistic: true },
          {
            onSuccess: (updated) => {
              if (status !== TaskStatus.CANCELLED || !previousStatus) return;
              toast.success("Task cancelled", {
                undo: () =>
                  updateTask.mutate({
                    taskId,
                    body: { status: previousStatus, version: updated.version },
                    optimistic: true,
                  }),
              });
            },
          },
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
    <TasksContext.Provider value={value}>{children}</TasksContext.Provider>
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
  const { scheduleSlots, transitionId: _transitionId, ...rest } = body;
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

function clearRecurrenceOnCancel(
  tasks: Task[],
  taskId: string,
  status: Task["status"],
): Task[] {
  if (status !== TaskStatus.CANCELLED) return tasks;
  return tasks.map((task) =>
    task.id === taskId ? { ...task, recurrence: null } : task,
  );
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
  if (!/^\/planning(?:\/|$)/.test(pathname)) return { kind: "none" };
  const activeView = tasksUrlHelper.routing.getActiveViewFromPathname(pathname);
  if (activeView === "today" || activeView === "tomorrow") {
    return { kind: "schedule", schedule: activeView };
  }
  if (activeView === TASKS_ROOT_VIEW_ID || activeView === "") {
    return { kind: "root" };
  }
  const board = boards.find((item) => item.id === activeView);
  return { kind: "board", spaceId: board?.id ?? activeView };
}

export type TasksView =
  | { kind: "none" }
  | { kind: "root" }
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
    search: string;
    createBoardId: string | null;
    isCreateDialogOpen: boolean;
  };
  actions: {
    setSelectedTaskId: (taskId: string | null) => void;
    clickTask: (
      taskId: string,
      gesture: { shift: boolean; toggle: boolean },
      orderedIds: readonly string[],
    ) => void;
    startRename: (taskId: string) => void;
    stopRename: () => void;
    focusTaskSelection: (taskId: string) => void;
    clearTaskSelection: () => void;
    selectTasks: (taskIds: readonly string[]) => void;
    setCursorTaskId: (taskId: string | null) => void;
    setSearch: (search: string) => void;
    setScheduleTargetBoardId: (spaceId: string) => void;
    openCreateDialog: () => void;
    closeCreateDialog: () => void;
    createFolder: (name: string) => Promise<SpaceFolder>;
    updateFolder: (
      folderId: string,
      body: UpdateSpaceFolderBody,
    ) => Promise<SpaceFolder>;
    removeFolder: (folderId: string) => Promise<void>;
    createBoard: (
      name: string,
      folderId: string | null,
      color?: string,
    ) => Promise<Space>;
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
    createInputRef: RefObject<HTMLInputElement>;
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

type ScheduleRange = ReturnType<typeof localDayScheduleQuery>;
type TaskPatch = Omit<UpdateTaskBody, "version"> & { version?: number };
type TaskMove = Omit<MoveTaskBody, "version" | "transitionId">;
