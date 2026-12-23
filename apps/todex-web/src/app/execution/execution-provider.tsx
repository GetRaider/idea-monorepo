"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ExecutionCurrent,
  ExecutionQueueItem,
  ExecutionSession,
  ExecutionState,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  focusSeconds,
  sessionElapsedSeconds,
  type FocusMode,
} from "./execution-time";
import { useSessionPreferences } from "./session-preferences";
import { playSessionSignal } from "./session-signal";
import type { FinishedSession } from "./session-summary";
import { useGoalAlert } from "./use-goal-alert";

const ExecutionContext = createContext<ExecutionContextValue | null>(null);

export function ExecutionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const queryClient = useQueryClient();
  const onExecution = pathname.startsWith("/execution");
  const stateQuery = useQuery({
    queryKey: ["execution", "state"],
    queryFn: () => todexClient.execution.state(),
  });
  const sessionsQuery = useQuery({
    queryKey: ["execution", "sessions"],
    queryFn: () => todexClient.execution.sessions(),
    enabled: onExecution,
  });
  const session = stateQuery.data?.session ?? null;
  const tasks = stateQuery.data?.tasks ?? [];
  const focusedTaskId = stateQuery.data?.focusedTaskId ?? null;
  const focused = tasks.find((task) => task.id === focusedTaskId) ?? null;
  const tracking = tasks.some((task) =>
    task.intervals.some((interval) => interval.endedAt == null),
  );
  const { preferences } = useSessionPreferences();
  const defaultFocus: StoredFocus = {
    mode: preferences.clock,
    goalMinutes: preferences.goalMinutes,
  };
  /** What was picked for this session; null follows the defaults. */
  const [pickedFocus, setPickedFocus] = useState<StoredFocus | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const { mode, goalMinutes } = pickedFocus ?? defaultFocus;
  const [trackedTaskId, setTrackedTaskId] = useState(focused?.id ?? null);
  const [now, setNow] = useState(() => Date.now());
  const [syncedAt, setSyncedAt] = useState(() => Date.now());
  const [intervalKey, setIntervalKey] = useState("");
  const nextIntervalKey =
    focused?.intervals
      .map((interval) => `${interval.startedAt}:${interval.endedAt ?? ""}`)
      .join("|") ?? "";
  if (
    (focused?.id ?? null) !== trackedTaskId ||
    nextIntervalKey !== intervalKey
  ) {
    setTrackedTaskId(focused?.id ?? null);
    setIntervalKey(nextIntervalKey);
    setSyncedAt(Date.now());
    setNow(Date.now());
  }

  useEffect(() => {
    const stored = readStoredFocus();
    if (stored) setPickedFocus(stored);
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    writeStoredFocus(pickedFocus);
  }, [pickedFocus, storageReady]);

  // Discard what was picked for an earlier session when opening Preparation.
  const [initialGoalChecked, setInitialGoalChecked] = useState(false);
  useEffect(() => {
    if (!storageReady || stateQuery.isLoading || initialGoalChecked) return;
    setInitialGoalChecked(true);
    if (!session) setPickedFocus(null);
  }, [storageReady, stateQuery.isLoading, initialGoalChecked, session]);

  // The next session starts from the defaults and its own scope.
  const [previousSessionId, setPreviousSessionId] = useState<string | null>(
    null,
  );
  if (previousSessionId !== (session?.id ?? null)) {
    if (previousSessionId !== null && session == null) {
      setPickedFocus(null);
    }
    setPreviousSessionId(session?.id ?? null);
  }

  useEffect(() => {
    if (!tracking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [tracking, focused?.id]);

  function invalidate() {
    return queryClient.invalidateQueries({ queryKey: ["execution"] });
  }

  const [finishedSession, setFinishedSession] =
    useState<FinishedSession | null>(null);

  const executeTask = useMutation({
    mutationFn: (taskIds: string[]) =>
      todexClient.execution.execute({ taskIds }),
    onSuccess: () => {
      // Later changes of the defaults leave a running session alone.
      setPickedFocus({ mode, goalMinutes });
      playSessionSignal("start");
      return invalidate();
    },
    onError: (error) =>
      toast.error(readError(error, "Could not execute the task")),
  });
  const focusTask = useMutation({
    mutationFn: (taskId: string) => todexClient.execution.focus({ taskId }),
    onSuccess: invalidate,
    onError: (error) => toast.error(readError(error, "Could not switch task")),
  });
  const pause = useMutation({
    mutationFn: () => todexClient.execution.pause(),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not pause execution")),
  });
  const resume = useMutation({
    mutationFn: () => todexClient.execution.resume(),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not resume execution")),
  });
  const setCounting = useMutation({
    mutationFn: ({
      taskId,
      counting,
    }: {
      taskId: string;
      counting: boolean;
    }) =>
      counting
        ? todexClient.execution.track({ taskId })
        : todexClient.execution.release({ taskId }),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not change what time counts for")),
  });
  const addTask = useMutation({
    mutationFn: (taskId: string) => todexClient.execution.addTask({ taskId }),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not add the task to the session")),
  });
  const saveNotes = useMutation({
    mutationFn: ({ sessionId, notes }: { sessionId: string; notes: string }) =>
      todexClient.execution.updateSession(sessionId, { notes }),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not save the notes")),
  });
  const updateSession = useMutation({
    mutationFn: ({ sessionId, change }: SessionUpdate) =>
      todexClient.execution.updateSession(sessionId, change),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not update the session")),
  });
  const deleteSession = useMutation({
    mutationFn: (sessionId: string) =>
      todexClient.execution.deleteSession(sessionId),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not delete the session")),
  });
  const removeQueued = useMutation({
    mutationFn: (taskId: string) => todexClient.execution.removeQueued(taskId),
    onSuccess: invalidate,
    onError: (error) =>
      toast.error(readError(error, "Could not remove the queued task")),
  });
  const reorder = useMutation({
    mutationFn: (taskIds: string[]) =>
      todexClient.execution.reorder({ taskIds }),
    onMutate: async (taskIds) => {
      await queryClient.cancelQueries({ queryKey: ["execution", "state"] });
      const previous = queryClient.getQueryData<ExecutionState>([
        "execution",
        "state",
      ]);
      if (previous) {
        const items = new Map(
          previous.queue.map((item) => [item.taskId, item]),
        );
        queryClient.setQueryData<ExecutionState>(["execution", "state"], {
          ...previous,
          queue: taskIds.flatMap((taskId, index) => {
            const item = items.get(taskId);
            return item ? [{ ...item, position: index }] : [];
          }),
        });
      }
      return { previous };
    },
    onError: (error, _taskIds, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["execution", "state"], context.previous);
      }
      toast.error(readError(error, "Could not reorder the queue"));
    },
    onSettled: invalidate,
  });
  const complete = useMutation({
    mutationFn: () => todexClient.execution.complete(),
    onSuccess: () => {
      playSessionSignal("end");
      return invalidate();
    },
    onError: (error) =>
      toast.error(readError(error, "Could not finish the session")),
  });
  const elapsedSeconds = focused
    ? focused.actualTime +
      (tracking ? Math.max(0, Math.floor((now - syncedAt) / 1000)) : 0)
    : 0;
  const sessionElapsed = sessionElapsedSeconds(tasks, new Date(now));
  const estimateMinutes =
    tasks.reduce((sum, task) => sum + task.estimation, 0) || null;
  useGoalAlert({
    ready: storageReady,
    sessionId: session?.id ?? null,
    mode,
    goalMinutes: goalMinutes ?? estimateMinutes,
    elapsedSeconds: sessionElapsed,
  });
  const shownSeconds =
    mode === "timer" && goalMinutes == null && estimateMinutes == null
      ? null
      : focusSeconds({
          mode,
          elapsedSeconds: sessionElapsed,
          goalMinutes: goalMinutes ?? estimateMinutes ?? 0,
        });

  const value: ExecutionContextValue = {
    state: {
      session,
      tasks,
      focused,
      queue: stateQuery.data?.queue ?? [],
      sessions: sessionsQuery.data ?? [],
      finishedSession,
      isLoading:
        stateQuery.isLoading || (onExecution && sessionsQuery.isLoading),
      isPending:
        stateQuery.isPending || (onExecution && sessionsQuery.isPending),
      isError: stateQuery.isError || (onExecution && sessionsQuery.isError),
    },
    actions: {
      execute: (taskIds, onStarted) =>
        executeTask.mutate(taskIds, { onSuccess: onStarted }),
      focus: (taskId) => focusTask.mutate(taskId),
      pause: () => pause.mutate(),
      resume: () => resume.mutate(),
      removeQueued: (taskId) => removeQueued.mutate(taskId),
      updateSession: (sessionId, change) =>
        updateSession.mutate({ sessionId, change }),
      deleteSession: (sessionId) => deleteSession.mutate(sessionId),
      reorder: (taskIds) => reorder.mutate(taskIds),
      setCounting: (taskId, counting) =>
        setCounting.mutate({ taskId, counting }),
      addTask: (taskId) => addTask.mutate(taskId),
      saveNotes: (sessionId, notes) => {
        // At once, so notes reopened before the request ends are not the old ones.
        queryClient.setQueryData<ExecutionState>(
          ["execution", "state"],
          (current) =>
            current?.session?.id === sessionId
              ? { ...current, session: { ...current.session, notes } }
              : current,
        );
        saveNotes.mutate({ sessionId, notes });
      },
      finish: () => {
        if (!session || complete.isPending) return;
        const finishedAt = new Date();
        const finished: FinishedSession = {
          session,
          tasks,
          mode,
          goalMinutes: goalMinutes ?? estimateMinutes,
          elapsedSeconds: sessionElapsedSeconds(tasks, finishedAt),
          finishedAt,
        };
        complete.mutate(undefined, {
          onSuccess: () => setFinishedSession(finished),
        });
      },
      closeSummary: () => setFinishedSession(null),
      setMode: (next: FocusMode) => setPickedFocus({ mode: next, goalMinutes }),
      setGoalMinutes: (minutes: number | null) =>
        setPickedFocus({ mode, goalMinutes: minutes }),
    },
    meta: {
      isFinishing: complete.isPending,
      isExecuting: executeTask.isPending,
      now: new Date(now),
      tracking,
      mode,
      goalMinutes: goalMinutes ?? estimateMinutes,
      elapsedSeconds,
      sessionElapsedSeconds: sessionElapsed,
      shownSeconds,
    },
  };

  return (
    <ExecutionContext.Provider value={value}>
      {children}
    </ExecutionContext.Provider>
  );
}

