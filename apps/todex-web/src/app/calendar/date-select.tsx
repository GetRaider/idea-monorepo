"use client";

import { useState } from "react";

import { isoToDateInput } from "../planning/task-helpers";
import { MonthGrid, MonthStepper } from "./calendar-mini-month";
import { monthStart, monthTitle } from "./calendar-month";

/** A month to pick one day from, with Today and Clear below. */
export function DateSelect({
  value,
  clearable = true,
  onChange,
}: DateSelectProps) {
  const selected = dayFromInput(value);
  const [month, setMonth] = useState(() => monthStart(selected ?? new Date()));

  function pick(day: Date) {
    setMonth(monthStart(day));
    onChange(isoToDateInput(day.toISOString()));
  }

  return (
    <div className="w-60 p-2">
      <div className="mb-1 flex items-center pl-1.5">
        <span className="text-[13px] font-semibold">{monthTitle(month)}</span>
        <MonthStepper month={month} onMonth={setMonth} />
      </div>
      <MonthGrid
        month={month}
        rangeFrom={selected?.toISOString() ?? ""}
        rangeTo={selected ? nextDay(selected).toISOString() : ""}
        onSelect={pick}
      />
      <div className="mt-1.5 flex items-center justify-between border-t border-[#222226] pt-1.5">
        <button
          type="button"
          className={footerButtonClassName}
          onClick={() => pick(new Date())}
        >
          Today
        </button>
        {clearable && value ? (
          <button
            type="button"
            className={footerButtonClassName}
            onClick={() => onChange("")}
          >
            Clear
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function dayFromInput(value: string): Date | null {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
}

function nextDay(day: Date) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
}

const footerButtonClassName =
  "h-7 rounded-[7px] px-2 text-xs text-[#8d8d93] outline-none transition-colors hover:bg-[#1b1b1e] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30";

interface DateSelectProps {
  /** `YYYY-MM-DD`, or empty. */
  value: string;
  clearable?: boolean;
  onChange: (value: string) => void;
}
