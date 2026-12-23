"use client";

import { useState, type ReactNode } from "react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import { PopoverContent } from "@components/ui";
import {
  CalendarIcon,
  CloseIcon,
  LayersIcon,
  FilterIcon,
  SortIcon,
} from "@components/icons";
import { SegmentedControl } from "@/components/segmented-control";

import {
  toolbarBadgeClassName,
  toolbarButtonActiveClassName,
  toolbarButtonClassName,
} from "../calendar/calendar-toolbar-button";
import { ProgressStageSettings } from "./board-axes";
import { useBoardPreferences } from "./board-preferences-provider";
import {
  MenuCheckOption,
  MenuDateField,
  MenuOption,
  MenuSeparator,
  MenuTitle,
} from "./menu-option";
import type { TaskGroupBy } from "./task-board-preferences";
import { PRIORITY_DOT } from "./task-board.ui";
import {
  DEFAULT_TASK_FILTERS,
  countTaskFilters,
  hasActiveTaskFilters,
  togglePriorityFilter,
  type TaskScheduleFilter,
} from "./task-filters";
import {
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  dateInputToLocalDayStartIso,
  formatTaskDay,
  type ListSortDirection,
  type ListSortField,
} from "./task-helpers";

/** Sections on the left, view controls on the right, active filters below. */
export function TaskToolbar({
  sections,
  showSchedule = true,
  ...filterMenu
}: TaskToolbarProps) {
  const { viewMode, filters } = useBoardPreferences();
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
        {sections}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {showSchedule ? <ScheduleFilterMenu /> : null}
          <TaskFilterMenu {...filterMenu} />
          <TaskSortMenu />
          {viewMode === "list" ? <TaskGroupMenu /> : null}
        </div>
      </div>
      {hasActiveTaskFilters(filters) ? <TaskFilterPills /> : null}
    </div>
  );
}

function ScheduleFilterMenu() {
  const { filters, setFilters } = useBoardPreferences();
  const [open, setOpen] = useState(false);
  const { schedule } = filters;

  return (
    <ToolbarMenu
      title="Schedule"
      label={
        schedule.kind === "any" ? "Schedule" : scheduleFilterLabel(schedule)
      }
      icon={<CalendarIcon size={13} />}
      active={schedule.kind !== "any"}
      open={open}
      onOpenChange={setOpen}
    >
      {SCHEDULE_OPTIONS.map((option) => (
        <MenuOption
          key={option.kind}
          label={option.label}
          selected={schedule.kind === option.kind}
          onSelect={() => {
            setFilters({ ...filters, schedule: { kind: option.kind } });
            setOpen(false);
          }}
        />
      ))}
      <MenuSeparator />
      <MenuDateField
        label="Date"
        value={schedule.kind === "date" ? schedule.date : ""}
        onChange={(date) =>
          setFilters({
            ...filters,
            schedule: date ? { kind: "date", date } : { kind: "any" },
          })
        }
      />
    </ToolbarMenu>
  );
}

function TaskFilterMenu({
  spaceId,
  counters = [],
  onToggleCounter,
}: TaskFilterMenuProps) {
  const { filters, setFilters, showEpics, setShowEpics } =
    useBoardPreferences();
  const activeCount =
    countTaskFilters(filters) +
    (spaceId && !showEpics ? 1 : 0) +
    counters.filter((counter) => !counter.visible).length;

  return (
    <ToolbarMenu
      title="Filter tasks"
      label="Filter"
      icon={<FilterIcon size={13} />}
      active={activeCount > 0}
      badge={activeCount}
    >
      <div role="group" aria-label="Priority">
        <MenuTitle>Priority</MenuTitle>
        {PRIORITY_ORDER.map((priority) => (
          <MenuCheckOption
            key={priority}
            checked={filters.priorities.includes(priority)}
            onToggle={() => setFilters(togglePriorityFilter(filters, priority))}
          >
            <span
              aria-hidden
              className={cn("size-2 rounded-full", PRIORITY_DOT[priority])}
            />
            {PRIORITY_LABEL[priority]}
          </MenuCheckOption>
        ))}
      </div>
      <MenuSeparator />
      <MenuCheckOption
        checked={filters.hasDueDate}
        onToggle={() =>
          setFilters({ ...filters, hasDueDate: !filters.hasDueDate })
        }
      >
        Has due date
      </MenuCheckOption>
      {spaceId ? (
        <>
          <MenuCheckOption
            checked={showEpics}
            onToggle={() => setShowEpics(!showEpics)}
          >
            Show epics
          </MenuCheckOption>
          <MenuSeparator />
          <ProgressStageSettings spaceId={spaceId} />
        </>
      ) : null}
      {counters.length > 0 ? (
        <>
          <MenuSeparator />
          <div role="group" aria-label="Counters">
            <MenuTitle>Counters</MenuTitle>
            {counters.map((counter) => (
              <MenuCheckOption
                key={counter.id}
                checked={counter.visible}
                onToggle={() => onToggleCounter?.(counter.id)}
              >
                <span className="min-w-0 truncate">{counter.name}</span>
              </MenuCheckOption>
            ))}
          </div>
        </>
      ) : null}
    </ToolbarMenu>
  );
}