export function useExecution() {
  const value = use(ExecutionContext);
  if (!value)
    throw new Error("useExecution must be used within ExecutionProvider");
  return value;
}

function readError(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

function readStoredFocus(): StoredFocus | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(FOCUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredFocus>;
    if (parsed.mode !== "timer" && parsed.mode !== "stopwatch") return null;
    const goalMinutes =
      typeof parsed.goalMinutes === "number" &&
      Number.isFinite(parsed.goalMinutes)
        ? Math.min(
            MAX_STORED_GOAL_MINUTES,
            Math.max(1, Math.floor(parsed.goalMinutes)),
          )
        : null;
    return { mode: parsed.mode, goalMinutes };
  } catch {
    return null;
  }
}

function writeStoredFocus(focus: StoredFocus | null) {
  if (typeof window === "undefined") return;
  if (!focus) {
    window.sessionStorage.removeItem(FOCUS_STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(focus));
}

interface ExecutionContextValue {
  state: {
    session: ExecutionSession | null;
    tasks: ExecutionCurrent[];
    focused: ExecutionCurrent | null;
    queue: ExecutionQueueItem[];
    sessions: ExecutionSession[];
    /** Set while its summary is open. */
    finishedSession: FinishedSession | null;
    isLoading: boolean;
    isPending: boolean;
    isError: boolean;
  };
  actions: {
    execute: (taskIds: string[], onStarted?: () => void) => void;
    focus: (taskId: string) => void;
    pause: () => void;
    resume: () => void;
    removeQueued: (taskId: string) => void;
    updateSession: (sessionId: string, change: SessionUpdate["change"]) => void;
    deleteSession: (sessionId: string) => void;
    reorder: (taskIds: string[]) => void;
    /** Starts or stops time for one task of the running session. */
    setCounting: (taskId: string, counting: boolean) => void;
    addTask: (taskId: string) => void;
    saveNotes: (sessionId: string, notes: string) => void;
    /** Ends the session at once; the summary follows. */
    finish: () => void;
    closeSummary: () => void;
    setMode: (mode: FocusMode) => void;
    setGoalMinutes: (minutes: number | null) => void;
  };
  meta: {
    isFinishing: boolean;
    isExecuting: boolean;
    /** Ticks every second while time is counted. */
    now: Date;
    tracking: boolean;
    mode: FocusMode;
    /** The chosen goal; without one, the estimates of the running session. */
    goalMinutes: number | null;
    elapsedSeconds: number;
    sessionElapsedSeconds: number;
    shownSeconds: number | null;
  };
}

const FOCUS_STORAGE_KEY = "todex.execution.focus";
const MAX_STORED_GOAL_MINUTES = 24 * 60;

interface SessionUpdate {
  sessionId: string;
  change: { startedAt?: string; endedAt?: string; notes?: string };
}

interface StoredFocus {
  mode: FocusMode;
  goalMinutes: number | null;
}
