"use client";

import type { HTMLAttributes, ReactNode, Ref } from "react";
import Link from "next/link";
import { cn } from "@repo/ui";
import { formatCounterRule } from "@repo/api/todex";
import type { Counter } from "@repo/api/todex";

import { OpenMenu } from "@/components/shell";

import { CounterWeek } from "./counter-week";

export function CounterRow({
  counter,
  action,
  handleProps,
  className,
  ref,
}: CounterRowProps) {
  const href = `/planning/counters/${counter.id}`;
  return (
    <li
      ref={ref}
      className={cn(
        "relative flex min-h-[62px] flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#222226] px-4 py-2 first:border-t-0 hover:bg-[#1a1a1d]",
        className,
      )}
    >
      {/* Not the whole row: day menus and dialogs must never start a drag. */}
      <div {...handleProps} className="min-w-0 flex-[1_1_12rem] self-stretch">
        <OpenMenu target={{ href, label: counter.name, spaceColor: null }}>
          <Link
            href={href}
            className="flex h-full min-w-0 select-none flex-col justify-center gap-1"
            // The browser's own link drag would take over the row drag.
            draggable={false}
          >
            <span className="truncate text-[13.5px] font-medium">
              {counter.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              {formatCounterRule(counter)}
            </span>
          </Link>
        </OpenMenu>
      </div>
      <div className="ml-auto">
        {action ?? <CounterWeek counter={counter} />}
      </div>
    </li>
  );
}

interface CounterRowProps {
  counter: Counter;
  /** Replaces the days, for archived Counters. */
  action?: ReactNode;
  /** Makes the name side of the row a drag handle. */
  handleProps?: HTMLAttributes<HTMLElement>;
  className?: string;
  ref?: Ref<HTMLLIElement>;
}
