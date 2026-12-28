"use client";

import { useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "@repo/ui";

import { PlusSquareIcon } from "@components/icons";

import { isLeavingFocus, QuickAddChipGroup } from "./quick-add-chips";
import {
  DEFAULT_QUICK_ADD_CHIPS,
  quickAddDates,
  type QuickAddChips,
  type QuickAddDates,
} from "./quick-add-draft";

/** Enter adds and keeps the chips and focus, so tasks can be added in a row. */
export function TaskQuickAdd({
  target,
  layout,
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
    when: "",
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

  return (
    <div
      onFocus={() => setIsActive(true)}
      onBlur={(event) => {
        if (isLeavingFocus(event)) setIsActive(false);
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
        <QuickAddChipGroup
          chips={chips}
          onChange={setChips}
          titleRef={titleRef}
        />
      ) : null}
    </div>
  );
}

export interface QuickAddValues extends QuickAddDates {
  summary: string;
  priority: QuickAddChips["priority"];
  estimation: number;
}

interface TaskQuickAddProps {
  /** Named in the placeholder: "Add a task to …". */
  target: string;
  layout: "card" | "row";
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Resolves to false when the task was not created. */
  onCreate: (values: QuickAddValues) => Promise<boolean>;
}
