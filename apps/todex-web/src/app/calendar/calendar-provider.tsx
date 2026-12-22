"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  AutoscaleLock,
  RescalePreview,
  CalendarEvent,
  CalendarEventTemplate,
  CalendarTaskLink,
  ExecutionCalendar,
  ScheduleSlot,
  ScheduleSlotInput,
  Task,
  TaskCalendarPreview,
  TaskRecurrence,
  Space,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import type { CalendarMode, CalendarVisibility } from "./calendar-blocks";
import { applyScopeEdit, formatWallDate } from "@repo/api/todex";

import { deviceTimeZone } from "./calendar-datetime";
import { startGooglePulling } from "./google-pull-poller";
import { repeatCandidates } from "./calendar-task-events";
import type { DeleteTaskScope } from "../planning/delete-task-dialog";
import {
  SeriesScopeDialog,
  seriesEditRequest,
  type SeriesScope,
} from "./calendar-series-scope";
import {
  DISTRIBUTION_QUERY_KEY,
  anchorMovedToday,
} from "./time-distribution-helpers";

import { applyCalendarQueryData } from "@lib/optimistic-cache";
import { todexClient } from "@lib/todex-client";

const CalendarContext = createContext<CalendarContextValue | null>(null);
const CALENDAR_HOME = "/planning/calendar";

/** Google changes show up within a minute; Google push notifications replace this once the app runs in production. */
const GOOGLE_PULL_INTERVAL_MS = 60_000;

