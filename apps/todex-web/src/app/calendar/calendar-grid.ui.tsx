import type { MouseEvent } from "react";
import type { EventContentArg } from "@fullcalendar/core";
import { cn } from "@repo/ui";
import { TaskStatus, type Task, type TimeFormat } from "@repo/api/todex";

import { ChevronIcon, LockIcon } from "@components/icons";

import { StatusGlyph } from "../planning/task-board.ui";
import { chipSpanMinutes, formatSliceRange } from "./calendar-actual";
import {
  scopeTaskLimit,
  type CalendarBlock,
  type CalendarMode,
  type CollapsedDay,
} from "./calendar-blocks";
import { formatDurationLabel } from "./calendar-datetime";
import { overlapStamp } from "./calendar-overlap";
import type { ScopeRow } from "./calendar-task-events";

export function CalendarChip({
  arg,
  timeFormat,
  hourHeight,
}: CalendarChipProps) {
  const block = arg.event.extendedProps as ChipBlock;
  const { start, end, allDay, title } = arg.event;
  return (
    <div
      className="fc-event-main-frame todex-cal-event-inner"
      title={block.hint ?? undefined}
      style={{ ["--todex-block-color" as string]: block.color }}
      {...overlapStamp(block)}
    >
      <span className="todex-cal-head">
        <ChipIcon block={block} />
        <span className="todex-cal-title">{title}</span>
        {block.kind === "due" ? <em className="todex-cal-due">Due</em> : null}
      </span>
      {!allDay && start && end ? (
        <span className="todex-cal-time">
          {block.task?.key ? (
            <span className="todex-cal-extra">{block.task.key} · </span>
          ) : null}
          {formatSliceRange(start, end, timeFormat)}
          <span className="todex-cal-extra">
            {chipDetails(block, start, end)}
          </span>
        </span>
      ) : null}
      {block.scopeRows && start && end ? (
        <ScopeTasks
          rows={block.scopeRows}
          limit={scopeTaskLimit(
            (segmentMinutes(arg, start, end) / 60) * hourHeight - BLOCK_GAP,
          )}
        />
      ) : null}
    </div>
  );
}

/** The task of a scope row under a click; the grid opens it, since FullCalendar sees the click first. */
export function scopeTaskIdAt(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  return (
    target.closest<HTMLElement>("[data-scope-task-id]")?.dataset.scopeTaskId ??
    null
  );
}

/** One day of the collapsed all-day row. */
export function CollapsedDayChip({
  day,
  selected,
  onOpen,
  onExpand,
}: CollapsedDayChipProps) {
  const { block, hiddenCount } = day;
  return (
    // "fc-more-link" keeps FullCalendar from starting a new event under a click.
    <div
      className={cn(
        "todex-cal-day-chip fc-more-link fc-daygrid-event",
        chipClassNames(block),
        selected && "todex-cal-selected",
      )}
      data-todex-event-id={block.key}
      style={{ ["--todex-block-color" as string]: block.color }}
    >
      <div className="todex-cal-event-inner">
        <span className="todex-cal-head">
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-[inherit] text-left outline-none"
            onClick={(event) => onOpen(block, event.currentTarget, event)}
          >
            <ChipIcon block={block} />
            <span className="todex-cal-title">{block.title}</span>
          </button>
          {block.kind === "due" ? <em className="todex-cal-due">Due</em> : null}
          {hiddenCount > 0 ? (
            <button
              type="button"
              aria-label={`Show ${hiddenCount} more`}
              title={`Show ${hiddenCount} more`}
              className="todex-cal-more"
              onClick={onExpand}
            >
              +{hiddenCount}
            </button>
          ) : null}
        </span>
      </div>
    </div>
  );
}

export function DayHeader({ date, isToday, isPast, mode }: DayHeaderProps) {
  return (
    <span className="flex w-full flex-col items-stretch gap-[3px]">
      <span
        className={cn(
          "todex-day-label inline-flex items-center justify-center text-[#8d8d93]",
          isToday && "text-foreground",
          isPast && "text-[#6c6c73]",
        )}
      >
        <span>{date.toLocaleDateString(undefined, { weekday: "short" })}</span>
        <b
          className={cn(
            "inline-grid h-6 min-w-6 place-items-center rounded-[7px] text-[13px] font-semibold text-[#cfcfd3]",
            isToday && "bg-[#e9e9ea] text-[#0b0b0c]",
            isPast && "text-[#6c6c73]",
          )}
        >
          {date.getDate()}
        </b>
      </span>
      {mode === "both" ? (
        <span className="grid w-full grid-cols-2 text-center text-[11px] font-normal text-[#8d8d93]">
          <span>Planned</span>
          <span>Actual</span>
        </span>
      ) : null}
    </span>
  );
}

