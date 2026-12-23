"use client";

import { Fragment, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { formatEstimation, TaskStatus } from "@repo/api/todex";
import type { ExecutionQueueItem } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { CloseIcon } from "@components/icons";

import { ExecutionSpaceTile } from "./execution.ui";
import { moveQueueItem } from "./execution-queue-order";

export function ExecutionQueueList({
  queue,
  selectedTaskIds,
  selectedSpaceId,
  overflowAt,
  onSelect,
  onRemove,
  onReorder,
}: ExecutionQueueListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  const ignoreClick = useRef(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const activeIndex = queue.findIndex((item) => item.taskId === activeTaskId);
  const active = queue[activeIndex];
  const taskIds = queue.map((item) => item.taskId);

  function endDrag() {
    ignoreClick.current = true;
    // The click that follows a drop arrives before the next task runs.
    window.setTimeout(() => {
      ignoreClick.current = false;
    });
    setActiveTaskId(null);
  }

  function finishDrag(event: DragEndEvent) {
    endDrag();
    if (!event.over) return;
    const next = moveQueueItem(
      taskIds,
      String(event.active.id),
      String(event.over.id),
    );
    if (next !== taskIds) onReorder(next);
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={(event) => setActiveTaskId(String(event.active.id))}
      onDragCancel={endDrag}
      onDragEnd={finishDrag}
    >
      <ol>
        {queue.map((item, index) => (
          <Fragment key={item.id}>
            {index === overflowAt ? (
              <li className="flex items-center gap-2 border-t border-[#5a2e33] bg-[#3a1f22]/25 px-4 py-1.5 text-[11.5px] font-medium text-[#f0a0a0] first:border-t-0">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-[#e5534b]"
                />
                Overflow today&apos;s capacity
              </li>
            ) : null}
            <QueueRow
              item={item}
              number={index + 1}
              selected={selectedTaskIds.includes(item.taskId)}
              blockedReason={blockedReason(item, selectedSpaceId)}
              overflows={overflowAt != null && index >= overflowAt}
              onSelect={(event) => {
                if (!ignoreClick.current) onSelect(item.taskId, event);
              }}
              onRemove={() => onRemove(item.taskId)}
            />
          </Fragment>
        ))}
      </ol>
      <DragOverlay>
        {active ? (
          <div className="flex cursor-grabbing items-center gap-2.5 bg-[#1c1c20] py-2.5 pl-4 pr-3 shadow-[0_0_0_1px_#3a3a40,0_10px_24px_rgba(0,0,0,0.5)]">
            <QueueTask item={active} number={activeIndex + 1} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function QueueRow({
  item,
  number,
  selected,
  blockedReason,
  overflows,
  onSelect,
  onRemove,
}: QueueRowProps) {
  const drag = useDraggable({ id: item.taskId });
  const drop = useDroppable({ id: item.taskId });
  const isBlocked = blockedReason != null;

  return (
    <li
      ref={(node) => {
        drag.setNodeRef(node);
        drop.setNodeRef(node);
      }}
      data-queue-task-id={item.taskId}
      title={blockedReason}
      className={cn(
        "group flex min-h-[60px] cursor-pointer select-none items-center gap-2.5 border-t border-[#222226] py-2.5 pl-4 pr-3 first:border-t-0 hover:bg-[#1c1c20]",
        selected && "bg-[#1c1f26] hover:bg-[#1c1f26]",
        isBlocked && "cursor-not-allowed hover:bg-transparent",
        drag.isDragging && "opacity-40",
        drop.isOver && !drag.isDragging && "shadow-[inset_0_0_0_1px_#55555b]",
      )}
      {...drag.listeners}
      onClick={(event) => {
        if (!isBlocked) onSelect(event);
      }}
    >
      <QueueTask
        item={item}
        number={number}
        selected={selected}
        isBlocked={isBlocked}
        overflows={overflows}
        selectable
      />
      <button
        type="button"
        aria-label={`Remove ${item.task.summary} from the queue`}
        title="Remove from queue"
        className="flex size-[26px] shrink-0 items-center justify-center rounded-md text-[#6f6f76] opacity-0 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onRemove();
        }}
      >
        <CloseIcon size={12} />
      </button>
    </li>
  );
}

function QueueTask({
  item,
  number,
  selected = false,
  isBlocked = false,
  overflows = false,
  selectable = false,
}: QueueTaskProps) {
  const { task } = item;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2.5",
        isBlocked && "opacity-35",
      )}
    >
      <span
        aria-hidden
        className="cursor-grab text-[11px] leading-none tracking-[-2px] text-[#55555b]"
      >
        ⋮⋮
      </span>
      <span className="w-4 text-right text-xs tabular-nums text-[#6f6f76]">
        {number}
      </span>
      {/* The row handles the click, so shift and drag work on all of it. */}
      <Checkbox
        aria-label={`Select ${task.summary}`}
        checked={selected}
        disabled={isBlocked}
        tabIndex={selectable ? undefined : -1}
        className="border-[#4a4a50] data-[state=checked]:border-[#ececee] data-[state=checked]:bg-[#ececee] data-[state=checked]:text-[#0b0b0c]"
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate text-[13.5px] font-medium",
            overflows && "text-muted-foreground",
            task.status === TaskStatus.DONE && "line-through",
          )}
        >
          {task.summary}
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <ExecutionSpaceTile spaceId={task.spaceId} size={16} />
          <span className="truncate">{task.spaceName}</span>
          <span className="text-[#55555b]">·</span>
          <span className="tabular-nums">
            {formatEstimation(task.estimation)}
          </span>
        </span>
      </span>
    </div>
  );
}

function blockedReason(
  item: ExecutionQueueItem,
  selectedSpaceId: string | null,
) {
  if (item.task.status === TaskStatus.DONE) {
    return "Completed tasks cannot be started again";
  }
  if (selectedSpaceId != null && item.task.spaceId !== selectedSpaceId) {
    return "A session runs tasks from one Space";
  }
  return undefined;
}

interface ExecutionQueueListProps {
  queue: ExecutionQueueItem[];
  selectedTaskIds: string[];
  /** Tasks of other Spaces cannot join the selection. */
  selectedSpaceId: string | null;
  /** Index of the first task that no longer fits today. */
  overflowAt: number | null;
  onSelect: (taskId: string, event: SelectionModifiers) => void;
  onRemove: (taskId: string) => void;
  onReorder: (taskIds: string[]) => void;
}

interface QueueRowProps {
  item: ExecutionQueueItem;
  number: number;
  selected: boolean;
  blockedReason: string | undefined;
  overflows: boolean;
  onSelect: (event: SelectionModifiers) => void;
  onRemove: () => void;
}

interface QueueTaskProps {
  item: ExecutionQueueItem;
  number: number;
  selected?: boolean;
  isBlocked?: boolean;
  overflows?: boolean;
  selectable?: boolean;
}

interface SelectionModifiers {
  shiftKey: boolean;
}