export function CalendarProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [range, setRange] = useState(initialRange);
  const [visibility, setVisibility] =
    useState<CalendarVisibility>(DEFAULT_VISIBILITY);
  const [mode, setModeState] = useState<CalendarMode>("planned");
  const [dayCount, setDayCountState] = useState(7);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [focusRequest, setFocusRequest] = useState<CalendarFocusRequest | null>(
    null,
  );
  const [scheduleOpen, setScheduleOpenState] = useState(false);
  const [timeOpen, setTimeOpenState] = useState(false);
  const [rescale, setRescale] = useState<RescalePreview | null>(null);
  const [lastApplied, setLastApplied] = useState<{
    date: string;
    timeZone: string;
  } | null>(null);
  const [rescaleRequest, setRescaleRequest] = useState<RescaleTarget | null>(
    null,
  );
  const [composer, setComposer] = useState<CalendarComposer | null>(null);
  const [scopePrompt, setScopePrompt] = useState<{
    canSplit: boolean;
    taskRepeat: boolean;
    resolve: (scope: SeriesScope | null) => void;
  } | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(
    null,
  );
  const routeEventId = eventIdFromPath(pathname);
  const occurrence = searchParams.get("occurrence");
  const selectedTaskId = routeEventId ? null : searchParams.get("task");

  useEffect(
    () =>
      startGooglePulling({
        pull: todexClient.calendar.google.pull,
        onChanged: () =>
          void queryClient.invalidateQueries({ queryKey: ["calendar-events"] }),
        intervalMs: GOOGLE_PULL_INTERVAL_MS,
        page: document,
        focusTarget: window,
        isVisible: () => document.visibilityState === "visible",
      }),
    [queryClient],
  );

  const eventsQuery = useQuery({
    queryKey: ["calendar-events", range.from, range.to],
    queryFn: () => todexClient.calendar.events.list(range),
    placeholderData: keepPreviousData,
  });
  // Under "calendar-events" so every event change refreshes the links too.
  const taskLinksQuery = useQuery({
    queryKey: ["calendar-events", "task-links"],
    queryFn: todexClient.calendar.events.taskLinks,
  });
  const locksQuery = useQuery({
    queryKey: ["calendar-autoscale-locks"],
    queryFn: todexClient.calendar.autoscaleLocks.list,
  });
  const templatesQuery = useQuery({
    queryKey: ["calendar-templates"],
    queryFn: () => todexClient.calendar.templates.list(),
  });
  const boardsQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const scheduleQuery = useQuery({
    queryKey: ["tasks", "schedule", range.from, range.to],
    queryFn: () =>
      todexClient.tasks.list({
        scheduleFrom: range.from,
        scheduleTo: range.to,
      }),
    placeholderData: keepPreviousData,
  });
  const tasksQuery = useQuery({
    queryKey: [
      "calendar-tasks",
      boardsQuery.data?.map((board) => board.id).join(","),
    ],
    enabled: Boolean(boardsQuery.data),
    queryFn: async () => {
      const boards = boardsQuery.data ?? [];
      const groups = await Promise.all(
        boards.map((board) => todexClient.tasks.list({ spaceId: board.id })),
      );
      return groups.flat();
    },
    placeholderData: keepPreviousData,
  });
  const timeZone = deviceTimeZone();
  const spaceColorKey = (boardsQuery.data ?? [])
    .map((board) => `${board.id}:${board.color}`)
    .join(",");
  const sessionsQuery = useQuery({
    queryKey: [
      "calendar-sessions",
      range.from,
      range.to,
      timeZone,
      spaceColorKey,
    ],
    enabled: mode === "actual" || mode === "both",
    queryFn: () =>
      todexClient.execution.calendar({
        from: range.from,
        to: range.to,
        timeZone,
      }),
    refetchInterval: (query) =>
      query.state.data?.sessions.some((session) =>
        session.slices.some((slice) => slice.endedAt == null),
      )
        ? 30_000
        : false,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const storedMode = readStorage(MODE_KEY);
    const storedCount = Number(readStorage(DAY_KEY));
    if (
      storedMode === "planned" ||
      storedMode === "actual" ||
      storedMode === "both"
    ) {
      setModeState(storedMode);
    }
    if (Number.isInteger(storedCount) && storedCount >= 1 && storedCount <= 7) {
      setDayCountState(storedCount);
    }
    setPreferencesReady(true);
  }, []);

  const selectedEvent =
    eventsQuery.data?.find((event) => event.id === routeEventId) ?? null;
  const selectedTask =
    tasksQuery.data?.find((task) => task.id === selectedTaskId) ?? null;

  const invalidateEvents = useCallback(() => {
    // A rescale preview was built from the old events, and undo only covers
    // the last apply until something else changes.
    setRescale(null);
    setLastApplied(null);
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ["calendar-events"] }),
      queryClient.invalidateQueries({ queryKey: ["calendar-overview"] }),
      // Linked tasks move to their event's time on the server.
      queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] }),
      queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    ]);
  }, [queryClient]);

  const runPreview = useCallback(async (request: RescaleTarget) => {
    try {
      const preview = await todexClient.calendar.autoscale.preview(request);
      setRescale(preview);
      setRescaleRequest(request);
      setFocusRequest({ date: preview.dayStart, id: Date.now() });
      return preview;
    } catch (error) {
      toast.error("Could not preview the rescale");
      throw error;
    }
  }, []);

  const undoRescale = useCallback(
    async (target: { date: string; timeZone: string }) => {
      try {
        await todexClient.calendar.autoscale.undo(target);
      } catch {
        toast.error("Could not undo the rescale");
        return;
      }
      toast.success("Rescale undone");
      await invalidateEvents();
    },
    [invalidateEvents],
  );

  const invalidateLocks = () =>
    queryClient.invalidateQueries({ queryKey: ["calendar-autoscale-locks"] });
  const createLock = useMutation({
    mutationFn: (input: {
      eventId: string;
      fromDate: string;
      untilDate: string | null;
    }) =>
      todexClient.calendar.autoscaleLocks.create(input.eventId, {
        fromDate: input.fromDate,
        untilDate: input.untilDate,
      }),
    onSuccess: invalidateLocks,
    onError: () => toast.error("Could not lock the event"),
  });
  const removeLock = useMutation({
    mutationFn: todexClient.calendar.autoscaleLocks.remove,
    onSuccess: invalidateLocks,
    onError: () => toast.error("Could not remove the lock"),
  });

  const createEvent = useMutation({
    mutationFn: todexClient.calendar.events.create,
    onSuccess: invalidateEvents,
    onError: () => toast.error("Could not create the event"),
  });
  const distributionQuery = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
  });
  const updateEvent = useMutation({
    mutationFn: (input: { eventId: string; body: unknown }) =>
      todexClient.calendar.events.update(input.eventId, input.body),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["calendar-events"] });
      const previous = queryClient.getQueriesData({
        queryKey: ["calendar-events"],
      });
      const body = eventBody(input.body);
      queryClient.setQueriesData({ queryKey: ["calendar-events"] }, (current) =>
        applyCalendarQueryData(current, input.eventId, body),
      );
      return { previous };
    },
    onSuccess: (event) => {
      const timeZone = deviceTimeZone();
      const today = formatWallDate(new Date(), timeZone);
      if (
        anchorMovedToday(
          event,
          distributionQuery.data?.dayBounds ?? [],
          today,
          timeZone,
        )
      ) {
        toast("Your day's start or end moved", {
          action: {
            label: "Preview rescale",
            onClick: () =>
              void runPreview({ date: today, timeZone }).catch(() => undefined),
          },
        });
      }
    },
    onError: (_error, _input, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      toast.error("Could not update the event");
    },
    onSettled: () => invalidateEvents(),
  });
  const removeEvent = useMutation({
    mutationFn: (input: {
      eventId: string;
      scope?: "instance" | "series";
      originalStart?: string;
      notifyGuests?: boolean;
    }) => todexClient.calendar.events.remove(input.eventId, input),
    onSuccess: async () => {
      await invalidateEvents();
      router.push(CALENDAR_HOME);
    },
    onError: () => toast.error("Could not delete the event"),
  });
  const createTemplate = useMutation({
    mutationFn: todexClient.calendar.templates.create,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["calendar-templates"] }),
    onError: () => toast.error("Could not save the template"),
  });
  const updateTemplate = useMutation({
    mutationFn: (input: { templateId: string; body: unknown }) =>
      todexClient.calendar.templates.update(input.templateId, input.body),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["calendar-templates"] }),
    onError: () => toast.error("Could not update the template"),
  });
  const removeTemplate = useMutation({
    mutationFn: todexClient.calendar.templates.remove,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["calendar-templates"] }),
    onError: () => toast.error("Could not delete the template"),
  });
  const createTask = useMutation({
    mutationFn: (body: CalendarTaskCreate) =>
      todexClient.tasks.create({
        spaceId: body.spaceId,
        summary: body.title,
        description: body.description ?? "",
        estimation: Math.max(
          1,
          Math.round(
            (Date.parse(body.endAt) - Date.parse(body.startAt)) / 60_000,
          ),
        ),
        scheduleSlots: [{ startAt: body.startAt, endAt: body.endAt }],
        recurrence: body.recurrence ?? null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => toast.error("Could not create the task"),
  });
  const updateTask = useMutation({
    mutationFn: (input: {
      taskId: string;
      slotId?: string | null;
      startAt?: string;
      endAt?: string;
      estimation?: number;
      summary?: string;
      status?: Task["status"];
      priority?: Task["priority"];
      spaceId?: string;
    }) => {
      const task = (tasksQuery.data ?? []).find(
        (item) => item.id === input.taskId,
      );
      if (!task) throw new Error("Task version is missing");
      return todexClient.tasks.update(input.taskId, {
        version: task.version,
        ...(input.startAt && input.endAt
          ? {
              scheduleSlots: nextScheduleSlots(
                task.scheduleSlots,
                input.slotId ?? null,
                input.startAt,
                input.endAt,
              ),
            }
          : {}),
        ...(input.estimation !== undefined
          ? { estimation: input.estimation }
          : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        // Closing a task commits its lifecycle, which the server keys by transition.
        ...(input.status === "done" || input.status === "cancelled"
          ? { transitionId: crypto.randomUUID() }
          : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.spaceId !== undefined ? { spaceId: input.spaceId } : {}),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => toast.error("Could not update the task"),
  });
  const removeTask = useMutation({
    mutationFn: ({
      taskId,
      scope,
    }: {
      taskId: string;
      scope?: DeleteTaskScope;
    }) => {
      const task = (tasksQuery.data ?? []).find((item) => item.id === taskId);
      if (!task) throw new Error("Task version is missing");
      return todexClient.tasks.remove(taskId, {
        version: task.version,
        transitionId: crypto.randomUUID(),
        scope,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] });
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => toast.error("Could not delete the task"),
  });

  /**
   * Gives one-off tasks the event's repeat rule. The server already moved each
   * onto the event's next occurrence, which becomes the series' first.
   */
  const repeatWithEvent = useCallback(
    async (taskIds: string[], rule: TaskRecurrence, spaceId: string | null) => {
      if (!spaceId) return;
      try {
        const fresh = await todexClient.tasks.list({ spaceId });
        for (const taskId of taskIds) {
          const task = fresh.find((item) => item.id === taskId);
          if (!task) continue;
          await todexClient.tasks.update(taskId, {
            version: task.version,
            recurrence: rule,
          });
        }
      } catch {
        toast.error("Could not make the task repeat");
      } finally {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] }),
          queryClient.invalidateQueries({ queryKey: ["tasks"] }),
          queryClient.invalidateQueries({ queryKey: ["calendar-events"] }),
        ]);
      }
    },
    [queryClient],
  );

  const askScope = useCallback(
    async (canSplit: boolean, taskRepeat = false) => {
      const scope = await new Promise<SeriesScope | null>((resolve) =>
        setScopePrompt({ canSplit, taskRepeat, resolve }),
      );
      setScopePrompt(null);
      return scope;
    },
    [],
  );

  const editEvent = useCallback(
    async (
      eventId: string,
      originalStart: string | null,
      body: Record<string, unknown>,
      forceScope?: SeriesScope,
    ) => {
      const events = eventsQuery.data ?? [];
      const row = events.find((event) => event.id === eventId);
      const master = row?.seriesEventId
        ? events.find((event) => event.id === row.seriesEventId)
        : row;
      const occurrence = row?.seriesEventId ? row.originalStart : originalStart;
      const repeating = Boolean(
        master && occurrence && (master.recurrence || master.rawRrule),
      );
      if (!row || !master || !occurrence || !repeating) {
        return updateEvent.mutateAsync({
          eventId,
          body: { ...body, scope: "series" },
        });
      }
      // New one-off tasks: the choice also says whether they repeat with the event.
      const oneOff = repeatCandidates(
        body,
        row.taskScope,
        tasksQuery.data ?? [],
      );
      const rule = master.recurrence;
      const taskRepeat = oneOff.length > 0 && rule != null;
      const scope = forceScope ?? (await askScope(Boolean(rule), taskRepeat));
      if (!scope) return null;
      if (scope === "instance" && row.seriesEventId) {
        return updateEvent.mutateAsync({
          eventId: row.id,
          body: { ...body, scope: "series" },
        });
      }
      // An edited occurrence can show a different scope than its series: send
      // the series only what was added or removed here, not this list.
      const seriesBody =
        Array.isArray(body.taskScope) && row.id !== master.id
          ? {
              ...body,
              taskScope: applyScopeEdit(
                master.taskScope,
                row.taskScope,
                body.taskScope as string[],
              ),
            }
          : body;
      const request = seriesEditRequest(scope, master, occurrence, seriesBody);
      const saved = await updateEvent.mutateAsync({
        eventId: request.eventId,
        body: request.body,
      });
      if (taskRepeat && rule && scope !== "instance") {
        await repeatWithEvent(oneOff, rule, row.spaceId);
      }
      // "This and following" starts a new series at this occurrence; an open
      // full view moves to it, or it would keep showing the old series.
      if (saved && saved.id !== master.id && routeEventId === master.id) {
        router.push(
          `${CALENDAR_HOME}/events/${saved.id}?occurrence=${encodeURIComponent(saved.start)}`,
        );
      }
      return saved;
    },
    [
      eventsQuery.data,
      tasksQuery.data,
      updateEvent,
      askScope,
      repeatWithEvent,
      routeEventId,
      router,
    ],
  );

  const saving =
    createEvent.isPending ||
    updateEvent.isPending ||
    removeEvent.isPending ||
    createTemplate.isPending ||
    updateTemplate.isPending ||
    removeTemplate.isPending ||
    createTask.isPending ||
    updateTask.isPending ||
    removeTask.isPending ||
    createLock.isPending ||
    removeLock.isPending;

  const value = useMemo<CalendarContextValue>(
    () => ({
      state: {
        range,
        events: eventsQuery.data ?? [],
        locks: locksQuery.data ?? [],
        templates: templatesQuery.data ?? [],
        tasks: tasksQuery.data ?? [],
        taskLinks: taskLinksQuery.data ?? [],
        sessions: sessionsQuery.data?.sessions ?? [],
        previews: scheduleQuery.data?.previews ?? [],
        boards: boardsQuery.data ?? [],
        visibility,
        mode,
        // A rescale preview is read in the day view; the saved count is kept.
        dayCount: visibleDayCount(mode, dayCount, rescale !== null),
        preferencesReady,
        focusRequest,
        scheduleOpen,
        timeOpen,
        rescale,
        lastApplied,
        composer,
        selectedSessionId,
        selectedEvent,
        selectedTaskId,
        selectedTask,
        occurrence,
        isLoading: eventsQuery.isLoading,
        showingPrevious:
          eventsQuery.isPlaceholderData ||
          scheduleQuery.isPlaceholderData ||
          sessionsQuery.isPlaceholderData,
        saving,
      },
      actions: {
        setRange: (next) => {
          setRange((current) =>
            current.from === next.from && current.to === next.to
              ? current
              : next,
          );
        },
        setVisibility: (patch) => {
          setVisibility((current) => ({ ...current, ...patch }));
        },
        setMode: (next) => {
          setModeState((current) => {
            if (next === "both" && current !== "both" && dayCount > 2) {
              writeStorage(BEFORE_KEY, String(dayCount));
            }
            if (current === "both" && next !== "both") {
              removeStorage(BEFORE_KEY);
            }
            writeStorage(MODE_KEY, next);
            return next;
          });
        },
        setDayCount: (count) => {
          if (mode === "both" && count > 2) return;
          if (mode === "both") removeStorage(BEFORE_KEY);
          writeStorage(DAY_KEY, String(count));
          setDayCountState(count);
        },
        focusDay: (day) => {
          setFocusRequest({ date: day.toISOString(), id: Date.now() });
        },
        setScheduleOpen: (open) => {
          setScheduleOpenState(open);
          if (open) setTimeOpenState(false);
        },
        previewRescale: runPreview,
        clearRescale: () => setRescale(null),
        applyRescale: async () => {
          if (!rescale || !rescaleRequest) return;
          const target = { date: rescale.date, timeZone: rescale.timeZone };
          try {
            await todexClient.calendar.autoscale.apply({
              ...rescaleRequest,
              planHash: rescale.planHash,
            });
          } catch (error) {
            toast.error(
              error instanceof Error
                ? error.message
                : "Could not apply the rescale",
            );
            // The day may have changed since the preview; show the current plan.
            const fresh = await todexClient.calendar.autoscale
              .preview(rescaleRequest)
              .catch(() => null);
            setRescale(fresh);
            return;
          }
          await Promise.all([
            invalidateEvents(),
            queryClient.invalidateQueries({ queryKey: ["calendar-day"] }),
          ]);
          setLastApplied(target);
          toast.success("Rescale applied", {
            action: { label: "Undo", onClick: () => void undoRescale(target) },
          });
        },
        undoRescale: async () => {
          if (lastApplied) await undoRescale(lastApplied);
        },
        setTimeOpen: (open) => {
          setTimeOpenState(open);
          if (open) setScheduleOpenState(false);
        },
        openComposer: (next) => {
          setComposer(next);
          if (routeEventId || searchParams.get("task"))
            router.push(CALENDAR_HOME);
        },
        closeComposer: () => setComposer(null),
        openSession: (sessionId) => {
          setComposer(null);
          setSelectedSessionId(sessionId);
          if (routeEventId || searchParams.get("task"))
            router.push(CALENDAR_HOME);
        },
        closeSession: () => setSelectedSessionId(null),
        openEvent: (eventId, originalStart) => {
          setComposer(null);
          const search = originalStart
            ? `?occurrence=${encodeURIComponent(originalStart)}`
            : "";
          router.push(`${CALENDAR_HOME}/events/${eventId}${search}`);
        },
        closeEvent: () => router.push(CALENDAR_HOME),
        openTask: (taskId) => {
          setComposer(null);
          router.push(`${CALENDAR_HOME}?task=${encodeURIComponent(taskId)}`);
        },
        closeTask: () => router.push(CALENDAR_HOME),
        createEvent: (body) => createEvent.mutateAsync(body),
        updateEvent: (eventId, body) =>
          updateEvent.mutateAsync({ eventId, body }),
        editEvent,
        removeEvent: (eventId, scope, originalStart, options) =>
          removeEvent.mutateAsync({
            eventId,
            scope,
            originalStart,
            notifyGuests: options?.notifyGuests,
          }),
        askScope,
        createTemplate: (body) => createTemplate.mutateAsync(body),
        updateTemplate: (templateId, body) =>
          updateTemplate.mutateAsync({ templateId, body }),
        removeTemplate: (templateId) => removeTemplate.mutateAsync(templateId),
        createLock: (eventId, fromDate, untilDate) =>
          createLock.mutateAsync({ eventId, fromDate, untilDate }),
        removeLock: (lockId) => removeLock.mutateAsync(lockId),
        createTask: (body) => createTask.mutateAsync(body),
        updateTask: (taskId, patch) =>
          updateTask.mutateAsync({ taskId, ...patch }),
        removeTask: (taskId, scope) =>
          removeTask.mutateAsync({ taskId, scope }).then(() => undefined),
        updateSessionTitle: (sessionId, title) =>
          todexClient.execution
            .updateSession(sessionId, { title })
            .then(async (sessions) => {
              await queryClient.invalidateQueries({
                queryKey: ["calendar-sessions"],
              });
              return sessions;
            }),
      },
    }),
    [
      range,
      eventsQuery.data,
      eventsQuery.isLoading,
      eventsQuery.isPlaceholderData,
      scheduleQuery.isPlaceholderData,
      sessionsQuery.isPlaceholderData,
      locksQuery.data,
      templatesQuery.data,
      tasksQuery.data,
      taskLinksQuery.data,
      sessionsQuery.data,
      scheduleQuery.data,
      boardsQuery.data,
      visibility,
      mode,
      dayCount,
      preferencesReady,
      focusRequest,
      scheduleOpen,
      timeOpen,
      rescale,
      rescaleRequest,
      invalidateEvents,
      lastApplied,
      undoRescale,
      runPreview,
      composer,
      selectedSessionId,
      selectedEvent,
      selectedTaskId,
      selectedTask,
      occurrence,
      routeEventId,
      searchParams,
      router,
      createEvent,
      updateEvent,
      editEvent,
      askScope,
      removeEvent,
      createTemplate,
      updateTemplate,
      removeTemplate,
      createLock,
      removeLock,
      createTask,
      updateTask,
      removeTask,
      saving,
      queryClient,
    ],
  );

  return (
    <CalendarContext.Provider value={value}>
      {children}
      {scopePrompt ? (
        <SeriesScopeDialog
          canSplit={scopePrompt.canSplit}
          taskRepeat={scopePrompt.taskRepeat}
          onChoose={scopePrompt.resolve}
        />
      ) : null}
    </CalendarContext.Provider>
  );
}

