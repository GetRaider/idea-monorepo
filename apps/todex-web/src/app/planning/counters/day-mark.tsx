import type { ReactNode } from "react";
import type { CounterDay } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { CheckIcon, CloseIcon } from "@components/icons";

import { dayState, type DayState } from "./counter-helpers";

/** The square of one day: check, dash, cross, how many are done, or `children`. */
export function DayMark({ day, isToday, children, className }: DayMarkProps) {
  const state = dayState(day);
  return (
    <span
      className={cn(
        "flex size-8 items-center justify-center rounded-[9px] border text-xs font-medium tabular-nums",
        day.tracked
          ? STATE_STYLE[state]
          : "border-dashed border-[#28282d] text-[#48484e]",
        day.tracked && !day.loggable && state === "none" && "opacity-60",
        isToday && "shadow-[0_0_0_1.5px_#e6e6e9]",
        className,
      )}
    >
      {state === "partial"
        ? `${day.completed}/${day.capacity}`
        : (STATE_SYMBOL[state] ?? children)}
    </span>
  );
}

/** The small square beside a word, as in a menu or a legend. */
export function StateSwatch({ state, className }: StateSwatchProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-[5px] border text-[9px]",
        STATE_STYLE[state],
        className,
      )}
    >
      {STATE_SYMBOL[state]}
    </span>
  );
}

export const DAY_STATE_LABEL: Record<DayState, string> = {
  passed: "Passed",
  skipped: "Skipped",
  failed: "Failed",
  partial: "In progress",
  none: "Not marked yet",
};

const STATE_SYMBOL: Partial<Record<DayState, ReactNode>> = {
  passed: <CheckIcon size={11} />,
  skipped: "–",
  failed: <CloseIcon size={10} />,
};

const STATE_STYLE: Record<DayState, string> = {
  passed: "border-[#2e5a3e] bg-[#1f3a2a] text-[#8fe0a8]",
  skipped: "border-[#37373b] bg-[#28282d] text-[#b8b8c0]",
  failed: "border-[#5a2e33] bg-[#3a1f22] text-[#f0a0a0]",
  partial: "border-[#3a3a40] bg-[#232328] text-foreground",
  none: "border-[#2b2b2f] bg-[#1f1f23] text-muted-foreground",
};

interface DayMarkProps {
  day: CounterDay;
  isToday?: boolean;
  /** Shown while the day has no result. */
  children?: ReactNode;
  className?: string;
}

interface StateSwatchProps {
  state: DayState;
  className?: string;
}
