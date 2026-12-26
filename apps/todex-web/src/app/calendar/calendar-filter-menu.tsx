"use client";

import type { ReactNode } from "react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import {
  MenuCheckBox,
  menuItemClassName,
  menuLabelClassName,
  menuSeparatorClassName,
  PopoverContent,
} from "@components/ui";
import {
  BanIcon,
  CalendarIcon,
  FilterIcon,
  LinkIcon,
  TaskIcon,
} from "@components/icons";

import { SpaceTile } from "../planning/space-tile";
import { useCalendar } from "./calendar-provider";
import {
  toolbarBadgeClassName,
  toolbarButtonActiveClassName,
  toolbarButtonClassName,
  toolbarLabelClassName,
} from "./calendar-toolbar-button";
import {
  countActiveFilters,
  hiddenSpaces,
  inboxFirst,
  withSpaceShown,
} from "./calendar-view-state";

export function CalendarFilterMenu() {
  const {
    state: { filters, boards },
    actions: { setFilters },
  } = useCalendar();
  const activeCount = countActiveFilters(filters, boards);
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
            activeCount > 0 && toolbarButtonActiveClassName,
          )}
        >
          <FilterIcon size={14} />
          <span className={toolbarLabelClassName}>Filter</span>
          {activeCount > 0 ? (
            <span className={toolbarBadgeClassName}>{activeCount}</span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        title="Show"
        className="max-h-[var(--radix-popover-content-available-height)] w-[262px]"
      >
        <div role="group" aria-label="Show">
          {SWITCHES.map(({ name, label, icon: Icon }) => (
            <FilterRow
              key={name}
              label={label}
              icon={<Icon size={15} />}
              checked={filters[name]}
              onCheckedChange={(checked) =>
                setFilters({ ...filters, [name]: checked })
              }
            />
          ))}
        </div>
        <div className={menuSeparatorClassName} />
        <div role="group" aria-label="Spaces">
          <p className={menuLabelClassName}>Spaces</p>
          {inboxFirst(boards).map((space) => (
            <FilterRow
              key={space.id}
              label={space.name}
              icon={<SpaceTile space={space} size={18} />}
              checked={!filters.hiddenSpaceIds.includes(space.id)}
              onCheckedChange={(shown) =>
                setFilters(withSpaceShown(filters, space.id, shown))
              }
            />
          ))}
        </div>
        {hiddenSpaces(filters, boards).length > 0 ? (
          <button
            type="button"
            className={menuItemClassName}
            onClick={() => setFilters({ ...filters, hiddenSpaceIds: [] })}
          >
            Show all Spaces
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function FilterRow({ label, icon, checked, onCheckedChange }: FilterRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className={menuItemClassName}
      onClick={() => onCheckedChange(!checked)}
    >
      <MenuCheckBox checked={checked} />
      <span
        aria-hidden
        className="grid shrink-0 place-items-center text-[#8d8d93]"
      >
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

const SWITCHES = [
  { name: "events", label: "Events", icon: CalendarIcon },
  { name: "tasks", label: "Tasks", icon: TaskIcon },
  { name: "taskScope", label: "Task scope in events", icon: LinkIcon },
  { name: "busy", label: "Busy from Google Calendar", icon: BanIcon },
] as const;

interface FilterRowProps {
  label: string;
  icon: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}
