"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { cn } from "@repo/ui";

import { ResizeHandle } from "@components/resize-handle";
import {
  TASK_PANEL_MAX_WIDTH,
  TASK_PANEL_MIN_WIDTH,
} from "@/helpers/panel-layout";
import { writeTaskPanelWidth } from "@/helpers/task-view-layout";

/** Holds an open task or epic: docked and resizable, or over the canvas. */
export function TaskFrame({
  docked,
  state,
  width,
  frameRef,
  onWidth,
  children,
}: TaskFrameProps) {
  return (
    <div
      ref={frameRef}
      data-state={state}
      data-task-fullscreen={docked ? undefined : ""}
      className={cn(
        "flex min-h-0 flex-col bg-canvas text-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none",
        docked
          ? "relative w-[var(--task-panel-width)] shrink-0 border-l border-border data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right"
          : "absolute inset-0 z-20 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95",
      )}
      style={{ "--task-panel-width": `${width}px` } as CSSProperties}
    >
      {docked ? (
        <ResizeHandle
          label="Resize task panel"
          edge="leading"
          width={width}
          min={TASK_PANEL_MIN_WIDTH}
          max={TASK_PANEL_MAX_WIDTH}
          onWidth={onWidth}
          onCommit={writeTaskPanelWidth}
        />
      ) : null}
      {children}
    </div>
  );
}

interface TaskFrameProps {
  docked: boolean;
  state: "open" | "closed";
  width: number;
  frameRef?: Ref<HTMLDivElement>;
  onWidth: (width: number) => void;
  children: ReactNode;
}
