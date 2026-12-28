"use client";

import { useState, type ReactNode } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import { PopoverContent } from "@components/ui";
import { ChevronIcon, ClockIcon, PanelRightIcon } from "@components/icons";
import { NewButton } from "@components/new-button";
import {
  SegmentedControl,
  activeSegmentClassName,
  segmentClassName,
  segmentedGroupClassName,
} from "@components/segmented-control";
import { PageHeader } from "@components/shell";

import { UndoRescaleButton } from "./calendar-day-bounds";
import { CalendarFilterMenu } from "./calendar-filter-menu";
import { MonthGrid, MonthStepper } from "./calendar-mini-month";
import { monthStart, monthTitle, rangeTitle } from "./calendar-month";
import { CalendarOptionsMenu } from "./calendar-options-menu";
import { useCalendar } from "./calendar-provider";
import { useElementWidth } from "./calendar-resize";
import {
  toolbarButtonClassName,
  toolbarIconButtonClassName,
  toolbarLabelClassName,
} from "./calendar-toolbar-button";
import {
  DEFAULT_HOUR_HEIGHT,
  HOUR_HEIGHTS,
  MAX_BOTH_DAY_COUNT,
  WEEK_DAY_COUNT,
} from "./calendar-view-state";
import { useUnscheduledTasks } from "./use-unscheduled-tasks";

export function CalendarToolbar({
  rangeFrom,
  rangeTo,
  onPrevious,
  onToday,
  onNext,
  onNew,
  onZoom,
}: CalendarToolbarProps) {
  const {
    state: { scheduleOpen, timeOpen, mode },
    actions: { setScheduleOpen, setTimeOpen, setMode },
  } = useCalendar();
  const toolbar = useElementWidth<HTMLDivElement>();
  const unscheduledCount = useUnscheduledTasks().length;

  return (
    <PageHeader
      title="Calendar"
      className="mb-5 px-4 pt-5 xl:px-8"
      titleAside={<RangePicker rangeFrom={rangeFrom} rangeTo={rangeTo} />}
      actions={
        <>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous"
              className={cn(toolbarButtonClassName, toolbarIconButtonClassName)}
              onClick={onPrevious}
            >
              <ChevronIcon size={14} className="rotate-180" />
            </button>
            <button
              type="button"
              className={toolbarButtonClassName}
              onClick={onToday}
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next"
              className={cn(toolbarButtonClassName, toolbarIconButtonClassName)}
              onClick={onNext}
            >
              <ChevronIcon size={14} />
            </button>
          </div>
          <NewButton onClick={onNew} />
        </>
      }
    >
      <div
        ref={toolbar.ref}
        className="group/toolbar flex min-w-0 flex-wrap items-center gap-2"
        data-compact={
          toolbar.width > 0 && toolbar.width < COMPACT_WIDTH ? "" : undefined
        }
      >
        <DayCountControl />
        <SegmentedControl
          label="Show"
          value={mode}
          onChange={setMode}
          options={MODE_OPTIONS}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ZoomControl onZoom={onZoom} />
          <UndoRescaleButton />
          <CalendarFilterMenu />
          <PanelToggle
            label="To schedule"
            count={unscheduledCount}
            pressed={scheduleOpen}
            onClick={() => setScheduleOpen(!scheduleOpen)}
          >
            <PanelRightIcon size={14} />
          </PanelToggle>
          <PanelToggle
            label="Time"
            pressed={timeOpen}
            onClick={() => setTimeOpen(!timeOpen)}
          >
            <ClockIcon size={14} />
          </PanelToggle>
          <CalendarOptionsMenu />
        </div>
      </div>
    </PageHeader>
  );
}

