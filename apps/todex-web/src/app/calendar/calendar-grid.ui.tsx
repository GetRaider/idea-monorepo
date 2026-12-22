import type { EventContentArg } from "@fullcalendar/core";
import { cn } from "@repo/ui";
import { TaskStatus, type TimeFormat } from "@repo/api/todex";

import { ChevronIcon, LockIcon } from "@components/icons";

import { StatusGlyph } from "../planning/task-board.ui";
import { chipSpanMinutes, formatSliceRange } from "./calendar-actual";
import type { CalendarBlock, CalendarMode } from "./calendar-blocks";
import { formatDurationLabel } from "./calendar-datetime";
import { overlapStamp } from "./calendar-overlap";

export function CalendarChip({ arg, timeFormat }: CalendarChipProps) {
  const block = arg.event.extendedProps as ChipBlock;
  const { start, end, allDay, title } = arg.event;
  if (block.kind === "summary") {
    return (
      <button
        type="button"
        title="Show all-day items"
        className="todex-cal-sum"
      >
        {title}
      </button>
    );
  }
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
    </div>
  );
}

export function DayHeader({ date, isToday, isPast, mode }: DayHeaderProps) {
  return (
    <span className="flex w-full flex-col items-stretch gap-[7px]">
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

export function AllDayToggle({ collapsed, onToggle }: AllDayToggleProps) {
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

type ChipBlock = CalendarBlock & { hint?: string | null };

interface CalendarChipProps {
  arg: EventContentArg;
  timeFormat: TimeFormat;
}

interface DayHeaderProps {
  date: Date;
  isToday: boolean;
  isPast: boolean;
  mode: CalendarMode;
}

interface AllDayToggleProps {
  collapsed: boolean;
  onToggle: () => void;
}
