"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import type { DatesSetArg, EventDropArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import { useQuery } from "@tanstack/react-query";
import timeGridPlugin from "@fullcalendar/timegrid";
import type { CalendarRsvpStatus, Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import { CalendarIcon, ClockIcon } from "@components/icons";
import { toast } from "@lib/toast";
import { staleContentClassName } from "@lib/stale-content";
import {
  formatMinuteOfDay,
  formatTimeOfDay,
  minuteOfDay,
} from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import {
  blockHint,
  blockTaskScope,
  blocksForRange,
  bufferBlocks,
  collapseAllDay,
  unlinkedTasks,
  type CalendarBlock,
} from "./calendar-blocks";
import {
  blocksInSelection,
  dateAtPoint,
  pasteTargets,
  previousBlock,
} from "./calendar-clipboard";
import { CalendarContextMenu } from "./calendar-context-menu";
import { blockPath, newSlotAt } from "./calendar-context-menu-helpers";
import { PopupExit } from "./calendar-panel-ui";
import {
  closesOnOutsideClick,
  nextFreeSlot,
  taskPopoverBlock,
} from "./calendar-popover";
import { usePreference } from "../settings/use-preference";
import { usePlannableShading } from "./calendar-day-bounds";
import { deviceTimeZone, fullCalendarEventBounds } from "./calendar-datetime";
import {
  ensureTimegridOverlapLayoutObserver,
  scheduleRepaintTimegridOverlapLayout,
  stampHarnessEvent,
} from "./calendar-overlap";
import {
  CalendarDraft,
  type DraftKind,
  type DraftSelection,
} from "./calendar-draft";
import {
  CalendarEventPreview,
  type EventPreview,
} from "./calendar-event-preview";
import {
  AllDayToggle,
  CalendarChip,
  DayHeader,
  chipClassNames,
  scopeTaskIdAt,
} from "./calendar-grid.ui";
import { useCalendar } from "./calendar-provider";
import type { SeriesScope } from "./calendar-series-scope";
import { CalendarTaskPreview } from "./calendar-task-card";
import { scopeTasksForOccurrence, type ScopeRow } from "./calendar-task-events";
import { CalendarToolbar } from "./calendar-toolbar";
import {
  CALENDAR_VIEWS,
  DENSE_DAY_COUNT,
  calendarViewName,
  zoomedHourHeight,
} from "./calendar-view-state";
import { rescaleOverlay } from "./calendar-rescale-helpers";
import { CalendarSideSlot } from "./calendar-side-column";
import { DISTRIBUTION_QUERY_KEY } from "./time-distribution-helpers";
import { useCalendarBlocks } from "./use-calendar-blocks";
import { useCalendarLink } from "./use-calendar-link";
import type { CalendarMode } from "./calendar-blocks";
import "./calendar.css";

export function CalendarGrid() {
  const timeFormat = useTimeFormat();
  const calendarRef = useRef<FullCalendar>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const draftFormRef = useRef<HTMLFormElement>(null);
  const draftOriginRef = useRef<SelectionOrigin | null>(null);
  const keepDraftFields = useRef(false);
  const draftKindRef = useRef<DraftKind>("event");
  const [draft, setDraft] = useState<DraftSelection | null>(null);
  const [draftSession, setDraftSession] = useState(0);
  const [preview, setPreview] = useState<OpenPreview | null>(null);
  // Unsaved changes in the open popover: only ✕ and Esc may discard them.
  const [popoverDirty, setPopoverDirty] = useState(false);
  // ⇧-click or ⇧-drag picks several blocks; right-click and ⌘ shortcuts act on them.
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [clipboard, setClipboard] = useState<BlockClipboard | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const draftDismiss = useRef<(() => void) | null>(null);
  const previewDismiss = useRef<(() => void) | null>(null);
  const menuDismiss = useRef<(() => void) | null>(null);
  const closeDraft = () => {
    setPopoverDirty(false);
    if (draftDismiss.current) draftDismiss.current();
    else setDraft(null);
  };
  const closePreview = () => {
    setPopoverDirty(false);
    clearLink();
    if (previewDismiss.current) previewDismiss.current();
    else setPreview(null);
  };
  const closePreviewRef = useRef(closePreview);
  closePreviewRef.current = closePreview;
  const closeMenu = () => {
    if (menuDismiss.current) menuDismiss.current();
    else setMenu(null);
  };
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  // FullCalendar only listens to window resizes; collapsing a sidebar resizes just this box.
  useEffect(() => {
    const frame = gridRef.current;
    if (!frame) return;
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() =>
        calendarRef.current?.getApi().updateSize(),
      );
    });
    observer.observe(frame);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const form = draftFormRef.current;
    const frame = gridRef.current;
    const origin = draftOriginRef.current;
    if (!draft || !form || !frame || !origin) return;
    const anchor = menuAnchor(
      frame,
      origin,
      DRAFT_MENU_WIDTH,
      form.scrollHeight + form.offsetHeight - form.clientHeight,
    );
    if (
      Math.abs(anchor.left - draft.left) < 1 &&
      Math.abs(anchor.top - draft.top) < 1 &&
      Math.abs(anchor.maxHeight - draft.maxHeight) < 1
    ) {
      return;
    }
    setDraft((current) => (current ? { ...current, ...anchor } : current));
  }, [draft]);
  const {
    state: {
      events,
      tasks,
      taskLinks,
      boards,
      range,
      filters,
      focusRequest,
      mode,
      dayCount,
      hourHeight,
      allDayCollapsed,
      preferencesReady,
      rescale,
      isRangeLoaded,
      showingPrevious,
    },
    actions: {
      setDayCount,
      setRange,
      setHourHeight,
      setAllDayCollapsed,
      clearLink,
      openTask,
      openSession,
      createEvent,
      updateEvent,
      editEvent,
      removeEvent,
      askScope,
      createTask,
      updateTask,
      removeTask,
    },
  } = useCalendar();
  const { value: eventMinutes } = usePreference("eventMinutes");
  const timeZone = deviceTimeZone();
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: todexClient.calendar.distribution.get,
  });
  const baseBlocks = useCalendarBlocks();
  const overlay = useMemo(
    () =>
      rescale
        ? rescaleOverlay(
            rescale,
            new Map(baseBlocks.map((block) => [block.key, block.color])),
          )
        : null,
    [rescale, baseBlocks],
  );
  const blocks = useMemo(() => {
    const shown = [
      ...baseBlocks,
      ...bufferBlocks(baseBlocks),
      ...(overlay ? overlay.ghosts : []),
    ];
    return allDayCollapsed
      ? collapseAllDay(shown, new Date(range.from), new Date(range.to))
      : shown;
  }, [baseBlocks, overlay, allDayCollapsed, range.from, range.to]);
  const scopeRows = useMemo(() => {
    const rows = new Map<string, ScopeRow<Task>[]>();
    if (!filters.taskScope) return rows;
    for (const block of baseBlocks) {
      if (block.kind !== "event" || block.allDay) continue;
      const taskIds = blockTaskScope(block, events);
      if (taskIds.length === 0) continue;
      rows.set(
        block.key,
        scopeTasksForOccurrence(
          taskIds,
          tasks,
          block.originalStart ?? block.start.toISOString(),
          timeZone,
        ),
      );
    }
    return rows;
  }, [filters.taskScope, baseBlocks, events, tasks, timeZone]);
  const plannableShading = usePlannableShading(range);

  useEffect(() => {
    if (!focusRequest) return;
    const date = focusRequest.date;
    return afterCommit(() => {
      calendarRef.current?.getApi().gotoDate(date);
    });
  }, [focusRequest]);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;

  useEffect(() => {
    ensureTimegridOverlapLayoutObserver(
      rootRef.current,
      () => blocksRef.current,
      () => modeRef.current,
    );
  }, []);

  useEffect(() => {
    if (!preferencesReady) return;
    const view = calendarViewName(dayCount);
    return afterCommit(() => {
      const api = calendarRef.current?.getApi();
      if (!api || api.view.type === view) return;
      api.changeView(view);
    });
  }, [dayCount, preferencesReady]);

  useEffect(() => {
    if (!preview) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // Menus of the card (Repeat, dropdowns, date picker) render in portals.
      // A dialog's backdrop closes only the dialog.
      const inside = Boolean(
        target.closest(
          ".calendar-event-preview, .fc-event, [data-radix-popper-content-wrapper], [role='dialog']",
        ) ?? document.querySelector("[aria-modal='true']"),
      );
      if (closesOnOutsideClick({ dirty: popoverDirty, inside }))
        closePreviewRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [preview, popoverDirty]);

  useLayoutEffect(() => {
    scheduleRepaintTimegridOverlapLayout(rootRef.current, blocks, mode);
  }, [blocks, mode]);

  // The time in the middle of the view stays there: the scroller keeps its centre ratio.
  const zoomCenterRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    const scroller = timeScroller(rootRef.current);
    const center = zoomCenterRef.current;
    zoomCenterRef.current = null;
    if (scroller && center !== null) {
      scroller.scrollTop =
        center * scroller.scrollHeight - scroller.clientHeight / 2;
    }
    return afterCommit(() => calendarRef.current?.getApi().updateSize());
  }, [hourHeight]);

  function zoom(direction: 1 | -1) {
    const scroller = timeScroller(rootRef.current);
    if (scroller) {
      zoomCenterRef.current =
        (scroller.scrollTop + scroller.clientHeight / 2) /
        scroller.scrollHeight;
    }
    setHourHeight(zoomedHourHeight(hourHeight, direction));
  }

  /** Whether the open popover has unsaved changes; says so, since the action is dropped. */
  function blockedByChanges() {
    if (popoverDirty) toast("Save or discard your changes first");
    return popoverDirty;
  }

  function openNewEvent() {
    const calendar = calendarRef.current?.getApi();
    if (!calendar || blockedByChanges()) return;
    const { activeStart, activeEnd } = calendar.view;
    const from = new Date();
    if (from < activeStart || from >= activeEnd) {
      from.setFullYear(
        activeStart.getFullYear(),
        activeStart.getMonth(),
        activeStart.getDate(),
      );
    }
    // Every planned block counts, also those the filters hide.
    const planned = blocksForRange(
      events,
      unlinkedTasks(tasks, taskLinks),
      [],
      boards,
      activeStart,
      activeEnd,
      new Date(),
      timeZone,
    );
    const slot = nextFreeSlot(planned, from, eventMinutes);
    scrollToHourBefore(slot.start);
    calendar.select({ ...slot, allDay: false });
  }

  function scrollToHourBefore(date: Date) {
    const minutes = Math.max(0, minuteOfDay(date) - 60);
    calendarRef.current?.getApi().scrollToTime({ minutes });
  }

  function openNewAt(anchor: Date, kind: DraftKind) {
    draftKindRef.current = kind;
    calendarRef.current
      ?.getApi()
      .select({ ...newSlotAt(anchor, eventMinutes), allDay: false });
    draftKindRef.current = "event";
  }

  function blockElement(block: CalendarBlock) {
    return (
      gridRef.current?.querySelector(
        `[data-todex-event-id="${CSS.escape(block.key)}"]`,
      ) ?? null
    );
  }

  function openPreview(
    block: CalendarBlock,
    element: Element | null,
    options?: { addTasks?: boolean },
  ) {
    const frame = gridRef.current;
    if (!frame) return;
    const rect = element?.getBoundingClientRect();
    const anchor = rect
      ? menuAnchor(
          frame,
          { x: rect.right, top: rect.top, bottom: rect.bottom },
          DRAFT_MENU_WIDTH,
          380,
        )
      : {
          left: Math.max(0, (frame.clientWidth - DRAFT_MENU_WIDTH) / 2),
          top: frame.clientHeight / 6,
          maxHeight: 380,
        };
    setPreview({ block, ...options, ...anchor });
  }

  useCalendarLink({
    calendarRef,
    blocked: blockedByChanges,
    onOpen: (block) => {
      calendarRef.current?.getApi().unselect();
      const unscheduled = block.kind === "task" && !block.slotId;
      if (!block.allDay && !unscheduled) scrollToHourBefore(block.start);
      // The grid draws the loaded events first, so the card can sit next to its block.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          openPreview(block, blockElement(block));
          setPreview((current) =>
            current ? { ...current, linked: true } : current,
          );
        }),
      );
    },
    onLeave: () => {
      if (preview?.linked && !popoverDirty) closePreview();
    },
  });

  const menuBlocks = menu
    ? blocks.filter((block) => menu.keys.includes(block.key))
    : [];

  /** Sets Going? on events; asks once which occurrences when any repeat. false when cancelled. */
  async function rsvpBlocks(
    items: CalendarBlock[],
    status: CalendarRsvpStatus,
  ) {
    const targets = items.filter(
      (block) => block.kind === "event" && block.eventId,
    );
    if (targets.length === 0) return false;
    const repeating = targets.filter((block) => block.series);
    let scope: SeriesScope | undefined;
    if (repeating.length > 0) {
      const canSplit = repeating.every((block) =>
        Boolean(
          events.find(
            (event) => event.id === (block.seriesEventId ?? block.eventId),
          )?.recurrence,
        ),
      );
      const chosen = await askScope(canSplit);
      if (!chosen) return false;
      scope = chosen;
    }
    await Promise.all(
      targets.map((block) =>
        editEvent(
          block.eventId!,
          block.originalStart,
          { rsvpStatus: status },
          scope,
        ),
      ),
    ).catch(() => undefined);
    return true;
  }

  /** What a shortcut acts on: the selected blocks, else the one whose card is open. */
  function targetBlocks() {
    const keys =
      selected.size > 0
        ? selected
        : new Set(preview ? [preview.block.key] : []);
    return blocks.filter((block) => keys.has(block.key) && selectable(block));
  }

  /** ⌘⌫ deletes without asking (one occurrence of a repeating event); ⌘⇧⌫ also emails the guests. */
  function deleteBlocks(items: CalendarBlock[], notifyGuests: boolean) {
    const targets = items.filter(
      (block) => block.kind === "event" && block.eventId && !block.readOnly,
    );
    const taskIds = [
      ...new Set(
        items.flatMap((block) =>
          block.kind === "task" && block.taskId ? [block.taskId] : [],
        ),
      ),
    ];
    if (targets.length === 0 && taskIds.length === 0) return;
    closePreview();
    setSelected(new Set());
    for (const taskId of taskIds) void removeTask(taskId);
    if (taskIds.length > 0) {
      toast(
        taskIds.length === 1
          ? "Deleted task"
          : `Deleted ${taskIds.length} tasks`,
      );
    }
    if (targets.length === 0) return;
    for (const block of targets) {
      const seriesId = block.seriesEventId ?? block.eventId!;
      const occurrence = previewOccurrence(block, events);
      if (block.series && !occurrence) continue;
      void (block.series && occurrence
        ? removeEvent(seriesId, "instance", occurrence, { notifyGuests })
        : removeEvent(seriesId, undefined, undefined, { notifyGuests }));
    }
    const noun = targets.length === 1 ? "event" : `${targets.length} events`;
    toast(notifyGuests ? `Cancelled ${noun} with guests` : `Deleted ${noun}`);
  }

  function duplicateBlocks(items: CalendarBlock[]) {
    if (items.length === 0) return;
    const earliest = Math.min(...items.map((block) => block.start.getTime()));
    void placeBlocks(items, "copy", new Date(earliest));
    toast(
      items.length === 1 ? "Duplicated" : `Duplicated ${items.length} items`,
    );
  }

  function copyLink(block: CalendarBlock | undefined) {
    if (!block) return;
    const path = blockPath(block);
    if (!path) return;
    void navigator.clipboard
      .writeText(`${window.location.origin}${path}`)
      .then(() => toast("Link copied"))
      .catch(() => toast.error("Could not copy the link"));
  }

  /** ⇧N: select the event before the selected one (or before now). */
  function selectPrevious() {
    const current = blocks.filter(
      (block) => selected.has(block.key) || preview?.block.key === block.key,
    );
    const reference = current.length
      ? new Date(Math.min(...current.map((block) => block.start.getTime())))
      : new Date();
    const previous = previousBlock(blocks.filter(selectable), reference);
    if (!previous) return;
    closePreview();
    setSelected(new Set([previous.key]));
  }

  function copyBlocks(items: CalendarBlock[], mode: BlockClipboard["mode"]) {
    const picked = items.filter(
      (block) => selectable(block) && (mode === "copy" || !block.readOnly),
    );
    if (picked.length === 0) return;
    setClipboard({ mode, blocks: picked });
    const noun = picked.length === 1 ? "1 item" : `${picked.length} items`;
    toast(mode === "cut" ? `Cut ${noun}` : `Copied ${noun}`, {
      description: "Press ⌘V over the calendar to paste.",
    });
  }

  async function pasteAt(anchor: Date) {
    if (!clipboard) return;
    if (clipboard.mode === "cut") setClipboard(null);
    setSelected(new Set());
    await placeBlocks(clipboard.blocks, clipboard.mode, anchor);
  }

  /** Copies (new events/tasks) or moves blocks so the earliest starts at `anchor`. */
  async function placeBlocks(
    items: CalendarBlock[],
    mode: BlockClipboard["mode"],
    anchor: Date,
  ) {
    await Promise.all(
      pasteTargets(items, anchor).map(({ block, start, end }) => {
        const startIso = start.toISOString();
        const endIso = end.toISOString();
        if (block.kind === "task" && block.taskId) {
          if (mode === "cut") {
            return updateTask(block.taskId, {
              slotId: block.slotId,
              startAt: startIso,
              endAt: endIso,
            });
          }
          if (!block.spaceId) return null;
          return createTask({
            spaceId: block.spaceId,
            title: block.title,
            description: block.description,
            startAt: startIso,
            endAt: endIso,
          });
        }
        if (!block.eventId) return null;
        if (mode === "cut") {
          return editEvent(
            block.eventId,
            block.originalStart,
            { start: startIso, end: endIso, allDay: false },
            "instance",
          );
        }
        return createEvent({
          title: block.title,
          description: block.description,
          start: startIso,
          end: endIso,
          allDay: false,
          spaceId: block.spaceId,
          timeZone,
        });
      }),
    ).catch(() => undefined);
  }

  function openContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    const frame = gridRef.current;
    const target = event.target;
    if (!frame || !(target instanceof Element)) return;
    if (
      target.closest(
        ".calendar-draft, .calendar-event-preview, .calendar-context-menu",
      )
    )
      return;
    if (popoverDirty) {
      event.preventDefault();
      return;
    }
    const key = target
      .closest(".fc-event")
      ?.getAttribute("data-todex-event-id");
    const block = key ? blocks.find((item) => item.key === key) : undefined;
    const anchor = dateAtPoint(event.clientX, event.clientY);
    if (block && !selectable(block)) return;
    if (!block && !anchor) return;
    event.preventDefault();
    let keys: string[] = [];
    if (block) {
      keys = selected.has(block.key) ? [...selected] : [block.key];
      if (!selected.has(block.key)) setSelected(new Set([block.key]));
    }
    const rect = frame.getBoundingClientRect();
    closePreview();
    setMenu({
      id: Date.now(),
      keys,
      anchor: block ? null : anchor,
      left: event.clientX - rect.left,
      top: event.clientY - rect.top,
    });
  }

  const onKeyRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  onKeyRef.current = (event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest("input, textarea, select"))
    )
      return;
    if (event.key === "Escape" && selected.size > 0) {
      setSelected(new Set());
      return;
    }
    const command = event.metaKey || event.ctrlKey;
    if (!command && !event.altKey && /^[1-7]$/.test(event.key)) {
      setDayCount(Number(event.key));
      return;
    }
    if (!command && event.shiftKey && event.key.toLowerCase() === "n") {
      event.preventDefault();
      if (!blockedByChanges()) selectPrevious();
      return;
    }
    if (command && event.key === "Backspace") {
      const items = targetBlocks();
      if (items.length === 0) return;
      event.preventDefault();
      deleteBlocks(items, event.shiftKey);
      return;
    }
    if (command && !event.shiftKey && event.key.toLowerCase() === "d") {
      const items = targetBlocks();
      if (items.length === 0) return;
      event.preventDefault();
      duplicateBlocks(items);
      return;
    }
    if (command && !event.shiftKey && event.key.toLowerCase() === "l") {
      const items = targetBlocks();
      if (items.length === 0) return;
      event.preventDefault();
      copyLink(items[0]);
      return;
    }
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "c" || key === "x") {
      if (window.getSelection()?.toString()) return;
      const items = targetBlocks();
      if (items.length === 0) return;
      event.preventDefault();
      copyBlocks(items, key === "x" ? "cut" : "copy");
      return;
    }
    if (key === "v" && clipboard) {
      const point = lastPointRef.current;
      const anchor =
        draft && !draft.allDay
          ? draft.start
          : point && dateAtPoint(point.x, point.y);
      if (!anchor) return;
      event.preventDefault();
      if (blockedByChanges()) return;
      calendarRef.current?.getApi().unselect();
      void pasteAt(anchor);
    }
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => onKeyRef.current(event);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      ref={rootRef}
      className="todex-calendar flex min-h-0 min-w-0 flex-1 flex-col"
      data-draft-kind={draft?.kind}
      data-calendar-mode={mode}
      data-dense={dayCount >= DENSE_DAY_COUNT || undefined}
      data-all-day-collapsed={allDayCollapsed || undefined}
      style={{
        ["--todex-day-count" as string]: String(dayCount),
        ["--todex-hour-height" as string]: `${hourHeight}px`,
        ...nowLineSpan(range.from, dayCount),
      }}
    >
      <CalendarToolbar
        rangeFrom={range.from}
        rangeTo={range.to}
        onPrevious={() => calendarRef.current?.getApi().prev()}
        onNext={() => calendarRef.current?.getApi().next()}
        onToday={() => calendarRef.current?.getApi().gotoDate(new Date())}
        onNew={openNewEvent}
        onZoom={zoom}
      />
      <div className="flex min-h-0 flex-1 gap-4 px-4 pb-4 xl:px-8">
        <div
          ref={gridRef}
          className={cn(
            "relative flex min-w-0 flex-1",
            showingPrevious && staleContentClassName,
          )}
          onPointerMove={(event) => {
            lastPointRef.current = { x: event.clientX, y: event.clientY };
          }}
          onContextMenu={openContextMenu}
        >
          <div className="min-w-0 flex-1 rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] p-[5px]">
            <div className="h-full overflow-hidden rounded-xl border border-[#222226] bg-[#141416]">
              <FullCalendar
                ref={calendarRef}
                plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
                initialView={calendarViewName(dayCount)}
                initialDate={range.from}
                headerToolbar={false}
                height="100%"
                nowIndicator
                selectable={!popoverDirty}
                unselectAuto={!popoverDirty}
                selectMirror={false}
                selectMinDistance={0}
                unselectCancel=".calendar-draft,.calendar-event-preview,[data-radix-popper-content-wrapper],[role='dialog']"
                droppable
                editable
                eventResizableFromStart
                eventDurationEditable
                slotEventOverlap={false}
                firstDay={1}
                slotDuration="00:30:00"
                snapDuration="00:15:00"
                slotLabelInterval="01:00:00"
                slotLabelContent={(arg) =>
                  formatMinuteOfDay(arg.time.milliseconds / 60_000, timeFormat)
                }
                scrollTime={scrollTime()}
                allDaySlot
                allDayContent={() => (
                  <AllDayToggle
                    collapsed={allDayCollapsed}
                    onToggle={() => setAllDayCollapsed(!allDayCollapsed)}
                  />
                )}
                businessHours={plannableShading ?? false}
                eventOrder="start,order,-duration,allDay,title"
                views={CALENDAR_VIEWS}
                events={blocks.map((block) => ({
                  id: block.key,
                  title: block.title,
                  ...fullCalendarEventBounds(
                    block.start,
                    block.end,
                    block.allDay,
                    timeZone,
                  ),
                  allDay: block.allDay,
                  backgroundColor: "transparent",
                  borderColor: "transparent",
                  textColor: "var(--foreground)",
                  editable: !block.readOnly,
                  classNames: [
                    ...chipClassNames(block),
                    selected.has(block.key) || preview?.block.key === block.key
                      ? "todex-cal-selected"
                      : "",
                    clipboard?.mode === "cut" &&
                    clipboard.blocks.some((item) => item.key === block.key)
                      ? "todex-cal-cut"
                      : "",
                    overlay?.changedKeys.has(block.key)
                      ? "todex-cal-rescale-from"
                      : "",
                  ].filter(Boolean),
                  extendedProps: {
                    ...block,
                    scopeRows: scopeRows.get(block.key),
                    order: block.kind === "due" ? 1 : 0,
                    hint: blockHint(
                      block,
                      boards,
                      distribution.data?.spaces ?? [],
                      timeZone,
                    ),
                  },
                }))}
                dayHeaderContent={(arg) => (
                  <DayHeader
                    date={arg.date}
                    isToday={arg.isToday}
                    isPast={arg.isPast}
                    mode={mode}
                  />
                )}
                nowIndicatorContent={(arg) =>
                  arg.isAxis ? (
                    <span className="todex-now-pill">
                      {formatTimeOfDay(arg.date, timeFormat)}
                    </span>
                  ) : (
                    <>
                      <span aria-hidden className="todex-past-shade" />
                      <span aria-hidden className="todex-now-dot" />
                    </>
                  )
                }
                eventContent={(arg) => (
                  <CalendarChip
                    arg={arg}
                    timeFormat={timeFormat}
                    hourHeight={hourHeight}
                  />
                )}
                datesSet={(arg) => {
                  rememberRange(arg, setRange);
                  const axis = rootRef.current?.querySelector(
                    ".fc-col-header .fc-timegrid-axis",
                  );
                  if (axis) axis.textContent = shortZoneName();
                }}
                select={(selection) => {
                  const frame = gridRef.current;
                  if (!frame) return;
                  // ⇧ + drag over the grid selects the events it covers.
                  if (selection.jsEvent?.shiftKey && !selection.allDay) {
                    const covered = blocksInSelection(
                      blocks.filter(selectable),
                      selection.start,
                      selection.end,
                    );
                    closePreview();
                    setSelected((current) => {
                      const next = new Set(current);
                      for (const block of covered) next.add(block.key);
                      return next;
                    });
                    calendarRef.current?.getApi().unselect();
                    return;
                  }
                  const keep = keepDraftFields.current;
                  keepDraftFields.current = false;
                  if (!keep) {
                    setDraftSession((session) => session + 1);
                    closePreview();
                  }
                  const point = selection.jsEvent;
                  const kind = draftKindRef.current;
                  const openDraft = () => {
                    // Moved to a date that is not shown: the card stays put.
                    if (keep && !frame.querySelector(".fc-highlight")) {
                      const { start, end, allDay } = selection;
                      setDraft((current) =>
                        current ? { ...current, start, end, allDay } : current,
                      );
                      return;
                    }
                    const origin = selectionOrigin(frame, point);
                    draftOriginRef.current = origin;
                    const anchor = menuAnchor(
                      frame,
                      origin,
                      DRAFT_MENU_WIDTH,
                      DRAFT_MENU_HEIGHT,
                    );
                    setDraft((current) => ({
                      start: selection.start,
                      end: selection.end,
                      allDay: selection.allDay,
                      kind: keep && current ? current.kind : kind,
                      left: anchor.left,
                      top: anchor.top,
                      maxHeight: anchor.maxHeight,
                    }));
                  };
                  if (point) openDraft();
                  else requestAnimationFrame(openDraft);
                }}
                unselect={() => {
                  // Dragging a block also unselects, which must not lose a draft.
                  if (keepDraftFields.current || popoverDirty) return;
                  closeDraft();
                }}
                eventClick={(arg) => {
                  const block = arg.event.extendedProps as CalendarBlock;
                  if (block.kind === "summary") {
                    setAllDayCollapsed(false);
                    return;
                  }
                  if (block.key === preview?.block.key && popoverDirty) return;
                  if (blockedByChanges()) return;
                  calendarRef.current?.getApi().unselect();
                  if (arg.jsEvent.shiftKey) {
                    if (!selectable(block)) return;
                    closePreview();
                    setSelected((current) => toggled(current, block.key));
                    return;
                  }
                  if (selected.size > 0) setSelected(new Set());
                  const scopeTaskId = scopeTaskIdAt(arg.jsEvent.target);
                  if (scopeTaskId) {
                    closePreview();
                    openTask(scopeTaskId);
                    return;
                  }
                  if (block.kind === "session" && block.sessionId) {
                    closePreview();
                    openSession(block.sessionId);
                    return;
                  }
                  if (block.kind === "task" ? !block.taskId : !block.eventId) {
                    const dueTask =
                      block.kind === "due" &&
                      tasks.find((task) => task.id === block.taskId);
                    if (!dueTask) {
                      closePreview();
                      return;
                    }
                    clearLink();
                    openPreview(
                      taskPopoverBlock({
                        task: dueTask,
                        boards,
                        visible: {
                          from: new Date(range.from),
                          to: new Date(range.to),
                        },
                        now: new Date(),
                      }),
                      arg.el,
                    );
                    return;
                  }
                  clearLink();
                  openPreview(block, arg.el);
                }}
                eventsSet={() => {
                  scheduleRepaintTimegridOverlapLayout(
                    rootRef.current,
                    blocksRef.current,
                    modeRef.current,
                  );
                }}
                eventDidMount={(arg) => {
                  stampHarnessEvent(arg.el, arg.event.id);
                  // Outline styles (declined, rescale) need the colour on the event box itself.
                  const color = (arg.event.extendedProps as { color?: string })
                    .color;
                  if (color)
                    arg.el.style.setProperty("--todex-block-color", color);
                  scheduleRepaintTimegridOverlapLayout(
                    rootRef.current,
                    blocksRef.current,
                    modeRef.current,
                  );
                }}
                eventDrop={(arg) => {
                  void moveBlock(arg, editEvent, updateTask);
                }}
                eventResize={(arg) => {
                  void resizeBlock(arg, editEvent, updateTask);
                }}
                eventReceive={(arg) => {
                  const taskId = arg.event.extendedProps.taskId as
                    string | undefined;
                  const templateId = arg.event.extendedProps.templateId as
                    string | undefined;
                  const title = arg.event.title;
                  const start = arg.event.start;
                  const end = arg.event.end;
                  arg.event.remove();
                  if (!start || !end) return;
                  if (taskId) {
                    void updateTask(taskId, {
                      startAt: start.toISOString(),
                      endAt: end.toISOString(),
                    });
                    return;
                  }
                  if (!templateId) return;
                  const duration = end.getTime() - start.getTime();
                  if (!arg.event.allDay && duration < 15 * 60 * 1000) return;
                  void createEvent({
                    title,
                    start: start.toISOString(),
                    end: end.toISOString(),
                    allDay: arg.event.allDay,
                    timeZone,
                    spaceId:
                      (arg.event.extendedProps.spaceId as
                        string | null | undefined) ?? null,
                    description:
                      (arg.event.extendedProps.description as
                        string | undefined) ?? "",
                    taskScope:
                      (arg.event.extendedProps.taskScope as
                        string[] | undefined) ?? [],
                  });
                }}
              />
            </div>
          </div>
          {blocks.length === 0 &&
          isRangeLoaded &&
          !showingPrevious &&
          !draft ? (
            <EmptyRange mode={mode} />
          ) : null}
          {menu ? (
            <PopupExit
              key={menu.id}
              dismissRef={menuDismiss}
              onExited={() => setMenu(null)}
            >
              <CalendarContextMenu
                menu={menu}
                blocks={menuBlocks}
                canPaste={Boolean(clipboard && menu.anchor)}
                onOpen={(block, options) => {
                  setSelected(new Set());
                  openPreview(block, blockElement(block), options);
                }}
                onNew={(kind) => {
                  if (menu.anchor) openNewAt(menu.anchor, kind);
                }}
                onRsvp={(status) => void rsvpBlocks(menuBlocks, status)}
                onDuplicate={() => duplicateBlocks(menuBlocks)}
                onCopyLink={() => copyLink(menuBlocks[0])}
                onDelete={() => deleteBlocks(menuBlocks, false)}
                onCopy={() => copyBlocks(menuBlocks, "copy")}
                onCut={() => copyBlocks(menuBlocks, "cut")}
                onPaste={() => {
                  if (menu.anchor) void pasteAt(menu.anchor);
                }}
                onClose={closeMenu}
              />
            </PopupExit>
          ) : null}
          {draft ? (
            <PopupExit
              key={draftSession}
              dismissRef={draftDismiss}
              onExited={() => setDraft(null)}
            >
              <CalendarDraft
                ref={draftFormRef}
                key={draftSession}
                draft={draft}
                onKind={(kind) =>
                  setDraft((current) =>
                    current ? { ...current, kind } : current,
                  )
                }
                onRange={(slot) => {
                  keepDraftFields.current = true;
                  calendarRef.current?.getApi().select(slot);
                  keepDraftFields.current = false;
                }}
                onCancel={() => {
                  closeDraft();
                  calendarRef.current?.getApi().unselect();
                }}
                onDirty={setPopoverDirty}
                onCreate={async (created) => {
                  await (created.kind === "task"
                    ? createTask(created.body)
                    : createEvent(created.body));
                  closeDraft();
                  calendarRef.current?.getApi().unselect();
                }}
              />
            </PopupExit>
          ) : null}
          {preview?.block.kind === "task" && preview.block.taskId ? (
            <PopupExit
              key={preview.block.key}
              dismissRef={previewDismiss}
              onExited={() => setPreview(null)}
            >
              <CalendarTaskPreview
                key={preview.block.key}
                preview={preview}
                blocked={blockedByChanges}
                onClose={() => closePreview()}
                onDirty={setPopoverDirty}
              />
            </PopupExit>
          ) : null}
          {preview && preview.block.kind !== "task" ? (
            <PopupExit
              key={preview.block.key}
              dismissRef={previewDismiss}
              onExited={() => setPreview(null)}
            >
              <CalendarEventPreview
                key={preview.block.key}
                preview={preview}
                onDirty={setPopoverDirty}
                onOpenTask={(taskId) => {
                  if (blockedByChanges()) return;
                  closePreview();
                  openTask(taskId);
                }}
                canDeleteOne={Boolean(previewOccurrence(preview.block, events))}
                onDelete={(scope) => {
                  const block = preview.block;
                  const seriesId = block.seriesEventId ?? block.eventId;
                  const occurrence = previewOccurrence(block, events);
                  closePreview();
                  if (!seriesId) return;
                  void (scope === "instance" && occurrence
                    ? removeEvent(seriesId, "instance", occurrence)
                    : removeEvent(
                        seriesId,
                        block.series ? "series" : undefined,
                      ));
                }}
                onClose={() => closePreview()}
                onSave={async ({ body, buffers }) => {
                  const block = preview.block;
                  if (!block.eventId) return;
                  let seriesId = block.seriesEventId ?? block.eventId;
                  if (body) {
                    const saved = await editEvent(
                      block.eventId,
                      block.originalStart,
                      body,
                    );
                    if (!saved) return;
                    // "This and following" starts a new series.
                    seriesId = saved.seriesEventId ?? saved.id;
                  }
                  if (buffers) {
                    await updateEvent(seriesId, {
                      ...buffers,
                      scope: "series",
                    });
                  }
                  closePreview();
                }}
                onRsvp={(status) => {
                  const block = preview.block;
                  if (!block.eventId) return;
                  const before = block.rsvpStatus;
                  const show = (rsvpStatus: CalendarRsvpStatus | null) =>
                    setPreview((current) =>
                      current
                        ? {
                            ...current,
                            block: { ...current.block, rsvpStatus },
                          }
                        : current,
                    );
                  show(status);
                  void rsvpBlocks([block], status).then((done) => {
                    if (!done) show(before);
                  });
                }}
              />
            </PopupExit>
          ) : null}
        </div>
        <CalendarSideSlot />
      </div>
    </div>
  );
}

