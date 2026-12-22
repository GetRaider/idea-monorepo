"use client";

import type { ReactNode } from "react";
import {
  Checkbox,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from "@repo/ui";

import {
  CalendarIcon,
  LinkIcon,
  SlidersIcon,
  TasksIcon,
} from "@components/icons";
import { SpaceSwatch } from "@components/space-swatch";

import { useCalendar } from "./calendar-provider";
import {
  toolbarButtonClassName,
  toolbarLabelClassName,
} from "./calendar-toolbar-button";
import {
  countActiveFilters,
  hiddenSpaces,
  withSpaceShown,
} from "./calendar-view-state";

export function CalendarFilterMenu() {
  const {
    state: { filters, boards },
    actions: { setFilters },
  } = useCalendar();
  const activeCount = countActiveFilters(filters, boards);
  const spaces = [
    ...boards.filter((space) => space.isInbox),
    ...boards.filter((space) => !space.isInbox),
  ];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={
            activeCount > 0 ? `Filter, ${activeCount} active` : "Filter"
          }
          title="Filter"
          className={cn(
            toolbarButtonClassName,
            activeCount > 0 &&
              "border-[#3a3a41] bg-[linear-gradient(180deg,#2a2a30,#202024)] text-white",
          )}
        >
          <SlidersIcon size={14} />
          <span className={toolbarLabelClassName}>Filter</span>
          {activeCount > 0 ? (
            <span className="inline-grid h-4 min-w-4 place-items-center rounded-full bg-[#dadadd] px-1 text-[10.5px] font-semibold tabular-nums text-[#080808]">
              {activeCount}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[var(--radix-popover-content-available-height)] w-[270px] overflow-y-auto p-1"
      >
        <FilterGroup label="Show">
          <FilterRow
            label="Events"
            icon={<CalendarIcon size={14} />}
            checked={filters.events}
            onCheckedChange={(events) => setFilters({ ...filters, events })}
          />
          <FilterRow
            label="Tasks"
            icon={<TasksIcon size={14} />}
            checked={filters.tasks}
            onCheckedChange={(tasks) => setFilters({ ...filters, tasks })}
          />
          <FilterRow
            label="Task scope in events"
            icon={<LinkIcon size={14} />}
            checked={filters.taskScope}
            onCheckedChange={(taskScope) =>
              setFilters({ ...filters, taskScope })
            }
          />
        </FilterGroup>
        <div className="-mx-1 my-1 h-px bg-border" />
        <FilterGroup label="Spaces">
          {spaces.map((space) => (
            <FilterRow
              key={space.id}
              label={space.name}
              icon={<SpaceSwatch color={space.color} />}
              checked={!filters.hiddenSpaceIds.includes(space.id)}
              onCheckedChange={(shown) =>
                setFilters(withSpaceShown(filters, space.id, shown))
              }
            />
          ))}
        </FilterGroup>
        {hiddenSpaces(filters, boards).length > 0 ? (
          <button
            type="button"
            className="flex h-8 w-full items-center rounded-md px-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
            onClick={() => setFilters({ ...filters, hiddenSpaceIds: [] })}
          >
            Show all Spaces
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function FilterGroup({ label, children }: FilterGroupProps) {
  return (
    <div role="group" aria-label={label}>
      <p className="px-2 pb-1 pt-1.5 text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function FilterRow({ label, icon, checked, onCheckedChange }: FilterRowProps) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-accent">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <span
        aria-hidden
        className="grid size-4 shrink-0 place-items-center text-muted-foreground"
      >
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </label>
  );
}

interface FilterGroupProps {
  label: string;
  children: ReactNode;
}

interface FilterRowProps {
  label: string;
  icon: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}
