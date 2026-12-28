"use client";

import type { CounterDetail } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { staleContentClassName } from "@lib/stale-content";
import { useWeekStart } from "@lib/use-week-start";
import { orderWeek } from "@lib/week";

import { TaskCard } from "../planning/task-section.ui";
import {
  dateWeekOffset,
  formatMonth,
  localToday,
  shiftMonth,
  weekdayName,
} from "./counter-helpers";
import { NavArrow } from "./counter-week";
import { DAY_STATE_LABEL, StateSwatch } from "./day-mark";
import { DayButton } from "./day-menu";

/** Every day of one month; a day opens what can be done with it. */
export function CounterMonth({
  counter,
  month,
  isStale,
  onMonthChange,
}: CounterMonthProps) {
  const weekStart = useWeekStart();
  const firstDate = counter.month[0]?.date;
  const isCurrent = month >= localToday().slice(0, 7);

  return (
    <TaskCard
      label="Month"
      header={
        <>
          <h2
            aria-live="polite"
            className="min-w-24 text-[15px] font-semibold leading-none"
          >
            {formatMonth(month, localToday().slice(0, 4))}
          </h2>
          <span className="ml-1 flex items-center text-muted-foreground">
            <NavArrow
              label="Previous month"
              className="rotate-180"
              onClick={() => onMonthChange(shiftMonth(month, -1))}
            />
            <NavArrow
              label="Next month"
              disabled={isCurrent}
              onClick={() => onMonthChange(shiftMonth(month, 1))}
            />
          </span>
          <span className="ml-auto hidden items-center gap-3.5 text-[12.5px] text-muted-foreground sm:flex">
            {LEGEND.map((state) => (
              <span key={state} className="flex items-center gap-1.5">
                <StateSwatch state={state} />
                {DAY_STATE_LABEL[state]}
              </span>
            ))}
          </span>
        </>
      }
    >
      <div
        aria-hidden
        className="grid grid-cols-7 gap-2 px-4 pt-4 text-center text-[11.5px] text-[#6f6f76]"
      >
        {orderWeek(WEEK_OF_DATES, weekStart).map((date) => (
          <span key={date}>{weekdayName(date)}</span>
        ))}
      </div>
      <ol
        aria-label={`Days of ${counter.name}`}
        aria-busy={isStale || undefined}
        className={cn(
          "grid grid-cols-7 gap-2 px-4 pb-4 pt-2",
          isStale && staleContentClassName,
        )}
      >
        {counter.month.map((day) => (
          <li
            key={day.date}
            className="grid min-w-0 col-start-[var(--weekday-column)]"
            style={{
              ["--weekday-column" as string]:
                day.date === firstDate
                  ? dateWeekOffset(day.date, weekStart) + 1
                  : "auto",
            }}
          >
            <DayButton counter={counter} day={day} className="h-10 w-full">
              {Number(day.date.slice(8))}
            </DayButton>
          </li>
        ))}
      </ol>
    </TaskCard>
  );
}

const LEGEND = ["passed", "skipped", "failed"] as const;

/** Any week from Monday, for the names above the columns. */
const WEEK_OF_DATES = [
  "2026-12-07",
  "2026-12-08",
  "2026-12-09",
  "2026-12-10",
  "2026-12-11",
  "2026-12-12",
  "2026-12-13",
];

interface CounterMonthProps {
  counter: CounterDetail;
  /** YYYY-MM */
  month: string;
  /** The days still belong to the month shown before. */
  isStale: boolean;
  onMonthChange: (month: string) => void;
}