/** Plain text while the row has nothing to fold away. */
export function AllDayToggle({
  collapsed,
  isEmpty,
  onToggle,
}: AllDayToggleProps) {
  if (isEmpty)
    return (
      <span className="whitespace-nowrap text-[11px] text-[#8d8d93]">
        All day
      </span>
    );
  return (
    <button
      type="button"
      aria-expanded={!collapsed}
      title={`${collapsed ? "Expand" : "Collapse"} all-day row`}
      onClick={onToggle}
      className="flex items-center gap-[3px] whitespace-nowrap rounded text-[11px] text-[#8d8d93] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
    >
      <ChevronIcon size={10} className={collapsed ? undefined : "rotate-90"} />
      All day
    </button>
  );
}

export function chipClassNames(block: CalendarBlock) {
  return [
    "todex-cal-chip",
    `todex-cal-kind-${block.kind}`,
    block.kind === "preview" ? "opacity-50" : "",
    block.kind === "event" && !block.spaceId ? "todex-cal-no-space" : "",
    block.live ? "todex-cal-live" : "",
    block.rsvpStatus === "no" ? "todex-cal-rsvp-no" : "",
    block.rsvpStatus === "maybe" ? "todex-cal-rsvp-maybe" : "",
  ].filter(Boolean);
}

function ScopeTasks({ rows, limit }: ScopeTasksProps) {
  if (limit === 0 || rows.length === 0) return null;
  return (
    <span className="todex-cal-scope">
      {rows.slice(0, limit).map(({ scopeId, task, upcoming }) => (
        <button
          key={scopeId}
          type="button"
          title="Open task"
          data-scope-task-id={task.id}
          className="todex-cal-scope-task"
        >
          <StatusGlyph status={upcoming ? TaskStatus.TODO : task.status} />
          <span>{task.summary}</span>
        </button>
      ))}
    </span>
  );
}

/** Minutes of the piece being drawn: an event over midnight has one piece per day. */
function segmentMinutes(arg: EventContentArg, start: Date, end: Date) {
  const midnightAfterStart = new Date(start);
  midnightAfterStart.setHours(24, 0, 0, 0);
  const midnightBeforeEnd = new Date(end);
  midnightBeforeEnd.setHours(0, 0, 0, 0);
  if (arg.isStart && arg.isEnd) return chipSpanMinutes(start, end);
  if (arg.isStart) return chipSpanMinutes(start, midnightAfterStart);
  if (arg.isEnd) return chipSpanMinutes(midnightBeforeEnd, end);
  return 24 * 60;
}

function ChipIcon({ block }: { block: CalendarBlock }) {
  switch (block.kind) {
    case "task":
    case "due":
    case "preview":
      return <StatusGlyph status={block.task?.status ?? TaskStatus.TODO} />;
    case "session":
      return block.live ? (
        <i aria-label="Running" className="todex-cal-live-dot" />
      ) : null;
    case "event":
      return block.autoscale?.mode === "locked" ? (
        <LockIcon
          size={11}
          className="shrink-0 opacity-70"
          aria-label="Locked for autoscale"
        />
      ) : null;
    default:
      return null;
  }
}

function chipDetails(block: CalendarBlock, start: Date, end: Date) {
  const duration = formatDurationLabel(chipSpanMinutes(start, end));
  const tracked = block.kind === "session" ? " tracked" : "";
  const running = block.live ? " · running" : "";
  const repeats = block.series ? " · ↻" : "";
  return ` • ${duration}${tracked}${running}${repeats}`;
}

/** What the block insets take off its slot height. */
const BLOCK_GAP = 3;

type ChipBlock = CalendarBlock & {
  hint?: string | null;
  scopeRows?: ScopeRow<Task>[];
};

interface ScopeTasksProps {
  rows: ScopeRow<Task>[];
  limit: number;
}

interface CalendarChipProps {
  arg: EventContentArg;
  timeFormat: TimeFormat;
  hourHeight: number;
}

interface DayHeaderProps {
  date: Date;
  isToday: boolean;
  isPast: boolean;
  mode: CalendarMode;
}

interface AllDayToggleProps {
  isEmpty: boolean;
  collapsed: boolean;
  onToggle: () => void;
}

interface CollapsedDayChipProps {
  day: CollapsedDay;
  selected: boolean;
  onOpen: (
    block: CalendarBlock,
    anchor: HTMLElement,
    click: MouseEvent<HTMLElement>,
  ) => void;
  onExpand: () => void;
}