async function moveBlock(
  arg: EventDropArg,
  editEvent: CalendarEditEvent,
  updateTask: (
    taskId: string,
    patch: { slotId?: string | null; startAt?: string; endAt?: string },
  ) => Promise<unknown>,
) {
  const block = arg.event.extendedProps as {
    kind?: string;
    eventId?: string | null;
    taskId?: string | null;
    slotId?: string | null;
    originalStart?: string | null;
    series?: boolean;
  };
  const start = arg.event.start;
  const end = arg.event.end;
  if (!start || !end) return arg.revert();
  if (!arg.event.allDay && end.getTime() - start.getTime() < 15 * 60 * 1000) {
    arg.revert();
    return;
  }
  try {
    if (block.kind === "task" && block.taskId) {
      await updateTask(block.taskId, {
        slotId: block.slotId,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
      });
      return;
    }
    if (!block.eventId) return arg.revert();
    const saved = await editEvent(block.eventId, block.originalStart ?? null, {
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: arg.event.allDay,
      // ⌘ + drag emails the guests; ⌘⇧ + drag (and a plain drag) stays silent.
      ...(notifiesGuests(arg.jsEvent) ? { notifyGuests: true } : {}),
    });
    if (!saved) arg.revert();
  } catch {
    arg.revert();
  }
}

