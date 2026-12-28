"use client";

import type { Counter } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ChevronIcon } from "@components/icons";

import { formatDateRange, weekdayName } from "./counter-helpers";
import { DayButton } from "./day-menu";
import type { WeekWindow } from "./use-week-window";

/** Monday to Sunday of one Counter. */
export function CounterWeek({ counter }: { counter: Counter }) {
  return (
    <ol className="flex gap-2" aria-label={`Days of ${counter.name}`}>
      {counter.week.map((day) => {
        const isToday = day.date === counter.today;
        return (
          <li
            key={day.date}
            className="flex w-9 flex-col items-center gap-[5px] text-[10.5px] leading-none text-[#6f6f76]"
          >
            <DayButton counter={counter} day={day}>
              {isToday && day.loggable ? (
                <span aria-hidden className="text-sm">
                  +
                </span>
              ) : null}
            </DayButton>
            <span
              aria-hidden
              className={cn(isToday && "font-semibold text-foreground")}
            >
              {isToday ? "Today" : weekdayName(day.date).slice(0, 2)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** "21 – 27 Dec" between the arrows to earlier and later weeks. */
export function WeekNav({ week }: { week: WeekWindow }) {
  const { weeksBack, setWeeksBack, from, until } = week;
  return (
    <div className="flex items-center gap-1 text-[13px] tabular-nums text-muted-foreground">
      {weeksBack > 0 ? (
        <button
          type="button"
          className="mr-1 text-[12.5px] hover:text-foreground"
          onClick={() => setWeeksBack(0)}
        >
          This week
        </button>
      ) : null}
      <NavArrow
        label="Previous week"
        className="rotate-180"
        onClick={() => setWeeksBack(weeksBack + 1)}
      />
      <span aria-live="polite" className="whitespace-nowrap">
        {formatDateRange(from, until)}
      </span>
      <NavArrow
        label="Next week"
        disabled={weeksBack === 0}
        onClick={() => setWeeksBack(weeksBack - 1)}
      />
    </div>
  );
}

export function NavArrow({
  label,
  className,
  disabled,
  onClick,
}: NavArrowProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="flex size-6 items-center justify-center rounded-md hover:bg-[#1c1c20] hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
      onClick={onClick}
    >
      <ChevronIcon size={12} className={className} />
    </button>
  );
}

interface NavArrowProps {
  label: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
}
