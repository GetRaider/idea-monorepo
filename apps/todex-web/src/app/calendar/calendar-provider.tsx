"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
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
  Task,
  TaskCalendarPreview,
  TaskRecurrence,
  Space,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import type { CalendarMode } from "./calendar-blocks";
import { DEFAULT_TASK_MINUTES } from "./calendar-popover";
import { applyScopeEdit, formatWallDate } from "@repo/api/todex";

import { deviceTimeZone } from "./calendar-datetime";
import {
  refreshPulledCalendar,
  startGooglePulling,
} from "./google-pull-poller";
import { covers, loadWindow, type CalendarRange } from "./calendar-window";
import { useNewEventAutoscale } from "./use-new-event-autoscale";
import {
  readViewState,
  viewStateEntries,
  withDayCount,
  withMode,
  type CalendarFilters,
  type CalendarViewState,
  type HourHeight,
} from "./calendar-view-state";
import { repeatCandidates } from "./calendar-task-events";
import { nextScheduleSlots, retireSlot } from "./calendar-task-helpers";
import type { DeleteTaskScope } from "../planning/delete-task-dialog";
import { isWholeDaySlot } from "../planning/schedule-slot";
import { usePreference } from "../settings/use-preference";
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
const CALENDAR_HOME = "/calendar";

/** Google changes show up within a minute; Google push notifications replace this once the app runs in production. */
const GOOGLE_PULL_INTERVAL_MS = 60_000;

/** One list for all, so that data still on its way draws nothing again. */
const NOTHING_LOADED: never[] = [];

