"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import type { Counter } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { CounterRow } from "./counter-row";

/** A row that can be dragged by its name, and dropped onto to go before it. */
export function DraggableCounterRow({ groupId, counter }: DraggableRowProps) {
  const isSectionDrag = useDragKind() === "section";
  const draggable = useDraggable({
    id: counter.id,
    data: { kind: "counter" } satisfies CounterDrag,
  });
  const droppable = useDroppable({
    id: `row:${counter.id}`,
    data: { groupId, beforeId: counter.id } satisfies CounterDrop,
    disabled: isSectionDrag,
  });
  const isTarget = droppable.isOver && !draggable.isDragging;

  return (
    <CounterRow
      ref={(node) => {
        draggable.setNodeRef(node);
        droppable.setNodeRef(node);
      }}
      counter={counter}
      handleProps={draggable.listeners}
      className={cn(
        draggable.isDragging && "opacity-40",
        // The line marks where the dragged Counter will go.
        isTarget &&
          "before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-foreground",
      )}
    />
  );
}

/**
 * A section with the space under it. A Counter dropped here and not on a row goes to the
 * section's end; the user's own sections are dragged by their title onto one another.
 */
export function SectionDropArea({
  groupId,
  isFixed,
  children,
}: SectionDropAreaProps) {
  const dragKind = useDragKind();
  const draggable = useDraggable({
    id: `section:${groupId}`,
    data: { kind: "section", sectionId: groupId } satisfies CounterDrag,
    disabled: isFixed,
  });
  const droppable = useDroppable({
    id: `end:${groupId}`,
    data: { groupId, beforeId: null } satisfies CounterDrop,
  });
  const isTarget = droppable.isOver && !draggable.isDragging;

  return (
    <div
      ref={(node) => {
        draggable.setNodeRef(node);
        droppable.setNodeRef(node);
      }}
      className={cn("pb-4", draggable.isDragging && "opacity-40")}
    >
      <div
        className={cn(
          "relative rounded-2xl",
          isTarget && dragKind === "section" && "ring-1 ring-foreground/60",
          isTarget &&
            dragKind === "counter" &&
            "after:absolute after:inset-x-4 after:bottom-1 after:h-0.5 after:rounded-full after:bg-foreground",
        )}
      >
        {children(isFixed ? undefined : draggable.listeners)}
      </div>
    </div>
  );
}

function useDragKind() {
  const { active } = useDndContext();
  return (active?.data.current as CounterDrag | undefined)?.kind;
}

export type CounterDrag =
  { kind: "counter" } | { kind: "section"; sectionId: string };

export interface CounterDrop {
  groupId: string;
  beforeId: string | null;
}

interface DraggableRowProps {
  groupId: string;
  counter: Counter;
}

interface SectionDropAreaProps {
  groupId: string;
  /** Cannot be dragged: "No section" stays last. */
  isFixed: boolean;
  /** Gets the props that make the title a drag handle. */
  children: (
    handleProps: HTMLAttributes<HTMLButtonElement> | undefined,
  ) => ReactNode;
}
