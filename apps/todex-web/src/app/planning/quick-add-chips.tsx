"use client";

import {
  useState,
  type FocusEvent,
  type RefObject,
  type SyntheticEvent,
} from "react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import { PopoverContent } from "@components/ui";
import { CalendarIcon } from "@components/icons";

import {
  MenuDateField,
  MenuOption,
  MenuSeparator,
  MenuTitle,
} from "./menu-option";
import {
  quickAddWhenFromDate,
  type QuickAddChips,
  type QuickAddWhen,
} from "./quick-add-draft";
import { TaskEstimateChip, TaskPriorityChip } from "./task-chips";
import { dateInputToLocalDayStartIso, formatTaskDay } from "./task-helpers";

/** Priority, estimate and day of a task that is being named. */
export function QuickAddChipGroup({
  chips,
  onChange,
  titleRef,
}: QuickAddChipGroupProps) {
  function focusTitle(event: Event) {
    event.preventDefault();
    titleRef.current?.focus();
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1.5 animate-in fade-in duration-fast"
      // A click on a chip must not blur the title, which would hide the chip.
      onMouseDownCapture={(event) => {
        if (isInside(event)) event.preventDefault();
      }}
    >
      <TaskPriorityChip
        priority={chips.priority}
        onSelect={(priority) => onChange({ ...chips, priority })}
        onCloseAutoFocus={focusTitle}
      />
      <TaskEstimateChip
        appearance="outline"
        estimation={chips.estimation}
        onSelect={(estimation) => onChange({ ...chips, estimation })}
        onCloseAutoFocus={focusTitle}
      />
      <WhenChip
        when={chips.when}
        onSelect={(when) => onChange({ ...chips, when })}
        onCloseAutoFocus={focusTitle}
      />
    </div>
  );
}

/** Whether focus moves out of the element and out of the menus it has open. */
export function isLeavingFocus(event: FocusEvent<HTMLElement>): boolean {
  const element = event.currentTarget;
  return (
    isInside(event) &&
    !element.contains(event.relatedTarget) &&
    !element.querySelector("[data-state=open]")
  );
}

/** Events of an open menu also bubble here through React, from outside the element. */
function isInside(event: SyntheticEvent<HTMLElement>): boolean {
  return event.currentTarget.contains(event.target as Node);
}

function WhenChip({ when, onSelect, onCloseAutoFocus }: WhenChipProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Schedule or due date"
          className={cn(
            "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border px-2 text-xs hover:border-[#45454c] hover:text-white",
            when
              ? "border-white/[0.08] bg-white/[0.04] text-[#e6e6e9]"
              : "border-dashed border-[#2e2e33] text-muted-foreground",
          )}
        >
          <CalendarIcon size={12} />
          {whenLabel(when)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Schedule or due date"
        className="w-56"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <MenuTitle>Schedule</MenuTitle>
        {WHEN_OPTIONS.map((option) => (
          <MenuOption
            key={option.value}
            label={option.label}
            selected={when === option.value}
            onSelect={() => {
              onSelect(option.value);
              setOpen(false);
            }}
          />
        ))}
        <MenuSeparator />
        <MenuDateField
          label="Due"
          value={isDueDate(when) ? when : ""}
          onChange={(date) => onSelect(quickAddWhenFromDate(date))}
        />
      </PopoverContent>
    </Popover>
  );
}

function whenLabel(when: QuickAddWhen): string {
  if (when === "today") return "Today";
  if (when === "tomorrow") return "Tomorrow";
  const day = formatTaskDay(dateInputToLocalDayStartIso(when));
  return day ? `Due ${day}` : "Schedule";
}

function isDueDate(when: QuickAddWhen): boolean {
  return when !== "today" && when !== "tomorrow";
}

const WHEN_OPTIONS: { value: QuickAddWhen; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "", label: "Not scheduled" },
];

interface QuickAddChipGroupProps {
  chips: QuickAddChips;
  onChange: (chips: QuickAddChips) => void;
  /** Gets the focus back when a chip's menu closes. */
  titleRef: RefObject<HTMLInputElement | null>;
}

interface WhenChipProps {
  when: QuickAddWhen;
  onSelect: (when: QuickAddWhen) => void;
  onCloseAutoFocus: (event: Event) => void;
}