function RangePicker({ rangeFrom, rangeTo }: RangePickerProps) {
  const {
    actions: { focusDay },
  } = useCalendar();
  const [open, setOpen] = useState(false);
  const anchor = new Date(rangeFrom);
  const [month, setMonth] = useState(() => monthStart(anchor));
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setMonth(monthStart(anchor));
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Pick a date"
          className="inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm text-[#8d8d93] outline-none hover:bg-white/[0.03] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
        >
          {rangeTitle(rangeFrom, rangeTo)}
          <ChevronIcon size={12} className="rotate-90" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64" bodyClassName="p-2">
        <div className="mb-1 flex items-center pl-1.5">
          <span className="text-[13px] font-semibold">{monthTitle(month)}</span>
          <MonthStepper month={month} onMonth={setMonth} />
        </div>
        <MonthGrid
          month={month}
          rangeFrom={rangeFrom}
          rangeTo={rangeTo}
          onSelect={(day) => {
            focusDay(day);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/** Day / [n] days / Week. The field takes any count and the provider clamps it. */
function DayCountControl() {
  const {
    state: { mode, dayCount, customDayCount },
    actions: { setDayCount },
  } = useCalendar();
  const both = mode === "both";
  const fieldCount = both
    ? Math.min(customDayCount, MAX_BOTH_DAY_COUNT)
    : customDayCount;
  const custom = dayCount !== 1 && dayCount !== WEEK_DAY_COUNT;

  function commit(text: string) {
    const count = Number.parseInt(text, 10);
    if (!Number.isNaN(count)) setDayCount(count);
  }

  return (
    <div role="group" aria-label="Days" className={segmentedGroupClassName}>
      <button
        type="button"
        aria-pressed={dayCount === 1}
        className={cn(
          segmentClassName,
          dayCount === 1 && activeSegmentClassName,
        )}
        onClick={() => setDayCount(1)}
      >
        Day
      </button>
      <div
        className={cn(
          segmentClassName,
          "gap-0 pr-0",
          custom && activeSegmentClassName,
        )}
      >
        <input
          key={fieldCount}
          defaultValue={fieldCount}
          inputMode="numeric"
          maxLength={2}
          aria-label="Number of days"
          title={
            both
              ? "Planned and Actual together show up to 2 days"
              : "Type how many days to show, up to 14"
          }
          className="h-5 w-[22px] rounded-[5px] border border-[#2c2c31] bg-[#0b0b0d] p-0 text-center tabular-nums outline-none focus:border-[#76767d]"
          onFocus={(event) => event.currentTarget.select()}
          onKeyDown={(event) => {
            const input = event.currentTarget;
            if (event.key === "Enter") {
              commit(input.value);
              input.value = String(fieldCount);
              input.blur();
            }
            if (event.key === "Escape") {
              input.value = String(fieldCount);
              input.blur();
            }
          }}
          onBlur={(event) => {
            const input = event.currentTarget;
            if (input.value === String(fieldCount)) return;
            commit(input.value);
            input.value = String(fieldCount);
          }}
        />
        <button
          type="button"
          aria-pressed={custom}
          aria-label={`${fieldCount} days`}
          className="h-full rounded-r-[7px] pl-[5px] pr-[11px] outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          onClick={() => setDayCount(fieldCount)}
        >
          days
        </button>
      </div>
      <button
        type="button"
        disabled={both}
        aria-pressed={dayCount === WEEK_DAY_COUNT}
        className={cn(
          segmentClassName,
          dayCount === WEEK_DAY_COUNT && activeSegmentClassName,
        )}
        onClick={() => setDayCount(WEEK_DAY_COUNT)}
      >
        Week
      </button>
    </div>
  );
}

function ZoomControl({ onZoom }: ZoomControlProps) {
  const {
    state: { hourHeight },
  } = useCalendar();
  return (
    <div
      role="group"
      aria-label="Zoom"
      className="inline-flex h-8 shrink-0 items-center rounded-[9px] border border-[#232327] bg-[#121214] px-[3px]"
    >
      <button
        type="button"
        aria-label="Zoom out"
        title="Zoom out"
        disabled={hourHeight === HOUR_HEIGHTS[0]}
        className={zoomButtonClassName}
        onClick={() => onZoom(-1)}
      >
        <ZoomOut size={15} strokeWidth={1.5} aria-hidden />
      </button>
      <span
        aria-live="polite"
        className="min-w-[38px] text-center text-xs tabular-nums text-[#8d8d93]"
      >
        {Math.round((hourHeight / DEFAULT_HOUR_HEIGHT) * 100)}%
      </span>
      <button
        type="button"
        aria-label="Zoom in"
        title="Zoom in"
        disabled={hourHeight === HOUR_HEIGHTS.at(-1)}
        className={zoomButtonClassName}
        onClick={() => onZoom(1)}
      >
        <ZoomIn size={15} strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
}

function PanelToggle({
  label,
  count = 0,
  pressed,
  onClick,
  children,
}: PanelToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={count > 0 ? `${label}, ${count}` : label}
      title={label}
      className={toolbarButtonClassName}
      onClick={onClick}
    >
      {children}
      <span className={toolbarLabelClassName}>{label}</span>
      {count > 0 ? (
        <span className="text-[11.5px] tabular-nums text-[#8d8d93]">
          {count}
        </span>
      ) : null}
    </button>
  );
}

const MODE_OPTIONS = [
  { value: "planned" as const, label: "Planned" },
  { value: "actual" as const, label: "Actual" },
  { value: "both" as const, label: "Both" },
];

/** Labels stop fitting on one row below this toolbar width, whatever the window size. */
const COMPACT_WIDTH = 900;

const zoomButtonClassName =
  "grid h-[26px] w-[26px] place-items-center rounded-[7px] text-[#a5a5ab] outline-none hover:bg-[#1f1f23] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30 disabled:pointer-events-none disabled:opacity-35";

interface CalendarToolbarProps {
  rangeFrom: string;
  rangeTo: string;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  onNew: () => void;
  onZoom: (direction: 1 | -1) => void;
}

interface RangePickerProps {
  rangeFrom: string;
  rangeTo: string;
}

interface ZoomControlProps {
  onZoom: (direction: 1 | -1) => void;
}

interface PanelToggleProps {
  label: string;
  count?: number;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}