async function resizeBlock(
  arg: EventResizeDoneArg,
  editEvent: CalendarEditEvent,
  updateTask: (
    taskId: string,
    patch: { slotId?: string | null; startAt?: string; endAt?: string },
  ) => Promise<unknown>,
) {
  const block = arg.event.extendedProps as {
    kind?: string;
    eventId?: string | null;
    taskId?: string | null;
    slotId?: string | null;
    originalStart?: string | null;
    series?: boolean;
  };
  const start = arg.event.start;
  const end = arg.event.end;
  if (!start || !end) return arg.revert();
  if (!arg.event.allDay && end.getTime() - start.getTime() < 15 * 60 * 1000) {
    arg.revert();
    return;
  }
  try {
    if (block.kind === "task" && block.taskId) {
      await updateTask(block.taskId, {
        slotId: block.slotId,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
      });
      return;
    }
    if (!block.eventId) return arg.revert();
    const saved = await editEvent(block.eventId, block.originalStart ?? null, {
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: arg.event.allDay,
      // ⌘ + drag emails the guests; ⌘⇧ + drag (and a plain drag) stays silent.
      ...(notifiesGuests(arg.jsEvent) ? { notifyGuests: true } : {}),
    });
    if (!saved) arg.revert();
  } catch {
    arg.revert();
  }
}

