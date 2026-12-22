"use client";

import { Label } from "@repo/ui";

import { formatMinuteOfDay, minuteOfDay } from "@lib/time-format";

import { DatePicker } from "../planning/task-pickers";
import {
  combineLocalDateAndTime,
  dateInputToLocalDayStartIso,
  isoToDateInput,
} from "../planning/task-helpers";
import { TimeField } from "./time-field";

export function CalendarWhenFields({
  allDay,
  start,
  end,
  disabled,
  onStart,
  onEnd,
}: {
  allDay: boolean;
  start: string;
  end: string;
  disabled?: boolean;
  onStart: (iso: string) => void;
  onEnd: (iso: string) => void;
}) {
  return (
    <>
      <WhenField
        label="Starts"
        allDay={allDay}
        iso={start}
        disabled={disabled}
        onChange={onStart}
      />
      <WhenField
        label="Ends"
        allDay={allDay}
        iso={end}
        disabled={disabled}
        onChange={onEnd}
      />
    </>
  );
}

function WhenField({
  label,
  allDay,
  iso,
  disabled,
  onChange,
}: {
  label: string;
  allDay: boolean;
  iso: string;
  disabled?: boolean;
  onChange: (iso: string) => void;
}) {
  const date = isoToDateInput(iso);
  const minutes = minuteOfDay(new Date(iso));

  function change(dateValue: string, minute: number) {
    const resolved = combineLocalDateAndTime(
      dateValue,
      formatMinuteOfDay(minute, "24h"),
    );
    if (resolved) onChange(resolved);
  }

  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <DatePicker
          appearance="plain"
          emptyLabel="Date"
          value={date}
          disabled={disabled}
          onChange={(next) => {
            if (!next) return;
            if (!allDay) return change(next, minutes);
            const resolved = dateInputToLocalDayStartIso(next);
            if (resolved) onChange(resolved);
          }}
        />
        {allDay ? null : (
          <TimeField
            label={`${label} time`}
            minutes={minutes}
            disabled={disabled || !date}
            className="w-20 bg-transparent text-sm tabular-nums text-foreground disabled:opacity-40"
            onChange={(minute) => change(date, minute)}
          />
        )}
      </div>
    </div>
  );
}
