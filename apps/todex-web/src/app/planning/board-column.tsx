"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { BoardDropZone, StatusGlyph } from "./task-board.ui";
import { STATUS_LABEL } from "./task-helpers";

/** A column that narrows to a rail; its cards fade out while it does. */
export function BoardColumn({
  status,
  count,
  spaceId,
  collapsed,
  onExpand,
  className,
  children,
}: BoardColumnProps) {
  const [bodyMounted, setBodyMounted] = useState(!collapsed);
  if (!collapsed && !bodyMounted) setBodyMounted(true);

  useEffect(() => {
    if (!collapsed) return;
    const timer = window.setTimeout(() => setBodyMounted(false), COLLAPSE_MS);
    return () => window.clearTimeout(timer);
  }, [collapsed]);

  return (
    <div
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl duration-300 ease-out-soft motion-reduce:transition-none lg:transition-[flex-grow,flex-basis]",
        collapsed
          ? "lg:shrink-0 lg:grow-0 lg:basis-[46px]"
          : "lg:shrink-0 lg:grow lg:basis-[220px]",
        className,
      )}
    >
      {collapsed ? (
        <BoardDropZone
          kind="column"
          status={status}
          index={null}
          spaceId={spaceId}
          className="flex flex-1 animate-in fade-in duration-300 motion-reduce:animate-none"
        >
          <button
            type="button"
            aria-label={`Expand ${STATUS_LABEL[status]}, ${count}`}
            title={`Expand ${STATUS_LABEL[status]}`}
            className="flex w-full items-center gap-2.5 rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-3 py-3.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:border-[#2e2e32] hover:text-foreground lg:min-h-[190px] lg:flex-col lg:px-0"
            onClick={onExpand}
          >
            <StatusGlyph status={status} />
            <span className="lg:[writing-mode:vertical-rl]">
              {STATUS_LABEL[status]}
            </span>
            <span className="ml-auto text-xs font-normal tabular-nums text-[#6f6f76] lg:ml-0 lg:mt-auto">
              {count}
            </span>
          </button>
        </BoardDropZone>
      ) : null}
      {bodyMounted ? (
        <div
          inert={collapsed}
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col duration-300 fill-mode-forwards motion-reduce:animate-none lg:min-w-[220px]",
            collapsed
              ? "pointer-events-none absolute inset-y-0 left-0 animate-out fade-out max-lg:hidden"
              : "animate-in fade-in",
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

const COLLAPSE_MS = 300;

interface BoardColumnProps {
  status: Task["status"];
  count: number;
  spaceId?: string;
  collapsed: boolean;
  onExpand: () => void;
  className?: string;
  children: ReactNode;
}