/** Floats over the empty hours; clicks go through to the grid. */
function EmptyRange({ mode }: { mode: CalendarMode }) {
  const isTracked = mode === "actual";
  return (
    <div className="pointer-events-none absolute inset-0 z-[2] grid place-items-center pl-14">
      <EmptyState
        icon={isTracked ? ClockIcon : CalendarIcon}
        title={isTracked ? "Nothing tracked yet" : "Nothing on these days"}
        text={
          isTracked
            ? "Run a session in Execution and the time you spent shows up here."
            : "Drag over the hours to add a block, or pull in a task from To schedule."
        }
        className="flex-none rounded-2xl border border-[#222226] bg-[#0b0b0d]/90 px-8 py-6"
      />
    </div>
  );
}

function afterCommit(call: () => void): () => void {
  let cancelled = false;
  queueMicrotask(() => {
    if (!cancelled) call();
  });
  return () => {
    cancelled = true;
  };
}

function rememberRange(
  arg: DatesSetArg,
  setRange: (range: { from: string; to: string }) => void,
) {
  setRange({ from: arg.start.toISOString(), to: arg.end.toISOString() });
}

function shortZoneName() {
  const part = new Intl.DateTimeFormat(undefined, {
    timeZoneName: "short",
  })
    .formatToParts(new Date())
    .find((item) => item.type === "timeZoneName");
  return part?.value ?? "";
}

