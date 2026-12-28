"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEstimation } from "@repo/api/todex";
import type { ExecutionQueueTask } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { PlusIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { MetaDot } from "../goals/goal.ui";
import {
  highlightedCardClassName,
  TaskCard,
} from "../planning/task-section.ui";
import { SpaceTile } from "../planning/space-tile";
import { PRIORITY_DOT, StatusGlyph } from "../planning/task-board.ui";
import {
  isClosedStatus,
  PRIORITY_LABEL,
  STATUS_LABEL,
} from "../planning/task-helpers";

/** A column that fills the page and scrolls on its own. */
export function ExecutionColumn({
  title,
  count,
  action,
  highlighted = false,
  className,
  children,
}: ExecutionColumnProps) {
  return (
    <TaskCard
      title={title}
      className={cn("flex min-h-[380px] min-w-0 flex-col", className)}
      contentClassName={cn(
        "min-h-0 flex-1 overflow-y-auto",
        highlighted && highlightedCardClassName,
      )}
      header={
        <>
          {count != null ? (
            <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
              {count}
            </span>
          ) : null}
          <div className="ml-auto flex items-center">{action}</div>
        </>
      }
    >
      {children}
    </TaskCard>
  );
}

export function ExecutionSpaceTile({
  spaceId,
  size,
}: {
  spaceId: string;
  size: number;
}) {
  const spaces = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const space = spaces.data?.find((item) => item.id === spaceId);
  return <SpaceTile space={space} size={size} />;
}

/** Priority, status, Space, estimate under the name of a task; a subtask names its parent. */
export function ExecutionTaskMeta({
  task,
  children,
}: {
  task: Pick<
    ExecutionQueueTask,
    "priority" | "status" | "spaceId" | "spaceName" | "parent" | "estimation"
  >;
  children?: ReactNode;
}) {
  return (
    <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
      <ExecutionPriority priority={task.priority} />
      <MetaDot />
      <span className="flex shrink-0 items-center gap-1.5">
        <StatusGlyph status={task.status} />
        {STATUS_LABEL[task.status]}
        <MetaDot />
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <ExecutionSpaceTile spaceId={task.spaceId} size={16} />
        <span className="truncate">
          {task.parent ? `in ${task.parent.summary}` : task.spaceName}
        </span>
        <MetaDot />
      </span>
      <span className="shrink-0 tabular-nums">
        {formatEstimation(task.estimation)}
      </span>
      {children}
    </span>
  );
}

/** A subtask below the task it belongs to. */
export function ExecutionSubtaskLine({
  subtask,
  children,
}: {
  subtask: Pick<
    ExecutionQueueTask,
    "summary" | "status" | "priority" | "estimation"
  >;
  children?: ReactNode;
}) {
  return (
    <li className="flex min-h-9 items-center gap-2 py-1 pr-3 text-[13px]">
      <StatusGlyph status={subtask.status} />
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          isClosedStatus(subtask.status) &&
            "text-muted-foreground line-through",
        )}
      >
        {subtask.summary}
      </span>
      <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
        <ExecutionPriority
          priority={subtask.priority}
          labelClassName="max-[1439px]:sr-only"
        />
        <MetaDot />
        <span className="tabular-nums">
          {formatEstimation(subtask.estimation)}
        </span>
      </span>
      {children}
    </li>
  );
}

export function AddToQueueButton({
  task,
  disabled,
  onAdd,
}: AddToQueueButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Add ${task.summary} to the queue`}
      title="Add to queue"
      className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] border border-[#2a2a2f] bg-white/[0.04] hover:bg-white/10 disabled:opacity-40"
      disabled={disabled}
      onClick={() => onAdd(task.id)}
    >
      <PlusIcon size={14} />
    </button>
  );
}

function ExecutionPriority({
  priority,
  labelClassName,
}: Pick<ExecutionQueueTask, "priority"> & { labelClassName?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <span
        aria-hidden
        className={cn("size-2 rounded-full", PRIORITY_DOT[priority])}
      />
      <span className={labelClassName}>{PRIORITY_LABEL[priority]}</span>
    </span>
  );
}

export function SegmentedControl<Value extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedControlProps<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-0.5 rounded-[9px] border border-[#222226] bg-[#0b0b0d] p-0.5"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabledReason != null}
          title={option.disabledReason}
          className={cn(
            "flex h-7 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] px-2.5 text-[12.5px] text-muted-foreground [&_svg]:size-3",
            option.value === value
              ? "bg-[linear-gradient(180deg,#2a2a30,#202024)] text-foreground shadow-[inset_0_0_0_1px_#3a3a41]"
              : "enabled:hover:text-foreground disabled:cursor-not-allowed disabled:text-[#55555b]",
          )}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
          {option.badge ? (
            <span className="ml-0.5 rounded-[5px] border border-[#3a3058] bg-[#2a2340] px-1.5 text-[10px] text-[#c9b8f5]">
              {option.badge}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function ColumnNote({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 py-7 text-center text-[13px] leading-relaxed text-muted-foreground">
      {children}
    </div>
  );
}

interface ExecutionColumnProps {
  title: string;
  count?: number;
  action?: ReactNode;
  highlighted?: boolean;
  className?: string;
  children: ReactNode;
}

interface SegmentedControlProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly {
    value: Value;
    label: string;
    icon?: ReactNode;
    badge?: string;
    disabledReason?: string;
  }[];
  onChange: (value: Value) => void;
}

interface AddToQueueButtonProps {
  task: Pick<ExecutionQueueTask, "id" | "summary">;
  disabled: boolean;
  onAdd: (taskId: string) => void;
}
