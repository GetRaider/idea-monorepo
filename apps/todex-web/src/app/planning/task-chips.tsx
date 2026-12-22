"use client";

import { useState, type ReactNode, type SyntheticEvent } from "react";
import {
  formatEstimation,
  formatTaskRecurrence,
  parseEstimation,
  TaskPriority,
  TaskStatus,
} from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { CalendarIcon, ClockIcon, RepeatIcon } from "@components/icons";

import { useStageName } from "./board-axes";
import { PriorityMenu } from "./task-board.ui";
import {
  dueChip,
  formatTaskDay,
  PRIORITY_LABEL,
  scheduleChip,
} from "./task-helpers";
import { EstimatePicker } from "./task-pickers";

export function TaskDateChips({ task }: { task: Task }) {
  const now = new Date();
  const scheduled = scheduleChip(task, now);
  const due = dueChip(task, now);
  return (
    <>
      {scheduled ? (
        <span
          className={cn(CHIP, "border-[#26262b] bg-[#1b1b1e] text-[#cfcfd3]")}
        >
          <ClockIcon size={11} />
          {scheduled}
        </span>
      ) : null}
      {due ? (
        <span
          title={`Due ${formatTaskDay(task.dueDate)}`}
          className={cn(
            CHIP,
            due.urgent
              ? "border-[#f08b85]/25 bg-[#f08b85]/10 text-[#f08b85]"
              : "border-[#f0c674]/20 bg-[#f0c674]/10 text-[#f0c674]",
          )}
        >
          <CalendarIcon size={11} />
          {due.label}
        </span>
      ) : null}
    </>
  );
}

export function TaskPriorityChip({
  priority,
  onSelect,
  onCloseAutoFocus,
}: {
  priority: Task["priority"];
  onSelect: (priority: Task["priority"]) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <InlineControl>
      <PriorityMenu
        priority={priority}
        onSelect={onSelect}
        onCloseAutoFocus={onCloseAutoFocus}
        className="inline-flex h-[22px] items-center gap-1.5 rounded-[7px] border border-white/[0.08] bg-white/[0.04] px-2 py-0 font-medium text-[#d6d6da] hover:border-[#3a3a40] hover:bg-white/[0.04]"
        trigger={
          <>
            <span
              aria-hidden
              className={cn("size-2 rounded-full", PRIORITY_DOT[priority])}
            />
            {PRIORITY_LABEL[priority]}
          </>
        }
      />
    </InlineControl>
  );
}

export function TaskEstimateChip({
  estimation,
  onSelect,
  onCloseAutoFocus,
  appearance = "inline",
}: {
  estimation: number;
  onSelect: (estimation: number) => void;
  onCloseAutoFocus?: (event: Event) => void;
  appearance?: "inline" | "outline";
}) {
  const saved = formatEstimation(estimation);
  const [draft, setDraft] = useState<string | null>(null);

  function commit(value: string) {
    setDraft(null);
    const parsed = parseEstimation(value);
    if (parsed) onSelect(parsed);
  }

  return (
    <InlineControl>
      <EstimatePicker
        appearance={appearance}
        value={draft ?? saved}
        onChange={setDraft}
        onCommit={commit}
        onCloseAutoFocus={onCloseAutoFocus}
      />
    </InlineControl>
  );
}

export function TaskRepeatLabel({ task }: { task: Task }) {
  if (!task.recurrence) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
      <RepeatIcon size={12} />
      {formatTaskRecurrence(task.recurrence)}
    </span>
  );
}

export function TaskStageLabel({ task }: { task: Task }) {
  const stageName = useStageName(task.progressStageId);
  if (!stageName || task.status !== TaskStatus.IN_PROGRESS) return null;
  return (
    <span className="shrink-0 text-xs text-muted-foreground">{stageName}</span>
  );
}

/** Keeps clicks, drags and popover events away from the card or row. */
function InlineControl({ children }: { children: ReactNode }) {
  return (
    <span
      data-no-dnd=""
      className="inline-flex shrink-0"
      onPointerDown={stopPropagation}
      onMouseDown={stopPropagation}
      onClick={stopPropagation}
      onDoubleClick={stopPropagation}
    >
      {children}
    </span>
  );
}

function stopPropagation(event: SyntheticEvent) {
  event.stopPropagation();
}

const CHIP =
  "inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-[7px] text-[11.5px] tabular-nums";

export const PRIORITY_DOT: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "bg-[#0a84ff]",
  [TaskPriority.MEDIUM]: "bg-[#ffd60a]",
  [TaskPriority.HIGH]: "bg-[#ff453a]",
  [TaskPriority.CRITICAL]: "bg-[#bf5af2]",
};
