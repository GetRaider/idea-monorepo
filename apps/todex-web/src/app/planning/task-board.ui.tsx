"use client";

import { useState, type MutableRefObject, type ReactNode } from "react";
import Link from "next/link";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  cn,
} from "@repo/ui";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import {
  boardDropId,
  type BoardDropData,
  type CombinedSection,
} from "./task-board-dnd";
import { PRIORITY_LABEL, STATUS_LABEL, STATUS_ORDER } from "./task-helpers";
import { useTasks } from "./tasks-provider";

export function BoardDropZone({
  status,
  index,
  kind,
  spaceId,
  combined,
  taskId,
  compact,
  className,
  children,
}: {
  status: Task["status"];
  index: number | null;
  kind: BoardDropData["kind"];
  spaceId?: string;
  combined?: CombinedSection;
  taskId?: string;
  compact?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const data: BoardDropData = {
    type: "reorder",
    status,
    index,
    kind,
    spaceId,
    combined,
  };
  const { setNodeRef, isOver } = useDroppable({
    id: boardDropId({ ...data, taskId }),
    data,
  });
  const { active, over } = useDndContext();
  const overData = over?.data.current as BoardDropData | undefined;
  const sameSlot =
    overData?.type === "reorder" &&
    overData.status === status &&
    overData.index === index &&
    overData.spaceId === spaceId &&
    overData.combined === combined;
  const showIndicator =
    Boolean(active) &&
    kind !== "card" &&
    (isOver || (kind === "gap" && sameSlot));
  const seamTarget = compact && (kind === "gap" || kind === "fill");
  return (
    <div
      ref={seamTarget ? undefined : setNodeRef}
      className={cn(
        kind === "gap" &&
          "pointer-events-none relative w-full shrink-0 transition-[height,margin] duration-150",
        kind === "gap" && (compact ? "h-0" : "h-3"),
        kind === "empty" && (compact ? "relative" : "relative min-h-16 flex-1"),
        kind === "fill" &&
          (compact ? "relative h-0 shrink-0" : "relative mt-1 min-h-16 flex-1"),
        kind === "column" && "relative",
        showIndicator && kind === "gap" && "my-1 h-14",
        showIndicator &&
          compact &&
          (kind === "fill" || kind === "empty") &&
          "min-h-14",
        className,
      )}
    >
      {seamTarget ? (
        <div
          ref={setNodeRef}
          className={cn(
            "pointer-events-none absolute inset-x-0 h-6",
            kind === "gap"
              ? "top-1/2 -translate-y-1/2"
              : "bottom-0 translate-y-1/2",
          )}
        />
      ) : null}
      {showIndicator ? (
        <span
          className={cn(
            "pointer-events-none absolute z-10 rounded-lg border border-dotted border-muted-foreground/80 bg-transparent",
            kind === "column" && "inset-1",
            kind === "gap" && "inset-x-1 inset-y-1",
            kind !== "column" && kind !== "gap" && "inset-x-1 top-1 h-12",
          )}
        />
      ) : null}
      {children}
    </div>
  );
}

export function DraggableTask({
  taskId,
  className,
  children,
}: {
  taskId: string;
  className?: string;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: taskId,
    data: { taskId },
  });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "cursor-grab active:cursor-grabbing",
        className,
        isDragging && "opacity-0",
      )}
      {...listeners}
      {...attributes}
    >
      {children}
    </div>
  );
}

export function TextMenu({
  label,
  trigger,
  ariaLabel,
  options,
  onSelect,
  onCloseAutoFocus,
  className,
}: {
  label?: string;
  trigger?: ReactNode;
  ariaLabel: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  onSelect: (value: string) => void;
  onCloseAutoFocus?: (event: Event) => void;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          className={cn(
            "shrink-0 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-background hover:text-foreground",
            className,
          )}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {trigger ?? label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onClick={(event) => event.stopPropagation()}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onSelect={() => onSelect(option.value)}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function InlineTitle({
  value,
  onSave,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <TaskTitleInput
        value={value}
        className={cn("text-sm", className)}
        onSave={onSave}
        onClose={() => setEditing(false)}
      />
    );
  }

  return (
    <button
      type="button"
      data-no-dnd=""
      className={cn(
        "min-w-0 truncate text-left text-sm transition-colors duration-150 hover:text-foreground",
        className,
      )}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation();
        setEditing(true);
      }}
    >
      {value}
    </button>
  );
}

/** Enter and blur save, Esc cancels. An empty title is never saved. */
export function TaskTitleInput({
  value,
  onSave,
  onClose,
  draftRef,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  onClose: () => void;
  /** Holds the typed text when the input can remount while editing. */
  draftRef?: MutableRefObject<string | null>;
  className?: string;
}) {
  const [draft, setDraft] = useState(draftRef?.current ?? value);

  function save() {
    const next = draft.trim();
    onClose();
    if (next && next !== value) onSave(next);
  }

  return (
    <input
      autoFocus
      aria-label="Title"
      value={draft}
      className={cn(
        "min-w-0 rounded-[5px] bg-[#1d1d21] text-left text-foreground outline-none ring-1 ring-[#45454c]",
        className,
      )}
      onFocus={(event) => {
        if (draft === value) event.target.select();
      }}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          save();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      onBlur={save}
      onChange={(event) => {
        setDraft(event.target.value);
        if (draftRef) draftRef.current = event.target.value;
      }}
    />
  );
}