export function useCalendar() {
  const value = use(CalendarContext);
  if (!value)
    throw new Error("useCalendar must be used within CalendarProvider");
  return value;
}

function eventBody(body: unknown): Record<string, unknown> {
  return body && typeof body === "object"
    ? (body as Record<string, unknown>)
    : {};
}

function eventIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/planning\/calendar\/events\/([^/]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

const DEFAULT_VISIBILITY: CalendarVisibility = {
  events: true,
  tasks: true,
};

const MODE_KEY = "todex.calendar.mode";
const DAY_KEY = "todex.calendar.dayCount";
const BEFORE_KEY = "todex.calendar.dayCountBeforeBoth";

function readStorage(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function removeStorage(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    return;
  }
}

function initialRange(): { from: string; to: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 8);
  return { from: start.toISOString(), to: end.toISOString() };
}

function nextScheduleSlots(
  slots: ScheduleSlot[],
  slotId: string | null,
  startAt: string,
  endAt: string,
): ScheduleSlotInput[] {
  const kept = slots.map((slot) => ({
    id: slot.id,
    startAt: slot.startAt,
    endAt: slot.endAt,
    retiredAt: slot.retiredAt,
  }));
  if (!slotId) return [...kept, { startAt, endAt }];
  return kept.map((slot) =>
    slot.id === slotId ? { ...slot, startAt, endAt } : slot,
  );
}

