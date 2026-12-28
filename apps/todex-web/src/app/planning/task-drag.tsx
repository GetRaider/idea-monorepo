"use client";

import { createContext, use, type CSSProperties } from "react";
import { cn } from "@repo/ui";

import type { BoardDropNode } from "./task-helpers";

/** What the pointer carries: copies of the cards or rows as they look. */
export function DragPreview({ drag }: { drag: BoardDrag }) {
  const count = drag.previews.length;
  return (
    <div className="relative">
      {drag.previews
        .slice(0, STACK_SIZE)
        .map((preview, index) => (
          <div
            key={index}
            ref={(host) => host?.replaceChildren(preview)}
            className={cn(
              "overflow-hidden rounded-[10px] border border-[#3a3a40] bg-[#17171a] shadow-[0_14px_34px_rgba(0,0,0,0.6)] [&_*]:!cursor-grabbing",
              index > 0 && "absolute inset-0",
              STACK_LAYERS[index],
            )}
          />
        ))
        .reverse()}
      {count > 1 ? (
        <span className="absolute -right-2 -top-2 z-10 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[#f2f2f3] px-1.5 text-xs font-semibold tabular-nums text-[#0b0b0c]">
          {count}
        </span>
      ) : null}
    </div>
  );
}

/** Holds the place the dragged cards would take. */
export function DropPlaceholder({ className }: { className?: string }) {
  const { heights } = useBoardDrag();
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none flex flex-col gap-1.5", className)}
    >
      {heights.slice(0, STACK_SIZE).map((height, index) => (
        <div
          key={index}
          className="h-[var(--card-height)] shrink-0 rounded-[10px] border border-dashed border-[#4a4a52] bg-white/[0.04]"
          style={{ "--card-height": `${height}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function useBoardDrag(): BoardDrag {
  return use(BoardDragContext);
}

/** Height of the placeholder, with the space between its cards. */
export function placeholderHeight({ heights }: BoardDrag): number {
  const shown = heights.slice(0, STACK_SIZE);
  return shown.reduce(
    (total, height) => total + height,
    CARD_GAP * Math.max(0, shown.length - 1),
  );
}

/** A single card dropped right before or after itself does not move. */
export function isOwnPlace(
  { taskIds }: BoardDrag,
  nodes: readonly Pick<BoardDropNode, "id">[],
  index: number,
): boolean {
  if (taskIds.length !== 1) return false;
  return nodes[index]?.id === taskIds[0] || nodes[index - 1]?.id === taskIds[0];
}

/** `elements` starts with the grabbed one. */
export function startBoardDrag(
  taskIds: string[],
  elements: HTMLElement[],
): BoardDrag {
  return {
    taskIds,
    heights: elements.map((element) => element.offsetHeight),
    previews: elements.map(copyElement),
  };
}

function copyElement(element: HTMLElement): HTMLElement {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.inert = true;
  copy.removeAttribute("data-task-id");
  for (const nested of copy.querySelectorAll("[data-task-id]")) {
    nested.removeAttribute("data-task-id");
  }
  return copy;
}

export const IDLE_DRAG: BoardDrag = { taskIds: [], heights: [], previews: [] };

export const BoardDragContext = createContext<BoardDrag>(IDLE_DRAG);

/** Space between two cards of a column. */
export const CARD_GAP = 6;

/** More cards than this are only counted. */
const STACK_SIZE = 3;

const STACK_LAYERS = [
  "relative z-[2]",
  "z-[1] origin-bottom translate-y-2 scale-[0.97]",
  "z-0 origin-bottom translate-y-4 scale-[0.94]",
];

export interface BoardDrag {
  /** Empty while an epic is dragged. */
  taskIds: string[];
  heights: number[];
  previews: HTMLElement[];
}
