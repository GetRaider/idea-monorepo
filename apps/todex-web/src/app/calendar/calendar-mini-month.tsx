"use client";

import { useMemo, useState } from "react";
import { cn } from "@repo/ui";

import { ChevronIcon } from "@components/icons";

import { useWeekStart } from "@lib/use-week-start";
import { orderWeek } from "@lib/week";
import {
  addMonths,
  dayAndMonth,
  dayKey,
  monthDays,
  monthStart,
  monthTitle,
  rangeTitle,
  spaceDotsByDay,
} from "./calendar-month";
import { useCalendar } from "./calendar-provider";
import { SideCard, sideIconButtonClassName } from "./calendar-side-card";
import { useCalendarBlocks } from "./use-calendar-blocks";

export function CalendarMiniMonth() {
  const {
    state: { range, miniMonthOpen },
    actions: { focusDay, setMiniMonthOpen },
  } = useCalendar();
  const blocks = useCalendarBlocks();
  const dots = useMemo(
    () => spaceDotsByDay(blocks, new Date(range.from), new Date(range.to)),
    [blocks, range.from, range.to],
  );
  // Browsing to another month lasts until the grid moves.
  const [browsedMonth, setBrowsedMonth] = useState<Date | null>(null);
  const [shownFrom, setShownFrom] = useState(range.from);
  if (shownFrom !== range.from) {
    setShownFrom(range.from);
    setBrowsedMonth(null);
  }
  const month = browsedMonth ?? monthStart(new Date(range.from));

  return (
    <SideCard
      label="Month"
      className={cn(
        "shrink-0",
        miniMonthOpen ? "px-3 pb-2.5 pt-3" : "px-2 py-[7px]",
      )}
    >
      <div className={cn("flex items-center gap-1", miniMonthOpen && "pb-1.5")}>
        <button
          type="button"
          aria-expanded={miniMonthOpen}
          className="flex h-7 min-w-0 items-center gap-2 rounded-[7px] px-1.5 outline-none hover:bg-[#1b1b1e] focus-visible:ring-2 focus-visible:ring-white/30"
          onClick={() => {
            setBrowsedMonth(null);
            setMiniMonthOpen(!miniMonthOpen);
          }}
        >
          <ChevronIcon
            size={12}
            className={cn("shrink-0", miniMonthOpen && "rotate-90")}
          />
          <span className="text-[13px] font-semibold">{monthTitle(month)}</span>
          {miniMonthOpen ? null : (
            <span className="truncate text-xs text-[#76767d]">
              {rangeTitle(range.from, range.to)}
            </span>
          )}
        </button>
        {miniMonthOpen ? (
          <MonthStepper month={month} onMonth={setBrowsedMonth} />
        ) : null}
      </div>
      {miniMonthOpen ? (
        <MonthGrid
          month={month}
          rangeFrom={range.from}
          rangeTo={range.to}
          dots={dots}
          onSelect={(day) => {
            setBrowsedMonth(null);
            focusDay(day);
          }}
        />
      ) : null}
    </SideCard>
  );
}

export function MonthStepper({ month, onMonth }: MonthStepperProps) {
  return (
    <div className="ml-auto flex shrink-0 gap-1">
      <button
        type="button"
        aria-label="Previous month"
        className={sideIconButtonClassName}
        onClick={() => onMonth(addMonths(month, -1))}
      >
        <ChevronIcon size={14} className="rotate-180" />
      </button>
      <button
        type="button"
        aria-label="Next month"
        className={sideIconButtonClassName}
        onClick={() => onMonth(addMonths(month, 1))}
      >
        <ChevronIcon size={14} />
      </button>
    </div>
  );
}

export function MonthGrid({
  month,
  rangeFrom,
  rangeTo,
  dots,
  onSelect,
}: MonthGridProps) {
  const weekStart = useWeekStart();
  const today = dayKey(new Date());
  const from = new Date(rangeFrom);
  const to = new Date(rangeTo);
  return (
    <div className="grid grid-cols-7 gap-0.5 tabular-nums">
      {orderWeek(WEEK_LETTERS, weekStart).map((letter, index) => (
        <span
          key={index}
          aria-hidden
          className="pb-1 pt-0.5 text-center text-[10.5px] text-[#76767d]"
        >
          {letter}
        </span>
      ))}
      {monthDays(month, weekStart).map((day) => {
        const key = dayKey(day);
        const shown = day >= from && day < to;
        return (
          <button
            key={key}
            type="button"
            aria-label={dayAndMonth(day, "long")}
            aria-current={key === today ? "date" : undefined}
            aria-pressed={shown}
            className={cn(
              "flex h-[30px] flex-col items-center justify-center gap-0.5 rounded-[7px] text-xs text-[#cfcfd3] outline-none transition-colors hover:bg-[#18181b] focus-visible:ring-2 focus-visible:ring-white/30",
              day.getMonth() !== month.getMonth() && "text-[#4a4a50]",
              shown && "bg-[#1b1b1e] shadow-[inset_0_0_0_1px_#2c2c31]",
            )}
            onClick={() => onSelect(day)}
          >
            <span
              className={cn(
                key === today &&
                  "rounded-[5px] bg-[#f2f2f3] px-1 font-semibold text-[#0b0b0c]",
              )}
            >
              {day.getDate()}
            </span>
            {dots ? (
              <span aria-hidden className="flex h-1 gap-0.5">
                {dots.get(key)?.map((color, index) => (
                  <span
                    key={index}
                    className="size-1 rounded-full bg-[var(--todex-swatch)]"
                    style={{ ["--todex-swatch" as string]: color }}
                  />
                ))}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

const WEEK_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

interface MonthStepperProps {
  month: Date;
  onMonth: (month: Date) => void;
}

interface MonthGridProps {
  month: Date;
  /** Marked days; empty strings mark none. */
  rangeFrom: string;
  rangeTo: string;
  /** Space colours by `dayKey`. */
  dots?: Map<string, string[]>;
  onSelect: (day: Date) => void;
}
