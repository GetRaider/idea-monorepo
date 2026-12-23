"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@repo/ui";

import { InboxIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { TaskCard } from "../planning/task-section.ui";
import { SpaceTile } from "../planning/space-tile";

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
  return (
    <SpaceTile color={space?.color ?? "#a5a9b0"} size={size}>
      {space?.isInbox ? <InboxIcon size={Math.round(size * 0.6)} /> : null}
    </SpaceTile>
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

export const highlightedCardClassName =
  "border-white/[0.14] bg-[radial-gradient(90%_80%_at_50%_-10%,rgba(255,255,255,0.075),transparent_70%),linear-gradient(180deg,#17171a,#0f0f11)] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_14px_34px_-16px_rgba(0,0,0,0.9)]";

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
