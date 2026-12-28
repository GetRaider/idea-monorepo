"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Task } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger, cn } from "@repo/ui";

import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@components/ui";
import {
  CloseIcon,
  LayersIcon,
  PlayIcon,
  StatusDoneIcon,
} from "@components/icons";
import { SpaceSwatch } from "@components/space-swatch";

import type { BulkChange } from "./task-bulk";
import { PRIORITY_DOT, StatusGlyph } from "./task-board.ui";

import {
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
} from "./task-helpers";
import { useTasks } from "./tasks-provider";
import { useBulkTasks } from "./use-bulk-tasks";

/** Actions for the selected tasks, over the bottom of the board or list. */
export function TaskBulkBar() {
  const {
    state: { tasks, boards, selectedTaskIds },
    actions: { clearTaskSelection },
  } = useTasks();
  const { changeTasks, enqueueTasks } = useBulkTasks();
  const selectedCount = countSelected(tasks, selectedTaskIds);

  function change(bulkChange: BulkChange) {
    void changeTasks(selectedTaskIds, bulkChange, { reselect: true });
    clearTaskSelection();
  }

  // The bar slides out with the last count it showed.
  const lastCountRef = useRef(0);
  const [mounted, setMounted] = useState(false);
  const open = selectedCount > 0;
  if (open) lastCountRef.current = selectedCount;
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!mounted) return null;
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-[22px] z-10 flex justify-center">
      <div
        role="toolbar"
        data-state={open ? "open" : "closed"}
        inert={!open}
        aria-label="Selected tasks"
        className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[14px] border border-[#2a2a2f] bg-[#0b0b0d] p-[5px] shadow-[0_18px_50px_rgba(0,0,0,0.8)] duration-base ease-out-soft fill-mode-forwards data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:slide-in-from-bottom-4 data-[state=closed]:animate-out data-[state=closed]:fade-out data-[state=closed]:slide-out-to-bottom-4"
      >
        <span
          role="status"
          className="whitespace-nowrap px-2.5 text-[13px] text-muted-foreground"
        >
          <b className="tabular-nums text-foreground">
            {open ? selectedCount : lastCountRef.current}
          </b>{" "}
          selected
        </span>
        <BarSeparator />
        <BarMenu
          title="Set status"
          label="Status"
          icon={<StatusDoneIcon size={14} />}
        >
          {STATUS_ORDER.map((status) => (
            <DropdownMenuItem
              key={status}
              onSelect={() => change({ kind: "status", status })}
            >
              <StatusGlyph status={status} />
              {STATUS_LABEL[status]}
            </DropdownMenuItem>
          ))}
        </BarMenu>
        <BarMenu
          title="Set priority"
          label="Priority"
          icon={<PriorityDot priority="high" />}
        >
          {PRIORITY_ORDER.map((priority) => (
            <DropdownMenuItem
              key={priority}
              onSelect={() => change({ kind: "priority", priority })}
            >
              <PriorityDot priority={priority} />
              {PRIORITY_LABEL[priority]}
            </DropdownMenuItem>
          ))}
        </BarMenu>
        <BarMenu
          title="Move to Space"
          label="Move to"
          icon={<LayersIcon size={14} />}
        >
          {boards.map((board) => (
            <DropdownMenuItem
              key={board.id}
              onSelect={() =>
                change({
                  kind: "space",
                  spaceId: board.id,
                  spaceName: board.name,
                })
              }
            >
              <SpaceSwatch color={board.color} />
              <span className="truncate">{board.name}</span>
            </DropdownMenuItem>
          ))}
        </BarMenu>
        <button
          type="button"
          className={barButtonClassName}
          onClick={() => {
            void enqueueTasks(selectedTaskIds);
            clearTaskSelection();
          }}
        >
          <PlayIcon size={14} />
          Add to queue
        </button>
        <BarSeparator />
        <button
          type="button"
          aria-label="Clear selection"
          title="Clear selection (Esc)"
          className={cn(barButtonClassName, "w-[30px] justify-center px-0")}
          onClick={clearTaskSelection}
        >
          <CloseIcon size={12} />
        </button>
      </div>
    </div>
  );
}

/** Keeps the last row reachable above the bar. */
export function TaskBulkBarSpacer() {
  const {
    state: { tasks, selectedTaskIds },
  } = useTasks();
  if (countSelected(tasks, selectedTaskIds) === 0) return null;
  return <div aria-hidden className="h-[76px] shrink-0" />;
}

function BarMenu({ title, label, icon, children }: BarMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={barButtonClassName}>
          {icon}
          {label}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="max-h-80 w-52">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {title}
        </DropdownMenuLabel>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function BarSeparator() {
  return <span aria-hidden className="mx-1 h-[18px] w-px bg-[#2a2a2f]" />;
}

function PriorityDot({ priority }: { priority: Task["priority"] }) {
  return (
    <span
      aria-hidden
      className={cn("size-2 rounded-full", PRIORITY_DOT[priority])}
    />
  );
}

function countSelected(
  tasks: readonly Task[],
  selectedTaskIds: ReadonlySet<string>,
): number {
  return tasks.filter((task) => selectedTaskIds.has(task.id)).length;
}

const EXIT_MS = 200;

const barButtonClassName =
  "flex h-[30px] items-center gap-[7px] whitespace-nowrap rounded-[9px] px-2.5 text-[13px] text-[#d6d6da] outline-none hover:bg-[#1a1a1d] hover:text-foreground focus-visible:bg-[#1a1a1d] data-[state=open]:bg-[#1a1a1d]";

interface BarMenuProps {
  title: string;
  label: string;
  icon: ReactNode;
  children: ReactNode;
}