function TaskSortMenu() {
  const { listSort, setListSort } = useBoardPreferences();
  const { enabled, field, direction } = listSort;

  return (
    <ToolbarMenu
      title="Sort by"
      label={
        enabled
          ? `${SORT_LABEL[field]} ${direction === "asc" ? "↑" : "↓"}`
          : "Sort"
      }
      icon={<SortIcon size={13} />}
      active={enabled}
    >
      <MenuOption
        label="Manual"
        selected={!enabled}
        onSelect={() => setListSort({ ...listSort, enabled: false })}
      />
      {SORT_FIELDS.map((option) => (
        <MenuOption
          key={option}
          label={SORT_LABEL[option]}
          selected={enabled && field === option}
          onSelect={() =>
            setListSort({ ...listSort, enabled: true, field: option })
          }
        />
      ))}
      <MenuSeparator />
      <SegmentedControl
        label="Order"
        className="m-1 flex"
        disabled={!enabled}
        value={direction}
        onChange={(next) => setListSort({ ...listSort, direction: next })}
        options={SORT_DIRECTION_OPTIONS}
      />
    </ToolbarMenu>
  );
}

function TaskGroupMenu() {
  const { groupBy, setGroupBy } = useBoardPreferences();
  const [open, setOpen] = useState(false);

  return (
    <ToolbarMenu
      title="Group list by"
      label={`Group: ${groupBy === "status" ? "Status" : "Open / Closed"}`}
      icon={<LayersIcon size={13} />}
      active={groupBy !== "status"}
      open={open}
      onOpenChange={setOpen}
    >
      {GROUP_OPTIONS.map((option) => (
        <MenuOption
          key={option.value}
          label={option.label}
          selected={groupBy === option.value}
          onSelect={() => {
            setGroupBy(option.value);
            setOpen(false);
          }}
        />
      ))}
    </ToolbarMenu>
  );
}

function TaskFilterPills() {
  const { filters, setFilters } = useBoardPreferences();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {filters.schedule.kind !== "any" ? (
        <FilterPill
          label={`Schedule: ${scheduleFilterLabel(filters.schedule)}`}
          onRemove={() => setFilters({ ...filters, schedule: { kind: "any" } })}
        />
      ) : null}
      {filters.priorities.map((priority) => (
        <FilterPill
          key={priority}
          label={`Priority: ${PRIORITY_LABEL[priority]}`}
          onRemove={() => setFilters(togglePriorityFilter(filters, priority))}
        />
      ))}
      {filters.hasDueDate ? (
        <FilterPill
          label="Has due date"
          onRemove={() => setFilters({ ...filters, hasDueDate: false })}
        />
      ) : null}
      <button
        type="button"
        className="ml-1 rounded text-[12.5px] text-muted-foreground outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/30"
        onClick={() => setFilters(DEFAULT_TASK_FILTERS)}
      >
        Clear
      </button>
    </div>
  );
}

function FilterPill({ label, onRemove }: FilterPillProps) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-[7px] border border-[#2e2e33] bg-[#1f1f23] pl-[9px] pr-1 text-xs text-foreground">
      {label}
      <button
        type="button"
        aria-label={`Remove filter ${label}`}
        className="grid size-[18px] place-items-center rounded-[5px] text-[#6f6f76] outline-none hover:bg-white/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
        onClick={onRemove}
      >
        <CloseIcon size={12} />
      </button>
    </span>
  );
}

function ToolbarMenu({
  title,
  label,
  icon,
  active,
  badge = 0,
  open,
  onOpenChange,
  children,
}: ToolbarMenuProps) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            toolbarButtonClassName,
            "h-[30px]",
            active && toolbarButtonActiveClassName,
          )}
        >
          {icon}
          {label}
          {badge > 0 ? (
            <span className={toolbarBadgeClassName}>{badge}</span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        title={title}
        className="max-h-[var(--radix-popover-content-available-height)] w-60"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

function scheduleFilterLabel(schedule: TaskScheduleFilter): string {
  switch (schedule.kind) {
    case "any":
      return "Any time";
    case "today":
      return "Today";
    case "tomorrow":
      return "Tomorrow";
    case "regular":
      return "Regular";
    case "none":
      return "Not scheduled";
    case "date":
      return (
        formatTaskDay(dateInputToLocalDayStartIso(schedule.date)) ??
        "Pick a date"
      );
  }
}

const SCHEDULE_OPTIONS = [
  { kind: "any", label: "Any time" },
  { kind: "today", label: "Today" },
  { kind: "tomorrow", label: "Tomorrow" },
  { kind: "regular", label: "Regular · repeating" },
  { kind: "none", label: "Not scheduled" },
] as const;

const SORT_FIELDS: ListSortField[] = [
  "priority",
  "due",
  "schedule",
  "estimate",
  "title",
];

const SORT_LABEL: Record<ListSortField, string> = {
  priority: "Priority",
  due: "Due date",
  schedule: "Schedule",
  estimate: "Estimate",
  title: "Title",
};

const SORT_DIRECTION_OPTIONS: { value: ListSortDirection; label: string }[] = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
];

const GROUP_OPTIONS: { value: TaskGroupBy; label: string }[] = [
  { value: "status", label: "Status" },
  { value: "openClosed", label: "Open · Done & Cancelled" },
];

interface TaskFilterMenuProps {
  /** Adds what belongs to one Space: its epics and progress stages. */
  spaceId?: string;
  /** Counters of the day, which can be hidden one by one. */
  counters?: { id: string; name: string; visible: boolean }[];
  onToggleCounter?: (counterId: string) => void;
}

interface TaskToolbarProps extends TaskFilterMenuProps {
  sections?: ReactNode;
  /** Off where the view itself is one day. */
  showSchedule?: boolean;
}

interface FilterPillProps {
  label: string;
  onRemove: () => void;
}

interface ToolbarMenuProps {
  title: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  badge?: number;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}