interface CalendarContextValue {
  state: {
    range: { from: string; to: string };
    events: CalendarEvent[];
    locks: AutoscaleLock[];
    templates: CalendarEventTemplate[];
    tasks: Task[];
    /** Task ↔ event links across all dates. */
    taskLinks: CalendarTaskLink[];
    sessions: ExecutionCalendar["sessions"];
    previews: TaskCalendarPreview[];
    boards: Space[];
    visibility: CalendarVisibility;
    mode: CalendarMode;
    dayCount: number;
    preferencesReady: boolean;
    focusRequest: CalendarFocusRequest | null;
    scheduleOpen: boolean;
    /** The Space time panel (allocated / planned / actual). */
    timeOpen: boolean;
    /** A rescale preview shown on the grid and in the side panel. */
    rescale: RescalePreview | null;
    /** The last applied rescale, undoable until something else changes. */
    lastApplied: { date: string; timeZone: string } | null;
    composer: CalendarComposer | null;
    selectedSessionId: string | null;
    selectedEvent: CalendarEvent | null;
    selectedTaskId: string | null;
    selectedTask: Task | null;
    occurrence: string | null;
    isLoading: boolean;
    showingPrevious: boolean;
    /** A calendar create, update, or delete is in flight. */
    saving: boolean;
  };
  actions: {
    setRange: (range: { from: string; to: string }) => void;
    setVisibility: (patch: Partial<CalendarVisibility>) => void;
    setMode: (mode: CalendarMode) => void;
    setDayCount: (count: number) => void;
    focusDay: (day: Date) => void;
    setScheduleOpen: (open: boolean) => void;
    setTimeOpen: (open: boolean) => void;
    previewRescale: (request: {
      date: string;
      timeZone: string;
      startMinute?: number;
      endMinute?: number;
    }) => Promise<RescalePreview>;
    clearRescale: () => void;
    /** Writes the shown preview; on failure the preview is refreshed. */
    applyRescale: () => Promise<void>;
    undoRescale: () => Promise<void>;
    openComposer: (draft: CalendarComposer) => void;
    closeComposer: () => void;
    openSession: (sessionId: string) => void;
    closeSession: () => void;
    openEvent: (eventId: string, originalStart?: string | null) => void;
    closeEvent: () => void;
    openTask: (taskId: string) => void;
    closeTask: () => void;
    createEvent: (body: unknown) => Promise<CalendarEvent>;
    updateEvent: (eventId: string, body: unknown) => Promise<CalendarEvent>;
    /** Edits an event; for a repeating one, asks which occurrences first. null when cancelled. */
    editEvent: (
      eventId: string,
      originalStart: string | null,
      body: Record<string, unknown>,
      /** Skips the prompt, e.g. Shift-drag changes just this occurrence. */
      scope?: SeriesScope,
    ) => Promise<CalendarEvent | null>;
    removeEvent: (
      eventId: string,
      scope?: "instance" | "series",
      originalStart?: string,
      /** Cancel with the guests: Google emails them. */
      options?: { notifyGuests?: boolean },
    ) => Promise<{ ok: boolean }>;
    /** Asks once which occurrences a change to repeating events touches; null when cancelled. */
    askScope: (
      canSplit: boolean,
      taskRepeat?: boolean,
    ) => Promise<SeriesScope | null>;
    createTemplate: (body: unknown) => Promise<CalendarEventTemplate>;
    updateTemplate: (
      templateId: string,
      body: unknown,
    ) => Promise<CalendarEventTemplate>;
    removeTemplate: (templateId: string) => Promise<{ ok: boolean }>;
    createLock: (
      eventId: string,
      fromDate: string,
      untilDate: string | null,
    ) => Promise<AutoscaleLock>;
    removeLock: (lockId: string) => Promise<{ ok: boolean }>;
    /** Creates a task in a space with one scheduled slot; the estimate is the slot length. */
    createTask: (body: CalendarTaskCreate) => Promise<unknown>;
    updateTask: (
      taskId: string,
      patch: {
        slotId?: string | null;
        startAt?: string;
        endAt?: string;
        estimation?: number;
        summary?: string;
        status?: Task["status"];
        priority?: Task["priority"];
        spaceId?: string;
      },
    ) => Promise<Task>;
    /** Deletes the task itself, not just its calendar slot. */
    removeTask: (taskId: string, scope?: DeleteTaskScope) => Promise<void>;
    updateSessionTitle: (sessionId: string, title: string) => Promise<unknown>;
  };
}

interface CalendarFocusRequest {
  date: string;
  id: number;
}

export interface CalendarComposer {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  kind: "event" | "task";
  taskId: string;
}

type RescaleTarget = {
  date: string;
  timeZone: string;
  startMinute?: number;
  endMinute?: number;
};

function visibleDayCount(
  mode: CalendarMode,
  dayCount: number,
  previewing: boolean,
) {
  if (previewing) return 1;
  return mode === "both" ? Math.min(dayCount, 2) : dayCount;
}

export interface CalendarTaskCreate {
  spaceId: string;
  title: string;
  startAt: string;
  endAt: string;
  description?: string;
  recurrence?: TaskRecurrence | null;
}