function menuAnchor(
  frame: HTMLElement,
  origin: SelectionOrigin,
  menuWidth: number,
  menuHeight: number,
) {
  const rect = frame.getBoundingClientRect();
  const left = clamp(
    origin.x - rect.left,
    MENU_GAP,
    Math.max(MENU_GAP, rect.width - menuWidth - MENU_GAP),
  );
  const aboveEdge = clamp(origin.top - rect.top, 0, rect.height);
  const belowEdge = clamp(origin.bottom - rect.top, 0, rect.height);
  const spaceAbove = aboveEdge - MENU_GAP;
  const spaceBelow = rect.height - belowEdge - MENU_GAP;
  const placeBelow = spaceBelow >= menuHeight || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(
    0,
    Math.min(menuHeight, placeBelow ? spaceBelow : spaceAbove),
  );
  const top = clamp(
    placeBelow ? belowEdge + MENU_GAP : aboveEdge - MENU_GAP - maxHeight,
    0,
    Math.max(0, rect.height - maxHeight),
  );
  return { left, top, maxHeight };
}

function selectionOrigin(
  frame: HTMLElement,
  point: { clientX: number; clientY: number } | null,
): SelectionOrigin {
  const highlight = frame
    .querySelector(".fc-highlight")
    ?.getBoundingClientRect();
  if (highlight && highlight.width > 0 && highlight.height > 0) {
    return { x: highlight.right, top: highlight.top, bottom: highlight.bottom };
  }
  if (point) {
    return { x: point.clientX, top: point.clientY, bottom: point.clientY };
  }
  const rect = frame.getBoundingClientRect();
  return {
    x: rect.left + 96,
    top: rect.top + 96,
    bottom: rect.top + 96,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function scrollTime(): string {
  const now = new Date();
  const hour = Math.max(0, now.getHours() - 2);
  return `${String(hour).padStart(2, "0")}:00:00`;
}

/** The scrolling box around the hours; the all-day row and headers are outside it. */
function timeScroller(root: HTMLElement | null) {
  const body = root?.querySelector(".fc-timegrid-body");
  return body?.closest<HTMLElement>(".fc-scroller") ?? null;
}

const MENU_GAP = 8;
const DRAFT_MENU_WIDTH = 360;
const DRAFT_MENU_HEIGHT = 280;

interface OpenPreview extends EventPreview {
  /** Opened from the address, so leaving that address closes it. */
  linked?: boolean;
}

interface SelectionOrigin {
  x: number;
  top: number;
  bottom: number;
}

type CalendarEditEvent = (
  eventId: string,
  originalStart: string | null,
  body: Record<string, unknown>,
  scope?: SeriesScope,
) => Promise<unknown>;

/** The occurrence a clicked block stands for (its original start), when it repeats. */
function previewOccurrence(
  block: {
    series: boolean;
    eventId: string | null;
    originalStart: string | null;
  },
  events: {
    id: string;
    seriesEventId: string | null;
    originalStart: string | null;
  }[],
) {
  if (!block.series) return null;
  if (block.originalStart) return block.originalStart;
  // A moved occurrence is its own row that remembers where it came from.
  const row = events.find((event) => event.id === block.eventId);
  return row?.seriesEventId ? row.originalStart : null;
}

/** Blocks that can be multi-selected, copied and cut: timed events and tasks. */
function selectable(block: CalendarBlock) {
  if (block.allDay) return false;
  if (block.kind === "event") return Boolean(block.eventId);
  return block.kind === "task" && Boolean(block.taskId);
}

function toggled(set: ReadonlySet<string>, key: string) {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

interface BlockClipboard {
  mode: "copy" | "cut";
  blocks: CalendarBlock[];
}

interface ContextMenuState {
  /** A new menu while the last one still fades out must not close with it. */
  id: number;
  left: number;
  top: number;
  keys: string[];
  /** Where Paste puts the clipboard: the slot that was right-clicked. */
  anchor: Date | null;
}

function notifiesGuests(event: MouseEvent) {
  return (event.metaKey || event.ctrlKey) && !event.shiftKey;
}

/** How many day columns lie before and after today, for the thin now line on other days. */
function nowLineSpan(rangeFrom: string, dayCount: number) {
  const first = new Date(rangeFrom);
  first.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const index = Math.round((today.getTime() - first.getTime()) / 86_400_000);
  if (index < 0 || index >= dayCount) return {};
  return {
    ["--todex-days-before" as string]: String(index),
    ["--todex-days-after" as string]: String(dayCount - index - 1),
  };
}
