"use client";

import { useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Popover, PopoverTrigger, cn } from "@repo/ui";

import { PopoverContent } from "@components/ui";
import { CalendarIcon, PlusSquareIcon } from "@components/icons";

import {
  MenuDateField,
  MenuOption,
  MenuSeparator,
  MenuTitle,
} from "./menu-option";
import {
  DEFAULT_QUICK_ADD_CHIPS,
  quickAddDates,
  quickAddWhenFromDate,
  type QuickAddChips,
  type QuickAddDates,
  type QuickAddWhen,
} from "./quick-add-draft";
import { TaskEstimateChip, TaskPriorityChip } from "./task-chips";
import { dateInputToLocalDayStartIso, formatTaskDay } from "./task-helpers";

/** Enter adds and keeps the chips and focus, so tasks can be added in a row. */
export function TaskQuickAdd({
  target,
  layout,
  defaultWhen = "",
  inputRef,
  onCreate,
}: TaskQuickAddProps) {
  const ownInputRef = useRef<HTMLInputElement>(null);
  const titleRef = inputRef ?? ownInputRef;
  const [title, setTitle] = useState("");
  const [isActive, setIsActive] = useState(false);
  const showsChips = layout === "card" || isActive || title.trim() !== "";
  const [chips, setChips] = useState<QuickAddChips>({
    ...DEFAULT_QUICK_ADD_CHIPS,
    when: defaultWhen,
  });

  async function add() {
    const summary = title.trim();
    if (!summary) return;
    setTitle("");
    const created = await onCreate({
      summary,
      priority: chips.priority,
      estimation: chips.estimation,
      ...quickAddDates(chips.when),
    });
    // A title typed in the meantime wins; the error toast names the lost one.
    if (!created) setTitle((current) => current || summary);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      void add();
    }
    if (event.key === "Escape") {
      event.stopPropagation();
      setTitle("");
      event.currentTarget.blur();
    }
  }

  function focusTitle(event: Event) {
    event.preventDefault();
    titleRef.current?.focus();
  }

  return (
    <div
      onFocus={() => setIsActive(true)}
      onBlur={(event) => {
        const row = event.currentTarget;
        const isLeaving =
          !row.contains(event.relatedTarget) &&
          !row.querySelector("[data-state=open]");
        if (isLeaving) setIsActive(false);
      }}
      className={cn(
        "group/quick flex shrink-0 gap-2",
        layout === "card"
          ? "flex-col rounded-[11px] border border-[#26262b] bg-[linear-gradient(180deg,#151518,#111113)] px-2.5 pb-[9px] pt-2.5 focus-within:border-[#3a3a40] focus-within:shadow-[0_0_0_3px_rgba(255,255,255,0.05)]"
          : "flex-wrap items-center min-h-[42px] border-b border-[#222226] px-4 py-1.5",
      )}
    >
      <div className="flex min-h-[22px] min-w-40 flex-1 items-center gap-2 text-[#6f6f76]">
        <PlusSquareIcon size={13} className="shrink-0" />
        <input
          ref={titleRef}
          aria-label={`Quick add task to ${target}`}
          placeholder={`Add a task to ${target}`}
          value={title}
          className="min-w-0 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-[#6a6a72]"
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <span
          aria-hidden
          className="text-xs opacity-0 transition-opacity group-focus-within/quick:opacity-100"
        >
          ↵
        </span>
      </div>
      {showsChips ? (
        <div
          className="flex flex-wrap items-center gap-1.5 animate-in fade-in duration-fast"
          // A click on a chip must not blur the title, which would hide the chip.
          onMouseDown={(event) => event.preventDefault()}
        >
          <TaskPriorityChip
            priority={chips.priority}
            onSelect={(priority) => setChips({ ...chips, priority })}
            onCloseAutoFocus={focusTitle}
          />
          <TaskEstimateChip
            appearance="outline"
            estimation={chips.estimation}
            onSelect={(estimation) => setChips({ ...chips, estimation })}
            onCloseAutoFocus={focusTitle}
          />
          <WhenChip
            when={chips.when}
            onSelect={(when) => setChips({ ...chips, when })}
            onCloseAutoFocus={focusTitle}
          />
        </div>
      ) : null}
    </div>
  );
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

export interface QuickAddValues extends QuickAddDates {
  summary: string;
  priority: QuickAddChips["priority"];
  estimation: number;
}

interface TaskQuickAddProps {
  /** Named in the placeholder: "Add a task to …". */
  target: string;
  layout: "card" | "row";
  defaultWhen?: QuickAddWhen;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Resolves to false when the task was not created. */
  onCreate: (values: QuickAddValues) => Promise<boolean>;
}

interface WhenChipProps {
  when: QuickAddWhen;
  onSelect: (when: QuickAddWhen) => void;
  onCloseAutoFocus: (event: Event) => void;
}