export function TaskProgressBar({
  done,
  total,
  className,
}: {
  done: number;
  total: number;
  className?: string;
}) {
  if (total === 0) return null;
  const percent = Math.round((done / total) * 100);

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="shrink-0 tabular-nums">{percent}%</span>
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function TasksBreadcrumb({
  spaceName,
  boardHref,
  taskKey,
  parentTaskKey,
  onOpenParent,
  epicName,
  trailing,
  className,
}: {
  spaceName?: string;
  boardHref?: string;
  taskKey?: string;
  parentTaskKey?: string;
  onOpenParent?: () => void;
  epicName?: string;
  trailing?: ReactNode;
  className?: string;
}) {
  const {
    actions: { setSelectedTaskId },
  } = useTasks();
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Link
        href={tasksUrlHelper.routing.buildRootUrl()}
        className="shrink-0 text-muted-foreground hover:text-foreground"
      >
        Planning
      </Link>
      {spaceName ? (
        <>
          <span className="shrink-0 text-muted-foreground">›</span>
          <span className="flex min-w-0 items-center gap-2 truncate">
            {trailing}
            {boardHref ? (
              <Link
                href={boardHref}
                className="truncate text-muted-foreground hover:text-foreground"
                onClick={(event) => {
                  event.preventDefault();
                  setSelectedTaskId(null);
                }}
              >
                {spaceName}
              </Link>
            ) : (
              <span className="truncate">{spaceName}</span>
            )}
          </span>
        </>
      ) : null}
      {epicName ? (
        <>
          <span className="shrink-0 text-muted-foreground">›</span>
          <span className="truncate">{epicName}</span>
        </>
      ) : null}
      {parentTaskKey ? (
        <>
          <span className="shrink-0 text-muted-foreground">›</span>
          <button
            type="button"
            className="truncate text-muted-foreground hover:text-foreground"
            onClick={onOpenParent}
          >
            {parentTaskKey}
          </button>
        </>
      ) : null}
      {taskKey ? (
        <>
          <span className="shrink-0 text-muted-foreground">›</span>
          <span className="truncate">{taskKey}</span>
        </>
      ) : null}
    </div>
  );
}

export function StatusGlyph({
  status,
  large = false,
}: {
  status: Task["status"];
  large?: boolean;
}) {
  const size = large ? 18 : 14;
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {STATUS_GLYPH[status]}
    </svg>
  );
}

export function PriorityGlyph({ priority }: { priority: Task["priority"] }) {
  return (
    <span aria-hidden className="inline-flex text-xs leading-none">
      {PRIORITY_ICON[priority]}
    </span>
  );
}

export function PriorityMenu({
  priority,
  onSelect,
  onCloseAutoFocus,
  trigger = <PriorityGlyph priority={priority} />,
  className = "px-0.5",
}: {
  priority: Task["priority"];
  onSelect: (priority: Task["priority"]) => void;
  onCloseAutoFocus?: (event: Event) => void;
  trigger?: ReactNode;
  className?: string;
}) {
  return (
    <TextMenu
      ariaLabel="Priority"
      className={className}
      trigger={trigger}
      options={PRIORITY_MENU_OPTIONS}
      onSelect={(value) => onSelect(value as Task["priority"])}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}

export function StatusMenu({
  status,
  onSelect,
  large = false,
}: {
  status: Task["status"];
  onSelect: (status: Task["status"]) => void;
  large?: boolean;
}) {
  return (
    <TextMenu
      ariaLabel="Status"
      className={large ? "px-1.5 py-1" : "px-0.5"}
      trigger={<StatusGlyph status={status} large={large} />}
      options={STATUS_MENU_OPTIONS}
      onSelect={(value) => onSelect(value as Task["status"])}
    />
  );
}

export function StageMark() {
  return <span className="h-3.5 w-3.5 rounded-full border border-current" />;
}

export function AreaMark() {
  return <span className="h-3 w-3 rounded-sm border border-current" />;
}

export function BoardMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M10 5v14" />
    </svg>
  );
}

export function ParentMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <circle cx="8" cy="7" r="2.25" />
      <circle cx="16" cy="17" r="2.25" />
      <path d="M9.5 8.5 14.5 15" />
    </svg>
  );
}

export function BoardGlyph() {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-surface text-muted-foreground">
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      >
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M10 5v14M4 10h16" />
      </svg>
    </span>
  );
}

const STATUS_GLYPH: Record<Task["status"], ReactNode> = {
  [TaskStatus.TODO]: <circle cx="7" cy="7" r="5.5" stroke="#8a8a92" />,
  [TaskStatus.IN_PROGRESS]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="#ffd60a" />
      <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill="#ffd60a" />
    </>
  ),
  [TaskStatus.DONE]: (
    <>
      <circle cx="7" cy="7" r="6.3" fill="#8fe0a8" />
      <path d="M4.3 7.2l1.8 1.8 3.6-3.8" stroke="#080808" />
    </>
  ),
  [TaskStatus.CANCELLED]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="#6a6a72" />
      <path d="M4.6 7h4.8" stroke="#6a6a72" />
    </>
  ),
};

export const PRIORITY_ICON: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "🔵",
  [TaskPriority.MEDIUM]: "🟡",
  [TaskPriority.HIGH]: "🔴",
  [TaskPriority.CRITICAL]: "🟣",
};

const PRIORITY_MENU_OPTIONS = (
  Object.keys(PRIORITY_LABEL) as Task["priority"][]
).map((priority) => ({
  value: priority,
  label: PRIORITY_LABEL[priority],
}));

const STATUS_MENU_OPTIONS = STATUS_ORDER.map((status) => ({
  value: status,
  label: STATUS_LABEL[status],
}));