export function CalendarProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  // The layout mounts this in the browser only, so the first load asks for the right days.
  const [viewState, setViewState] = useState(() => readViewState(readStorage));
  const [range, setRange] = useState(() => initialRange(viewState.dayCount));
  const { mode } = viewState;
  const [focusRequest, setFocusRequest] = useState<CalendarFocusRequest | null>(
    null,
  );
  const [scheduleOpen, setScheduleOpenState] = useState(false);
  const [scheduleTab, setScheduleTab] = useState<ScheduleTab>("tasks");
  const [timeOpen, setTimeOpenState] = useState(false);
  const [rescale, setRescale] = useState<RescalePreview | null>(null);
  const [lastApplied, setLastApplied] = useState<{
    date: string;
    timeZone: string;
  } | null>(null);
  const [rescaleRequest, setRescaleRequest] = useState<RescaleTarget | null>(
    null,
  );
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
  const routeTaskId = routeEventId ? null : searchParams.get("task") || null;

  useEffect(
    () =>
      startGooglePulling({
        pull: todexClient.calendar.google.pull,
        onChanged: () => void refreshPulledCalendar(queryClient),
        intervalMs: GOOGLE_PULL_INTERVAL_MS,
        page: document,
        focusTarget: window,
        isVisible: () => document.visibilityState === "visible",
      }),
    [queryClient],
  );

  const { from, to } = loadWindow(range);
  const eventsQuery = useQuery({
    queryKey: ["calendar-events", from, to],
    queryFn: () => todexClient.calendar.events.list({ from, to }),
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
    // Not "schedule": the sidebar caches a plain task list under that key for the same day.
    queryKey: ["tasks", "calendar-range", from, to],
    queryFn: () =>
      todexClient.tasks.list({
        scheduleFrom: from,
        scheduleTo: to,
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
    queryKey: ["calendar-sessions", from, to, timeZone, spaceColorKey],
    enabled: mode === "actual" || mode === "both",
    queryFn: () =>
      todexClient.execution.calendar({
        from,
        to,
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

  const isNextWindowLoading =
    eventsQuery.isPlaceholderData ||
    scheduleQuery.isPlaceholderData ||
    sessionsQuery.isPlaceholderData;
  const shownWindow = useRef({ from, to });
  useEffect(() => {
    if (!isNextWindowLoading) shownWindow.current = { from, to };
  }, [isNextWindowLoading, from, to]);
  // The window before mostly holds these days too; only a far jump has to wait.
  const showingPrevious =
    isNextWindowLoading && !covers(shownWindow.current, range);

  const changeViewState = useCallback((next: CalendarViewState) => {
    setViewState(next);
    for (const [key, value] of viewStateEntries(next)) {
      if (value === null) removeStorage(key);
      else writeStorage(key, value);
    }
  }, []);

  const listedEvent =
    eventsQuery.data?.find((event) => event.id === routeEventId) ?? null;
  const linkQuery = useQuery({
    // Under "calendar-events" so deleting or changing the event refreshes it.
    queryKey: ["calendar-events", "link", routeEventId],
    enabled: Boolean(routeEventId && eventsQuery.data && !listedEvent),
    queryFn: () => todexClient.calendar.events.get(routeEventId ?? ""),
    retry: false,
  });
  const linkedEvent = listedEvent ?? linkQuery.data ?? null;
  const linkFailed = !listedEvent && linkQuery.isError;
  const linkedTask =
    tasksQuery.data?.find((task) => task.id === routeTaskId) ?? null;
  const tasksSettled =
    boardsQuery.isError ||
    (!tasksQuery.isFetching && (tasksQuery.isSuccess || tasksQuery.isError));
  const taskFailed = !linkedTask && tasksSettled;
  const link = useMemo<CalendarLink | null>(() => {
    if (routeEventId) {
      return {
        kind: "event",
        id: routeEventId,
        occurrence,
        event: linkedEvent,
        failed: linkFailed,
      };
    }
    if (!routeTaskId) return null;
    return {
      kind: "task",
      id: routeTaskId,
      task: linkedTask,
      failed: taskFailed,
    };
  }, [
    routeEventId,
    occurrence,
    linkedEvent,
    linkFailed,
    routeTaskId,
    linkedTask,
    taskFailed,
  ]);
  // Not the router: it would mount another page, and with it a new grid.
  const clearLink = useCallback(() => {
    if (link) window.history.replaceState(null, "", CALENDAR_HOME);
  }, [link]);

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

  const newEventAutoscale = useNewEventAutoscale();
  const createEvent = useMutation({
    mutationFn: (body: unknown) =>
      todexClient.calendar.events.create(
        Object.assign({}, newEventAutoscale, body),
      ),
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
    onSuccess: invalidateEvents,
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
        estimation: isWholeDaySlot(body)
          ? DEFAULT_TASK_MINUTES
          : Math.max(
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
      /** Takes this slot off the calendar. */
      retiredSlotId?: string;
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
        ...(input.retiredSlotId
          ? {
              scheduleSlots: retireSlot(
                task.scheduleSlots,
                input.retiredSlotId,
                new Date().toISOString(),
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
      return saved;
    },
    [eventsQuery.data, tasksQuery.data, updateEvent, askScope, repeatWithEvent],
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

  const showBusy = usePreference("showBusy");
  const filters = useMemo(
    () => ({ ...viewState.filters, busy: showBusy.value }),
    [viewState.filters, showBusy.value],
  );
  const value = useMemo<CalendarContextValue>(
    () => ({
      state: {
        range,
        events: eventsQuery.data ?? NOTHING_LOADED,
        locks: locksQuery.data ?? NOTHING_LOADED,
        templates: templatesQuery.data ?? NOTHING_LOADED,
        tasks: tasksQuery.data ?? NOTHING_LOADED,
        taskLinks: taskLinksQuery.data ?? NOTHING_LOADED,
        sessions: sessionsQuery.data?.sessions ?? NOTHING_LOADED,
        previews: scheduleQuery.data?.previews ?? NOTHING_LOADED,
        boards: boardsQuery.data ?? NOTHING_LOADED,
        filters,
        mode,
        // A rescale preview is read in the day view; the saved count is kept.
        dayCount: rescale ? 1 : viewState.dayCount,
        customDayCount: viewState.customDayCount,
        hourHeight: viewState.hourHeight,
        allDayCollapsed: viewState.allDayCollapsed,
        miniMonthOpen: viewState.miniMonthOpen,
        focusRequest,
        scheduleOpen,
        scheduleTab,
        timeOpen,
        rescale,
        lastApplied,
        link,
        selectedSessionId,
        isLoading: eventsQuery.isLoading,
        isRangeLoaded: eventsQuery.isSuccess && tasksSettled,
        showingPrevious,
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
        setFilters: (next) => {
          showBusy.change(next.busy);
          changeViewState({ ...viewState, filters: next });
        },
        setMode: (next) => changeViewState(withMode(viewState, next)),
        setDayCount: (count) => changeViewState(withDayCount(viewState, count)),
        setHourHeight: (hourHeight) =>
          changeViewState({ ...viewState, hourHeight }),
        setAllDayCollapsed: (allDayCollapsed) =>
          changeViewState({ ...viewState, allDayCollapsed }),
        setMiniMonthOpen: (miniMonthOpen) =>
          changeViewState({ ...viewState, miniMonthOpen }),
        focusDay: (day) => {
          setFocusRequest({ date: day.toISOString(), id: Date.now() });
        },
        setScheduleOpen: (open) => {
          setScheduleOpenState(open);
          if (open) setTimeOpenState(false);
        },
        setScheduleTab,
        showSchedule: (tab) => {
          setScheduleTab(tab);
          setScheduleOpenState(true);
          setTimeOpenState(false);
          setSelectedSessionId(null);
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
        openSession: (sessionId) => {
          setSelectedSessionId(sessionId);
          clearLink();
        },
        closeSession: () => setSelectedSessionId(null),
        clearLink,
        openTask: (taskId) =>
          window.history.pushState(
            null,
            "",
            `${CALENDAR_HOME}?task=${encodeURIComponent(taskId)}`,
          ),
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
        removeTaskSlot: (taskId, slotId) =>
          updateTask.mutateAsync({ taskId, retiredSlotId: slotId }),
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
      showingPrevious,
      locksQuery.data,
      templatesQuery.data,
      tasksQuery.data,
      taskLinksQuery.data,
      sessionsQuery.data,
      scheduleQuery.data,
      boardsQuery.data,
      mode,
      viewState,
      filters,
      changeViewState,
      focusRequest,
      scheduleOpen,
      scheduleTab,
      timeOpen,
      rescale,
      rescaleRequest,
      invalidateEvents,
      lastApplied,
      undoRescale,
      runPreview,
      link,
      clearLink,
      selectedSessionId,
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
  const match = pathname.match(/^\/calendar\/events\/([^/]+)/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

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

function initialRange(dayCount: number): CalendarRange {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + dayCount);
  return { from: start.toISOString(), to: end.toISOString() };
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
    filters: CalendarFilters;
    mode: CalendarMode;
    dayCount: number;
    /** What the [n] days field holds while Day or Week is shown. */
    customDayCount: number;
    hourHeight: HourHeight;
    allDayCollapsed: boolean;
    miniMonthOpen: boolean;
    focusRequest: CalendarFocusRequest | null;
    scheduleOpen: boolean;
    /** The tab To schedule shows. */
    scheduleTab: ScheduleTab;
    /** The Space time panel (allocated / planned / actual). */
    timeOpen: boolean;
    /** A rescale preview shown on the grid and in the side panel. */
    rescale: RescalePreview | null;
    /** The last applied rescale, undoable until something else changes. */
    lastApplied: { date: string; timeZone: string } | null;
    /** The event or task the address points at, until its popover closes. */
    link: CalendarLink | null;
    selectedSessionId: string | null;
    isLoading: boolean;
    /** False until the first answer for the shown days. */
    isRangeLoaded: boolean;
    showingPrevious: boolean;
    /** A calendar create, update, or delete is in flight. */
    saving: boolean;
  };
  actions: {
    setRange: (range: { from: string; to: string }) => void;
    setFilters: (filters: CalendarFilters) => void;
    setMode: (mode: CalendarMode) => void;
    setDayCount: (count: number) => void;
    setHourHeight: (hourHeight: HourHeight) => void;
    setAllDayCollapsed: (collapsed: boolean) => void;
    setMiniMonthOpen: (open: boolean) => void;
    focusDay: (day: Date) => void;
    setScheduleOpen: (open: boolean) => void;
    setScheduleTab: (tab: ScheduleTab) => void;
    /** Opens To schedule on a tab, in place of Time or session details. */
    showSchedule: (tab: ScheduleTab) => void;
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
    openSession: (sessionId: string) => void;
    closeSession: () => void;
    /** Back to the plain calendar address. */
    clearLink: () => void;
    /** Points the address at the task, which opens its popover. */
    openTask: (taskId: string) => void;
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
    /** Takes one slot off the calendar; the task and its other slots stay. */
    removeTaskSlot: (taskId: string, slotId: string) => Promise<Task>;
    /** Deletes the task itself, not just its calendar slot. */
    removeTask: (taskId: string, scope?: DeleteTaskScope) => Promise<void>;
    updateSessionTitle: (sessionId: string, title: string) => Promise<unknown>;
  };
}

export type ScheduleTab = "tasks" | "blocks";

interface CalendarFocusRequest {
  date: string;
  id: number;
}

export type CalendarLink = CalendarEventLink | CalendarTaskPageLink;

interface CalendarTaskPageLink {
  kind: "task";
  id: string;
  /** null while it loads. */
  task: Task | null;
  /** The task is gone or could not be loaded. */
  failed: boolean;
}

interface CalendarEventLink {
  kind: "event";
  id: string;
  /** Original start of one occurrence of a series. */
  occurrence: string | null;
  /** null while it loads. */
  event: CalendarEvent | null;
  /** The event is gone or could not be loaded. */
  failed: boolean;
}

type RescaleTarget = {
  date: string;
  timeZone: string;
  startMinute?: number;
  endMinute?: number;
};

export interface CalendarTaskCreate {
  spaceId: string;
  title: string;
  startAt: string;
  endAt: string;
  description?: string;
  recurrence?: TaskRecurrence | null;
}
