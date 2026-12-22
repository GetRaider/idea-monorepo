"use client";

import { Checkbox, Popover, PopoverContent, PopoverTrigger } from "@repo/ui";

import { SlidersIcon } from "@components/icons";

import { useCalendar } from "./calendar-provider";
import {
  toolbarButtonClassName,
  toolbarLabelClassName,
} from "./calendar-toolbar-button";

export function CalendarFilterMenu() {
  const {
    state: { visibility, mode },
    actions: { setVisibility },
  } = useCalendar();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={mode === "actual"}
          aria-label="Filter"
          title="Filter"
          className={toolbarButtonClassName}
        >
          <SlidersIcon size={14} />
          <span className={toolbarLabelClassName}>Filter</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-44 p-2">
        <ul className="flex flex-col gap-1">
          <FilterRow
            id="filter-events"
            label="Events"
            checked={visibility.events}
            onCheckedChange={(events) => setVisibility({ events })}
          />
          <FilterRow
            id="filter-tasks"
            label="Tasks"
            checked={visibility.tasks}
            onCheckedChange={(tasks) => setVisibility({ tasks })}
          />
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function FilterRow({ id, label, checked, onCheckedChange }: FilterRowProps) {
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

interface FilterRowProps {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}
