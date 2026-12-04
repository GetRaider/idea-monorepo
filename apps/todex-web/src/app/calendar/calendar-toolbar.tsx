"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Checkbox, Popover, PopoverContent, PopoverTrigger, cn } from "@repo/ui";

import {
  ChevronIcon,
  ClockIcon,
  LayersIcon,
  PanelRightIcon,
  SettingsIcon,
  SlidersIcon,
} from "@components/icons";
import { NewButton } from "@components/new-button";

import { CalendarDayBounds } from "./calendar-day-bounds";
import { useElementWidth } from "./calendar-resize";
import { useCalendar } from "./calendar-provider";

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7] as const;
const MODES = [
  { id: "planned", label: "Planned" },
  { id: "actual", label: "Actual" },
  { id: "both", label: "Both" },
] as const;

export function CalendarToolbar({
  rangeFrom,
  rangeTo,
  onPrevious,
  onToday,
  onNext,
  onNew,
}: {
  rangeFrom: string;
  rangeTo: string;
  onPrevious: () => void;
  onToday: () => void;
  onNext: () => void;
  onNew: () => void;
}) {
  const {
    state: { visibility, scheduleOpen, timeOpen, mode, dayCount },
    actions: {
      focusDay,
      setVisibility,
      setScheduleOpen,
      setTimeOpen,
      setMode,
      setDayCount,
    },
  } = useCalendar();
  const [dateOpen, setDateOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const anchor = new Date(rangeFrom);
  const [pickerMonth, setPickerMonth] = useState(() => monthStart(anchor));

  const toolbar = useElementWidth<HTMLDivElement>();

  return (
    <div
      ref={toolbar.ref}
      className="todex-cal-toolbar flex min-w-0 items-center gap-2 overflow-hidden border-b border-border px-3 py-2"
      data-compact={toolbar.width > 0 && toolbar.width < 960 ? "" : undefined}
      data-tight={toolbar.width > 0 && toolbar.width < 720 ? "" : undefined}
    >
      <TodayMark onClick={onToday} />
      <Popover
        open={dateOpen}
        onOpenChange={(open) => {
          setDateOpen(open);
          if (open) setPickerMonth(monthStart(new Date(rangeFrom)));
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:bg-accent"
          >
            {rangeTitle(rangeFrom, rangeTo)}
            <ChevronIcon
              size={14}
              className={cn(
                "text-muted-foreground transition-transform",
                dateOpen && "rotate-90",
              )}
            />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-2">
          <MiniMonth
            month={pickerMonth}
            selected={anchor}
            onMonth={setPickerMonth}
            onSelect={(day) => {
              focusDay(day);
              setDateOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <div className="flex shrink-0 items-center gap-1">
        <ToolbarButton label="Previous" onClick={onPrevious}>
          <ChevronIcon size={14} className="rotate-180" />
        </ToolbarButton>
        <ToolbarButton label="Today" onClick={onToday}>
          Today
        </ToolbarButton>
        <ToolbarButton label="Next" onClick={onNext}>
          <ChevronIcon size={14} />
        </ToolbarButton>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <Popover open={viewOpen} onOpenChange={setViewOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="View"
              title="View"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-sm"
            >
              <LayersIcon size={14} />
              <span className="todex-cal-label">
                {MODES.find((option) => option.id === mode)?.label} ·{" "}
              </span>
              {dayCount}d
              <ChevronIcon size={14} className="text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-48 p-2">
            <p className="px-1 pb-1 text-xs text-muted-foreground">Show</p>
            <div className="mb-2 grid grid-cols-3 overflow-hidden rounded-lg border border-border">
              {MODES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mode === option.id}
                  className={cn(
                    "h-7 text-xs",
                    mode === option.id
                      ? "bg-accent text-foreground"
                      : "bg-surface text-muted-foreground",
                  )}
                  onClick={() => setMode(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="px-1 pb-1 text-xs text-muted-foreground">Days</p>
            <div className="grid grid-cols-7 gap-0.5">
              {DAY_OPTIONS.map((count) => {
                const disabled = mode === "both" && count > 2;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={disabled}
                    aria-pressed={count === dayCount}
                    aria-label={`${count} ${count === 1 ? "day" : "days"}`}
                    className={cn(
                      "h-7 rounded-md text-xs tabular-nums",
                      count === dayCount ? "bg-accent" : "hover:bg-accent",
                      disabled && "cursor-not-allowed text-muted-foreground/50",
                    )}
                    onClick={() => setDayCount(count)}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
        <Popover open={filtersOpen} onOpenChange={setFiltersOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={mode === "actual"}
              aria-label="Filters"
              title="Filters"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              aria-expanded={filtersOpen}
            >
              <SlidersIcon size={14} />
              <span className="todex-cal-label">Filters</span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-44 p-2">
            <ul className="flex flex-col gap-1">
              <FilterRow
                id="filter-events"
                label="Events"
                checked={visibility.events}
                onCheckedChange={(checked) => setVisibility({ events: checked })}
              />
              <FilterRow
                id="filter-tasks"
                label="Tasks"
                checked={visibility.tasks}
                onCheckedChange={(checked) => setVisibility({ tasks: checked })}
              />
            </ul>
          </PopoverContent>
        </Popover>
        <div
          role="group"
          aria-label="Side panel"
          className="inline-flex h-8 overflow-hidden rounded-lg border border-border"
        >
          <PanelToggle
            label="Schedule"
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
        </div>
        <CalendarDayBounds />
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="Calendar settings"
              title="Calendar settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface"
            >
              <SettingsIcon size={14} />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-48 p-1">
            <Link
              href="/planning/calendar/distribution"
              className="flex h-8 items-center gap-2 rounded-md px-2 text-sm hover:bg-accent"
            >
              <SlidersIcon size={14} />
              Time distribution
            </Link>
          </PopoverContent>
        </Popover>
        <NewButton onClick={onNew} />
      </div>
    </div>
  );
}

/** One half of the Schedule | Time switch; the label hides below 1280px. */
function PanelToggle({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 text-sm",
        pressed ? "bg-accent text-foreground" : "bg-surface text-muted-foreground",
      )}
      onClick={onClick}
    >
      {children}
      <span className="todex-cal-label">{label}</span>
    </button>
  );
}

function TodayMark({ onClick }: { onClick: () => void }) {
  const today = new Date();
  const month = today
    .toLocaleDateString(undefined, { month: "short" })
    .toUpperCase();
  return (
    <button
      type="button"
      className="inline-flex h-8 w-8 flex-col items-center justify-center rounded-lg border border-border bg-surface leading-none"
      aria-label="Today"
      onClick={onClick}
    >
      <span className="text-[8px] font-semibold tracking-wide text-muted-foreground">
        {month}
      </span>
      <span className="text-sm font-semibold tabular-nums">{today.getDate()}</span>
    </button>
  );
}

function ToolbarButton({
  label,
  children,
  onClick,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
}) {
  const iconOnly = label !== "Today";
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "inline-flex h-8 items-center justify-center rounded-lg border border-border bg-surface text-sm",
        iconOnly ? "w-8" : "px-2.5",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function FilterRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <li className="flex items-center gap-2 rounded-md px-1 py-1">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
    </li>
  );
}

function MiniMonth({
  month,
  selected,
  onMonth,
  onSelect,
}: {
  month: Date;
  selected: Date;
  onMonth: (month: Date) => void;
  onSelect: (day: Date) => void;
}) {
  const rows = monthGrid(month);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between px-1">
        <button
          type="button"
          className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-accent"
          aria-label="Previous month"
          onClick={() =>
            onMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
          }
        >
          <ChevronIcon size={14} className="rotate-180" />
        </button>
        <span className="text-xs font-medium">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </span>
        <button
          type="button"
          className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-accent"
          aria-label="Next month"
          onClick={() =>
            onMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
          }
        >
          <ChevronIcon size={14} />
        </button>
      </div>
      <div className="grid grid-cols-7">
        {WEEK_LETTERS.map((letter, index) => (
          <div
            key={`${letter}-${index}`}
            className="flex h-6 items-center justify-center text-[10px] text-muted-foreground"
          >
            {letter}
          </div>
        ))}
        {rows.flatMap((week) =>
          week.map(({ date, inMonth }) => {
            const active = sameDay(date, selected);
            return (
              <button
                key={date.toISOString()}
                type="button"
                className={cn(
                  "flex h-7 items-center justify-center rounded-md text-[11px] tabular-nums",
                  inMonth ? "text-foreground" : "text-muted-foreground/40",
                  active && "bg-foreground text-background",
                  !active && inMonth && "hover:bg-accent",
                )}
                onClick={() => onSelect(startOfDay(date))}
              >
                {date.getDate()}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}

function rangeTitle(from: string, to: string) {
  const start = new Date(from);
  const end = new Date(to);
  end.setDate(end.getDate() - 1);
  const startLabel = start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const endLabel = end.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `${startLabel} – ${endLabel}, ${end.getFullYear()}`;
}

function monthStart(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function sameDay(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function mondayBefore(date: Date) {
  const next = new Date(date);
  const day = next.getDay();
  const offset = day === 0 ? -6 : 1 - day;
  next.setDate(next.getDate() + offset);
  next.setHours(0, 0, 0, 0);
  return next;
}

function monthGrid(visibleMonth: Date) {
  const month = visibleMonth.getMonth();
  const cursor = mondayBefore(new Date(visibleMonth.getFullYear(), month, 1));
  const rows: { date: Date; inMonth: boolean }[][] = [];
  for (let rowIndex = 0; rowIndex < 6; rowIndex += 1) {
    const week: { date: Date; inMonth: boolean }[] = [];
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      week.push({
        date: new Date(cursor),
        inMonth: cursor.getMonth() === month,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    rows.push(week);
  }
  return rows;
}
