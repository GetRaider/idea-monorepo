"use client";

import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";

/** The key gives its place to the select checkbox on hover of the `group` row. */
export function TaskKeySelect({
  taskKey,
  selected,
  visible,
  onToggle,
  className,
}: TaskKeySelectProps) {
  return (
    <span
      className={cn("relative flex min-w-4 shrink-0 items-center", className)}
    >
      <Checkbox
        data-no-dnd=""
        aria-label={`Select ${taskKey}`}
        className={cn(
          "peer absolute left-0 rounded-full opacity-0 focus-visible:opacity-100 group-hover:opacity-100",
          visible && "opacity-100",
        )}
        checked={selected}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onCheckedChange={onToggle}
      />
      <span
        className={cn(
          "truncate font-mono text-[11px] text-[#6f6f76] group-hover:opacity-0 peer-focus-visible:opacity-0",
          visible && "opacity-0",
        )}
      >
        {taskKey}
      </span>
    </span>
  );
}

interface TaskKeySelectProps {
  taskKey: string;
  selected: boolean;
  /** Shows the checkbox without a hover. */
  visible: boolean;
  onToggle: () => void;
  className?: string;
}
