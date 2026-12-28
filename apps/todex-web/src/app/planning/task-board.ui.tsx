"use client";

import {
  useState,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { DropdownMenu, DropdownMenuTrigger, cn } from "@repo/ui";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import { DropdownMenuContent, DropdownMenuItem } from "@components/ui";
import {
  boardDropId,
  type BoardDropData,
  type CombinedSection,
} from "./task-board-dnd";
import {
  CARD_GAP,
  DropPlaceholder,
  placeholderHeight,
  useBoardDrag,
} from "./task-drag";
import { PRIORITY_LABEL, STATUS_LABEL, STATUS_ORDER } from "./task-helpers";

export function BoardDropZone({
  status,
  index,
  kind,
  spaceId,
  combined,
  taskId,
  compact,
  ownPlace,
  disabled,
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
  /** A drop here changes nothing, so no placeholder opens. */
  ownPlace?: boolean;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const drag = useBoardDrag();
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
    disabled,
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
    !ownPlace &&
    (isOver || (kind === "gap" && sameSlot));
  const isEmptyTarget = kind === "empty" && Boolean(active);
  const seamTarget = compact && (kind === "gap" || kind === "fill");
  // Zones between cards open to the placeholder's height; others grow with it.
  const opens = kind === "gap" || seamTarget;
  const openHeight =
    placeholderHeight(drag) +
    (compact ? 0 : index === 0 ? CARD_GAP : CARD_GAP * 2);
  return (
    <div
      ref={seamTarget ? undefined : setNodeRef}
      className={cn(
        opens &&
          "pointer-events-none relative w-full shrink-0 transition-[height] duration-200 ease-out-soft motion-reduce:transition-none",
        opens && (compact || index === 0 ? "h-0" : "h-1.5"),
        kind === "empty" && (compact ? "relative" : "relative min-h-9 flex-1"),
        kind === "fill" &&
          !compact &&
          cn("relative flex-1", active && "min-h-16 pt-1.5"),
        kind === "column" && "relative",
        compact && isEmptyTarget && "min-h-14",
        className,
        opens && showIndicator && "h-[var(--drop-height)]",
      )}
      style={
        opens
          ? ({ "--drop-height": `${openHeight}px` } as CSSProperties)
          : undefined
      }
    >
      {seamTarget ? (
        <div
          ref={setNodeRef}
          className={cn(
            "pointer-events-none absolute inset-x-0",
            showIndicator
              ? "inset-y-0"
              : cn(
                  "h-6",
                  kind === "gap"
                    ? "top-1/2 -translate-y-1/2"
                    : "bottom-0 translate-y-1/2",
                ),
          )}
        />
      ) : null}
      {showIndicator ? (
        kind === "column" || kind === "row" ? (
          <span className="pointer-events-none absolute inset-0 z-10 rounded-2xl border border-[#8a8a92] bg-white/[0.07]" />
        ) : (
          <DropPlaceholder
            className={cn(
              "animate-in fade-in duration-200",
              opens && "absolute inset-x-0",
              opens && (compact ? "bottom-0" : "bottom-1.5"),
            )}
          />
        )
      ) : null}
      {isEmptyTarget ? null : children}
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
  const { taskIds } = useBoardDrag();
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: taskId,
    data: { taskId },
  });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "cursor-grab active:cursor-grabbing",
        "transition-opacity duration-200",
        className,
        taskIds.includes(taskId) && "opacity-40",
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
  options: ReadonlyArray<{ value: string; label: string; mark?: ReactNode }>;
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
            {option.mark}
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
  onAddSubtask,
  draftRef,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  onClose: () => void;
  /** Shift+Enter saves the title and goes on to a subtask. */
  onAddSubtask?: () => void;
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
          if (event.shiftKey) onAddSubtask?.();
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
          className="h-full rounded-full bg-[#8fe0a8]"
          style={{ width: `${percent}%` }}
        />
      </div>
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
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        PRIORITY_DOT[priority],
      )}
    />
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

export const PRIORITY_DOT: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "bg-[#0a84ff]",
  [TaskPriority.MEDIUM]: "bg-[#ffd60a]",
  [TaskPriority.HIGH]: "bg-[#ff453a]",
  [TaskPriority.CRITICAL]: "bg-[#bf5af2]",
};

export const PRIORITY_MENU_OPTIONS = (
  Object.keys(PRIORITY_LABEL) as Task["priority"][]
).map((priority) => ({
  value: priority,
  label: PRIORITY_LABEL[priority],
  mark: <PriorityGlyph priority={priority} />,
}));

export const STATUS_MENU_OPTIONS = STATUS_ORDER.map((status) => ({
  value: status,
  label: STATUS_LABEL[status],
  mark: <StatusGlyph status={status} />,
}));
