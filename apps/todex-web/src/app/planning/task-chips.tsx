"use client";

import { useState, type ReactNode, type SyntheticEvent } from "react";
import {
  formatEstimation,
  formatTaskRecurrence,
  parseEstimation,
  TaskStatus,
} from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn, Popover, PopoverTrigger } from "@repo/ui";

import { CalendarIcon, ClockIcon, RepeatIcon } from "@components/icons";
import { PopoverContent } from "@components/ui";

import { DateSelect } from "../calendar/date-select";
import { useStageName } from "./board-axes";
import { ScheduleEditor } from "./schedule-editor";
import type { SlotTimes } from "./schedule-slot";
import { PRIORITY_DOT, PriorityMenu } from "./task-board.ui";
import {
  dateInputToLocalDayStartIso,
  dueChip,
  firstActiveSlot,
  formatTaskDay,
  isoToDateInput,
  PRIORITY_LABEL,
  scheduleChip,
} from "./task-helpers";
import { EstimatePicker } from "./task-pickers";

export function TaskDateChips({
  task,
  onSchedule,
  onDueDate,
  addable = false,
}: TaskDateChipsProps) {
  const now = new Date();
  const scheduled = scheduleChip(task, now);
  const due = dueChip(task, now);
  return (
    <>
      {scheduled || addable ? (
        <DateChip
          label={scheduled ? `Schedule: ${scheduled}` : "Schedule"}
          className={
            scheduled
              ? "border-[#26262b] bg-[#1b1b1e] text-[#cfcfd3] hover:border-[#3a3a40]"
              : EMPTY_CHIP
          }
          trigger={
            <>
              <ClockIcon size={11} />
              {scheduled ?? "Schedule"}
            </>
          }
        >
          {(close) => (
            <ScheduleEditor
              slot={firstActiveSlot(task.scheduleSlots)}
              estimation={task.estimation}
              onChange={(times) => {
                if (!times) close();
                onSchedule(times);
              }}
            />
          )}
        </DateChip>
      ) : null}
      {due || addable ? (
        <DateChip
          label={due ? `Due ${formatTaskDay(task.dueDate)}` : "Due date"}
          className={
            !due
              ? EMPTY_CHIP
              : due.urgent
                ? "border-[#f08b85]/25 bg-[#f08b85]/10 text-[#f08b85] hover:border-[#f08b85]/50"
                : "border-[#f0c674]/20 bg-[#f0c674]/10 text-[#f0c674] hover:border-[#f0c674]/45"
          }
          trigger={
            <>
              <CalendarIcon size={11} />
              {due?.label ?? "Due"}
            </>
          }
        >
          {(close) => (
            <DateSelect
              value={isoToDateInput(task.dueDate)}
              onChange={(date) => {
                onDueDate(dateInputToLocalDayStartIso(date));
                close();
              }}
            />
          )}
        </DateChip>
      ) : null}
    </>
  );
}

function DateChip({ label, trigger, className, children }: DateChipProps) {
  const [open, setOpen] = useState(false);
  return (
    <InlineControl>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            title={label}
            className={cn(CHIP, className)}
          >
            {trigger}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto" bodyClassName="p-0">
          {children(() => setOpen(false))}
        </PopoverContent>
      </Popover>
    </InlineControl>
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

const EMPTY_CHIP =
  "border-dashed border-[#2e2e33] text-muted-foreground hover:border-[#45454c] hover:text-foreground";

const CHIP =
  "inline-flex h-5 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-[7px] text-[11.5px] tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30";

interface TaskDateChipsProps {
  task: Task;
  onSchedule: (slot: SlotTimes | null) => void;
  onDueDate: (dueDate: string | null) => void;
  /** Also offers the dates that the task does not have. */
  addable?: boolean;
}

interface DateChipProps {
  label: string;
  trigger: ReactNode;
  className: string;
  children: (close: () => void) => ReactNode;
}
