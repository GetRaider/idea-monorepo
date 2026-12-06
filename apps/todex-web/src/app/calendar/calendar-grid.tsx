"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import type {
  DatesSetArg,
  EventClickArg,
  EventContentArg,
  EventDropArg,
} from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import { useQuery } from "@tanstack/react-query";
import timeGridPlugin from "@fullcalendar/timegrid";
import { CalendarIcon, LockIcon, TasksIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";
import type { CalendarRsvpStatus } from "@repo/api/todex";
import { toast } from "sonner";

import { formatChipRange } from "./calendar-actual";
import {
  blockHint,
  blocksForRange,
  bufferBlocks,
  visibleBlocks,
  type CalendarBlock,
} from "./calendar-blocks";
import { dateAtPoint, pasteTargets } from "./calendar-clipboard";
import { CalendarContextMenu } from "./calendar-context-menu";
import { deviceTimeZone } from "./calendar-datetime";
import {
  ensureTimegridOverlapLayoutObserver,
  overlapStamp,
  scheduleRepaintTimegridOverlapLayout,
  stampHarnessEvent,
} from "./calendar-overlap";
import {
  CalendarDraft,
  type DraftFields,
  type DraftSelection,
} from "./calendar-draft";
import {
  CalendarEventPreview,
  type EventPreview,
} from "./calendar-event-preview";
import { useCalendar } from "./calendar-provider";
import { CalendarTaskPreview } from "./calendar-task-card";
import { CalendarToolbar } from "./calendar-toolbar";
import { rescaleOverlay } from "./calendar-rescale-helpers";
import { DISTRIBUTION_QUERY_KEY } from "./time-distribution-helpers";
import "./calendar.css";

export function CalendarGrid() {
  const calendarRef = useRef<FullCalendar>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const draftFormRef = useRef<HTMLFormElement>(null);
  const draftOriginRef = useRef<SelectionOrigin | null>(null);
  const keepDraftFields = useRef(false);
  const [draft, setDraft] = useState<DraftSelection | null>(null);
  const [draftSession, setDraftSession] = useState(0);
  const [preview, setPreview] = useState<EventPreview | null>(null);
  // Cmd/Ctrl-click picks several blocks; right-click or ⌘C/⌘X/⌘V acts on them.
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [clipboard, setClipboard] = useState<BlockClipboard | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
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
      locks,
      tasks,
      sessions,
      boards,
      range,
      visibility,
      focusRequest,
      mode,
      dayCount,
      preferencesReady,
      previews,
      rescale,
    },
    actions: {
      setRange,
      openEvent,
      openTask,
      openComposer,
      openSession,
      createEvent,
      updateEvent,
      editEvent,
      removeEvent,
      createTask,
      updateTask,
    },
  } = useCalendar();
  const timeZone = deviceTimeZone();
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: todexClient.calendar.distribution.get,
  });
  const baseBlocks = useMemo(
    () =>
      visibleBlocks(
        blocksForRange(
          events,
          tasks,
          sessions,
          boards,
          new Date(range.from),
          new Date(range.to),
          new Date(),
          timeZone,
          previews,
          locks,
        ),
        visibility,
        mode,
      ),
    [
      events,
      tasks,
      sessions,
      boards,
      locks,
      range.from,
      range.to,
      visibility,
      mode,
      timeZone,
      previews,
    ],
  );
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
  const blocks = useMemo(
    () => [
      ...baseBlocks,
      ...bufferBlocks(baseBlocks),
      ...(overlay ? overlay.ghosts : []),
    ],
    [baseBlocks, overlay],
  );

  useEffect(() => {
    if (!focusRequest) return;
    calendarRef.current?.getApi().gotoDate(focusRequest.date);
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
    const api = calendarRef.current?.getApi();
    if (!api || !preferencesReady) return;
    const view = CALENDAR_VIEW_BY_DAY_COUNT[dayCount];
    if (!view || api.view.type === view) return;
    api.changeView(view);
  }, [dayCount, preferencesReady]);

  useEffect(() => {
    if (!preview) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      // Menus of the card (Repeat, dropdowns, date picker) render in portals.
      if (
        target.closest(
          ".calendar-event-preview, .fc-event, [data-radix-popper-content-wrapper], [role='dialog']",
        )
      )
        return;
      setPreview(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [preview]);

  useLayoutEffect(() => {
    scheduleRepaintTimegridOverlapLayout(rootRef.current, blocks, mode);
  }, [blocks, mode]);

  const dayCountForGrid = dayCount;

  function openFullEditor(fields: DraftFields) {
    openComposer({
      title: fields.title,
      taskId: fields.taskId,
      kind: fields.kind,
      start: fields.start,
      end: fields.end,
      allDay: fields.allDay,
    });
    calendarRef.current?.getApi().unselect();
  }

  function openNewEvent() {
    const { start, end } = quarterHourSlot(new Date());
    calendarRef.current?.getApi().unselect();
    openComposer({
      title: "",
      start: start.toISOString(),
      end: end.toISOString(),
      allDay: false,
      kind: "event",
      taskId: "",
    });
  }

  const menuBlocks = menu
    ? blocks.filter((block) => menu.keys.includes(block.key))
    : [];

  function rsvpBlock(block: CalendarBlock, status: CalendarRsvpStatus | null) {
    if (block.kind !== "event" || !block.eventId) return;
    void updateEvent(block.eventId, {
      rsvpStatus: status,
      ...(block.series && block.originalStart
        ? { scope: "instance", originalStart: block.originalStart }
        : {}),
    });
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
    const { mode } = clipboard;
    if (mode === "cut") setClipboard(null);
    setSelected(new Set());
    await Promise.all(
      pasteTargets(clipboard.blocks, anchor).map(({ block, start, end }) => {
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
    if (target.closest(".calendar-draft, .calendar-event-preview, .calendar-context-menu"))
      return;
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
    setPreview(null);
    setMenu({
      keys,
      anchor: block ? null : anchor,
      left: clamp(event.clientX - rect.left, MENU_GAP, rect.width - 216),
      top: clamp(event.clientY - rect.top, MENU_GAP, rect.height - 200),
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
    if (!(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "c" || key === "x") {
      if (window.getSelection()?.toString()) return;
      const keys = selected.size > 0 ? selected : new Set(preview ? [preview.block.key] : []);
      const items = blocks.filter((block) => keys.has(block.key));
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
      style={{ ["--todex-day-count" as string]: String(dayCountForGrid) }}
    >
      <CalendarToolbar
        rangeFrom={range.from}
        rangeTo={range.to}
        onPrevious={() => calendarRef.current?.getApi().prev()}
        onNext={() => calendarRef.current?.getApi().next()}
        onToday={() => calendarRef.current?.getApi().gotoDate(new Date())}
        onNew={openNewEvent}
      />
      <div
        ref={gridRef}
        className="relative min-h-0 flex-1 px-2 pb-2"
        onPointerMove={(event) => {
          lastPointRef.current = { x: event.clientX, y: event.clientY };
        }}
        onContextMenu={openContextMenu}
      >
        <FullCalendar
          ref={calendarRef}
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
          initialView={
            CALENDAR_VIEW_BY_DAY_COUNT[dayCount] ?? "timeGridRollingWeek"
          }
          headerToolbar={false}
          height="100%"
          nowIndicator
          selectable
          selectMirror={false}
          selectMinDistance={0}
          unselectCancel=".calendar-draft,.calendar-event-preview,[data-radix-popper-content-wrapper]"
          droppable
          editable
          eventResizableFromStart
          eventDurationEditable
          slotEventOverlap={false}
          firstDay={1}
          slotDuration="00:30:00"
          snapDuration="00:15:00"
          slotLabelInterval="01:00:00"
          slotLabelFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            meridiem: "short",
          }}
          scrollTime={scrollTime()}
          allDaySlot
          allDayText="All day"
          views={CALENDAR_VIEWS}
          events={blocks.map((block) => ({
            id: block.key,
            title: block.title,
            start: block.start,
            end: block.end,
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
              overlay?.changedKeys.has(block.key) ? "todex-cal-rescale-from" : "",
            ].filter(Boolean),
            extendedProps: {
              ...block,
              hint: blockHint(
                block,
                boards,
                distribution.data?.spaces ?? [],
                timeZone,
              ),
            },
          }))}
          dayHeaderContent={(arg) => (
            <DayHeader date={arg.date} isToday={arg.isToday} mode={mode} />
          )}
          nowIndicatorContent={(arg) =>
            arg.isAxis ? (
              <span className="todex-now-pill">
                {formatClock(arg.date, false)}
              </span>
            ) : null
          }
          eventContent={(arg) => <CalendarChip arg={arg} />}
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
            const keep = keepDraftFields.current;
            keepDraftFields.current = false;
            if (!keep) {
              setDraftSession((session) => session + 1);
              setPreview(null);
            }
            const point = selection.jsEvent;
            const openDraft = () => {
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
                kind: keep && current ? current.kind : "event",
                left: anchor.left,
                top: anchor.top,
                maxHeight: anchor.maxHeight,
              }));
            };
            if (point) openDraft();
            else requestAnimationFrame(openDraft);
          }}
          unselect={() => {
            if (keepDraftFields.current) return;
            setDraft(null);
          }}
          eventClick={(arg) => {
            const block = arg.event.extendedProps as CalendarBlock;
            calendarRef.current?.getApi().unselect();
            if (arg.jsEvent.metaKey || arg.jsEvent.ctrlKey) {
              if (!selectable(block)) return;
              setPreview(null);
              setSelected((current) => toggled(current, block.key));
              return;
            }
            if (selected.size > 0) setSelected(new Set());
            if (block.kind === "session" && block.sessionId) {
              setPreview(null);
              openSession(block.sessionId);
              return;
            }
            const frame = gridRef.current;
            if (!frame) return;
            if (block.kind === "task" ? !block.taskId : !block.eventId) {
              setPreview(null);
              openBlock(arg, openEvent, openTask);
              return;
            }
            const rect = arg.el.getBoundingClientRect();
            const anchor = menuAnchor(
              frame,
              { x: rect.right, top: rect.top, bottom: rect.bottom },
              DRAFT_MENU_WIDTH,
              380,
            );
            setPreview({
              block,
              left: anchor.left,
              top: anchor.top,
              maxHeight: anchor.maxHeight,
            });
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
            const color = (arg.event.extendedProps as { color?: string }).color;
            if (color) arg.el.style.setProperty("--todex-block-color", color);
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
            const taskId = arg.event.extendedProps.taskId as string | undefined;
            const templateId = arg.event.extendedProps.templateId as
              | string
              | undefined;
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
                  | string
                  | null
                  | undefined) ?? null,
              description:
                (arg.event.extendedProps.description as string | undefined) ??
                "",
              taskScope:
                (arg.event.extendedProps.taskScope as string[] | undefined) ??
                [],
            });
          }}
        />
        {menu ? (
          <CalendarContextMenu
            menu={menu}
            count={menu.keys.length}
            canRsvp={menuBlocks.some((block) => block.kind === "event")}
            canCut={menuBlocks.some((block) => !block.readOnly)}
            canPaste={Boolean(clipboard && menu.anchor)}
            onRsvp={(status) => {
              for (const block of menuBlocks) rsvpBlock(block, status);
              setMenu(null);
            }}
            onCopy={() => {
              copyBlocks(menuBlocks, "copy");
              setMenu(null);
            }}
            onCut={() => {
              copyBlocks(menuBlocks, "cut");
              setMenu(null);
            }}
            onPaste={() => {
              if (menu.anchor) void pasteAt(menu.anchor);
              setMenu(null);
            }}
            onClose={() => setMenu(null)}
          />
        ) : null}
        {draft ? (
          <CalendarDraft
            ref={draftFormRef}
            key={draftSession}
            draft={draft}
            boards={boards}
            onKind={(kind) =>
              setDraft((current) => (current ? { ...current, kind } : current))
            }
            onRange={(start, end) => {
              keepDraftFields.current = true;
              calendarRef.current?.getApi().select(start, end);
              keepDraftFields.current = false;
            }}
            onCancel={() => calendarRef.current?.getApi().unselect()}
            onMore={(fields) => openFullEditor(fields)}
            onCreate={async (body) => {
              if (body.kind === "task") {
                await createTask({
                  spaceId: body.spaceId,
                  title: body.title,
                  startAt: body.startAt,
                  endAt: body.endAt,
                  recurrence: body.recurrence,
                });
              } else {
                await createEvent({
                  title: body.title,
                  start: body.start,
                  end: body.end,
                  allDay: body.allDay,
                  spaceId: body.spaceId,
                  recurrence: body.recurrence,
                  ...(body.autoscaleMode
                    ? { autoscaleMode: body.autoscaleMode }
                    : {}),
                  timeZone,
                });
              }
              calendarRef.current?.getApi().unselect();
            }}
          />
        ) : null}
        {preview?.block.kind === "task" && preview.block.taskId ? (
          <CalendarTaskPreview
            key={preview.block.key}
            position={preview}
            block={preview.block}
            task={tasks.find((task) => task.id === preview.block.taskId) ?? null}
            boards={boards}
            onClose={() => setPreview(null)}
            onMore={() => {
              if (preview.block.taskId) openTask(preview.block.taskId);
              setPreview(null);
            }}
            onSave={async (patch) => {
              const block = preview.block;
              if (!block.taskId) return;
              await updateTask(block.taskId, { slotId: block.slotId, ...patch });
              setPreview(null);
            }}
          />
        ) : null}
        {preview && preview.block.kind !== "task" ? (
          <CalendarEventPreview
            key={preview.block.key}
            preview={preview}
            series={
              events.find(
                (event) =>
                  event.id ===
                  (preview.block.seriesEventId ?? preview.block.eventId),
              ) ?? null
            }
            boards={boards}
            canDeleteOne={Boolean(previewOccurrence(preview.block, events))}
            onDelete={(scope) => {
              const block = preview.block;
              const seriesId = block.seriesEventId ?? block.eventId;
              const occurrence = previewOccurrence(block, events);
              setPreview(null);
              if (!seriesId) return;
              void (scope === "instance" && occurrence
                ? removeEvent(seriesId, "instance", occurrence)
                : removeEvent(seriesId, block.series ? "series" : undefined));
            }}
            onClose={() => setPreview(null)}
            onMore={() => {
              const block = preview.block;
              if (block.eventId) openEvent(block.eventId, block.originalStart);
              setPreview(null);
            }}
            onSave={async (body) => {
              const block = preview.block;
              if (!block.eventId) return;
              const saved = await editEvent(
                block.eventId,
                block.originalStart,
                body,
              );
              if (saved) setPreview(null);
            }}
            onRsvp={(status) => {
              const block = preview.block;
              if (!block.eventId) return;
              const next = status;
              setPreview((current) =>
                current
                  ? {
                      ...current,
                      block: { ...current.block, rsvpStatus: next },
                    }
                  : current,
              );
              rsvpBlock(block, next);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function DayHeader({
  date,
  isToday,
  mode,
}: {
  date: Date;
  isToday: boolean;
  mode: "planned" | "actual" | "both";
}) {
  const weekday = date.toLocaleDateString(undefined, { weekday: "short" });
  return (
    <span className="flex w-full flex-col items-stretch gap-1">
      <span className="flex w-full justify-center">
        <span
          className={
            isToday
              ? "todex-day-pill inline-flex items-center gap-1 rounded-full px-2 py-0.5"
              : "inline-flex items-center gap-1 text-muted-foreground"
          }
        >
          <span className="font-medium">{weekday}</span>
          <span>{date.getDate()}</span>
        </span>
      </span>
      {mode === "both" ? (
        <span className="relative grid w-full grid-cols-2 text-[10px] font-medium text-muted-foreground">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border"
          />
          <span className="text-center">Planned</span>
          <span className="text-center">Actual</span>
        </span>
      ) : null}
    </span>
  );
}

function CalendarChip({ arg }: { arg: EventContentArg }) {
  const block = arg.event.extendedProps as CalendarBlock;
  const start = arg.event.start;
  const end = arg.event.end;
  const time =
    !arg.event.allDay && start && end ? formatChipRange(start, end) : null;
  const Icon = chipIcon(block);
  const short =
    !arg.event.allDay &&
    start &&
    end &&
    end.getTime() - start.getTime() <= 30 * 60_000;
  return (
    <div
      className={`fc-event-main-frame todex-cal-event-inner${short ? " todex-cal-short" : ""}`}
      title={(arg.event.extendedProps as { hint?: string | null }).hint ?? undefined}
      style={{ ["--todex-block-color" as string]: block.color }}
      {...overlapStamp(block)}
    >
      <span className="inline-flex h-3 w-3 shrink-0 items-center justify-center">
        <Icon
          size={10}
          className="todex-cal-secondary"
          aria-label={Icon === LockIcon ? "Locked for autoscale" : undefined}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="todex-cal-title text-[10px] font-medium leading-3">
          {arg.event.title}
        </span>
        {time ? (
          <span className="todex-cal-time todex-cal-secondary text-[9px] tabular-nums leading-tight">
            {time}
          </span>
        ) : null}
      </span>
    </div>
  );
}

function chipIcon(block: CalendarBlock) {
  if (block.kind !== "event") return TasksIcon;
  return block.autoscale?.mode === "locked" ? LockIcon : CalendarIcon;
}

function openBlock(
  arg: EventClickArg,
  openEvent: (eventId: string, originalStart?: string | null) => void,
  openTask: (taskId: string) => void,
) {
  const block = arg.event.extendedProps as {
    kind?: string;
    eventId?: string | null;
    taskId?: string | null;
    originalStart?: string | null;
    seriesEventId?: string | null;
  };
  if (
    block.kind === "preview" ||
    block.kind === "rescale" ||
    block.kind === "buffer"
  )
    return;
  if (block.kind === "task" && block.taskId) {
    openTask(block.taskId);
    return;
  }
  const eventId = block.originalStart ? block.seriesEventId : block.eventId;
  if (eventId) openEvent(eventId, block.originalStart);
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
    const saved = await editEvent(
      block.eventId,
      block.originalStart ?? null,
      {
        start: start.toISOString(),
        end: end.toISOString(),
        allDay: arg.event.allDay,
      },
      // Shift while dragging changes just this occurrence, no prompt.
      arg.jsEvent.shiftKey ? "instance" : undefined,
    );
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
    const saved = await editEvent(
      block.eventId,
      block.originalStart ?? null,
      {
        start: start.toISOString(),
        end: end.toISOString(),
        allDay: arg.event.allDay,
      },
      // Shift while dragging changes just this occurrence, no prompt.
      arg.jsEvent.shiftKey ? "instance" : undefined,
    );
    if (!saved) arg.revert();
  } catch {
    arg.revert();
  }
}

function rememberRange(
  arg: DatesSetArg,
  setRange: (range: { from: string; to: string }) => void,
) {
  setRange({ from: arg.start.toISOString(), to: arg.end.toISOString() });
}

function formatClock(date: Date, hour12: boolean) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12,
  }).format(date);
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

function chipClassNames(block: CalendarBlock) {
  return [
    "todex-cal-chip",
    block.kind === "task" || block.kind === "preview" ? "todex-cal-task" : "",
    block.kind === "preview" ? "opacity-50" : "",
    block.kind === "rescale" ? "todex-cal-rescale" : "",
    block.kind === "buffer" ? "todex-cal-buffer" : "",
    block.kind === "session" ? "todex-cal-session" : "",
    block.rsvpStatus === "no" ? "todex-cal-rsvp-no" : "",
    block.rsvpStatus === "maybe" ? "todex-cal-rsvp-maybe" : "",
  ].filter(Boolean);
}

function quarterHourSlot(now: Date) {
  const start = new Date(now);
  start.setSeconds(0, 0);
  start.setMinutes(start.getMinutes() - (start.getMinutes() % 15));
  return { start, end: new Date(start.getTime() + 15 * 60 * 1000) };
}

function scrollTime(): string {
  const now = new Date();
  const hour = Math.max(0, now.getHours() - 2);
  return `${String(hour).padStart(2, "0")}:00:00`;
}

const CALENDAR_VIEW_BY_DAY_COUNT: Record<number, string> = {
  1: "timeGridDay",
  2: "timeGridTwoDay",
  3: "timeGridThreeDay",
  4: "timeGridFourDay",
  5: "timeGridFiveDay",
  6: "timeGridSixDay",
  7: "timeGridRollingWeek",
};

const CALENDAR_VIEWS = {
  timeGridTwoDay: {
    type: "timeGrid",
    duration: { days: 2 },
    dateAlignment: "day",
  },
  timeGridThreeDay: {
    type: "timeGrid",
    duration: { days: 3 },
    dateAlignment: "day",
  },
  timeGridFourDay: {
    type: "timeGrid",
    duration: { days: 4 },
    dateAlignment: "day",
  },
  timeGridFiveDay: {
    type: "timeGrid",
    duration: { days: 5 },
    dateAlignment: "day",
  },
  timeGridSixDay: {
    type: "timeGrid",
    duration: { days: 6 },
    dateAlignment: "day",
  },
  timeGridRollingWeek: {
    type: "timeGrid",
    duration: { days: 7 },
    dateAlignment: "day",
  },
} as const;

const MENU_GAP = 8;
const DRAFT_MENU_WIDTH = 352;
const DRAFT_MENU_HEIGHT = 280;

interface SelectionOrigin {
  x: number;
  top: number;
  bottom: number;
}

type CalendarEditEvent = (
  eventId: string,
  originalStart: string | null,
  body: Record<string, unknown>,
  scope?: "instance",
) => Promise<unknown>;

/** The occurrence a clicked block stands for (its original start), when it repeats. */
function previewOccurrence(
  block: { series: boolean; eventId: string | null; originalStart: string | null },
  events: { id: string; seriesEventId: string | null; originalStart: string | null }[],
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
  left: number;
  top: number;
  keys: string[];
  /** Where Paste puts the clipboard: the slot that was right-clicked. */
  anchor: Date | null;
}
