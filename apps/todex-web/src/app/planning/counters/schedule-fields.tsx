"use client";

import { Select, SelectValue, cn } from "@repo/ui";
import { COUNTER_DAY_INTERVAL_MAX, COUNTER_WEEKDAYS } from "@repo/api/todex";
import type { TaskWeekday } from "@repo/api/todex";

import {
  Field,
  SelectContent,
  SelectItem,
  SelectTrigger,
  TextField,
} from "@components/ui";
import { useWeekStart } from "@lib/use-week-start";
import { orderWeek } from "@lib/week";

import type { ScheduleDraft } from "./counter-helpers";

/** The repeat kind and the one or two settings that kind needs. */
export function ScheduleFields({
  draft,
  onChange,
}: {
  draft: ScheduleDraft;
  onChange: (draft: ScheduleDraft) => void;
}) {
  const weekStart = useWeekStart();

  function toggleWeekday(weekday: TaskWeekday) {
    const weekdays = draft.weekdays.includes(weekday)
      ? draft.weekdays.filter((selected) => selected !== weekday)
      : [...draft.weekdays, weekday];
    onChange({ ...draft, weekdays });
  }

  function selectKind(value: string) {
    const kind = REPEAT_KINDS.find((item) => item.value === value);
    if (kind) onChange({ ...draft, frequency: kind.value });
  }

  return (
    <fieldset className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Repeat" htmlFor="counter-repeat">
          <Select value={draft.frequency} onValueChange={selectKind}>
            <SelectTrigger id="counter-repeat">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REPEAT_KINDS.map((kind) => (
                <SelectItem key={kind.value} value={kind.value}>
                  {kind.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {draft.frequency === "daily" ? (
          <Field label="Every N days" htmlFor="counter-day-interval">
            <TextField
              id="counter-day-interval"
              type="number"
              inputMode="numeric"
              min={1}
              max={COUNTER_DAY_INTERVAL_MAX}
              step={1}
              value={draft.dayInterval}
              onChange={(event) =>
                onChange({ ...draft, dayInterval: event.target.value })
              }
            />
          </Field>
        ) : null}
        {draft.frequency === "weekly" ? (
          <Field label="Weeks" htmlFor="counter-week-interval">
            <Select
              value={String(draft.weekInterval)}
              onValueChange={(value) =>
                onChange({ ...draft, weekInterval: Number(value) })
              }
            >
              <SelectTrigger id="counter-week-interval">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Every week</SelectItem>
                <SelectItem value="2">Every 2 weeks</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        ) : null}
        {draft.frequency === "monthly" ? (
          <Field label="Day of month" htmlFor="counter-month-day">
            <TextField
              id="counter-month-day"
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              step={1}
              value={draft.monthDay}
              onChange={(event) =>
                onChange({ ...draft, monthDay: event.target.value })
              }
            />
          </Field>
        ) : null}
      </div>
      {draft.frequency === "weekly" ? (
        <div
          role="group"
          aria-label="Days of the week"
          className="grid grid-cols-7 gap-1"
        >
          {orderWeek(COUNTER_WEEKDAYS, weekStart).map((day) => {
            const selected = draft.weekdays.includes(day.code);
            return (
              <button
                key={day.code}
                type="button"
                aria-pressed={selected}
                className={cn(
                  "h-[34px] rounded-lg border text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30",
                  selected
                    ? "border-[#e9e9ea] bg-[#e9e9ea] font-semibold text-[#080808]"
                    : "border-[#26262b] bg-[#0b0b0d] text-[#8d8d93] hover:text-[#dedee2]",
                )}
                onClick={() => toggleWeekday(day.code)}
              >
                {day.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {draft.frequency === "monthly" ? (
        <p className="text-[11.5px] text-[#6f6f76]">
          Shorter months use their last day.
        </p>
      ) : null}
    </fieldset>
  );
}

const REPEAT_KINDS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Days of the week" },
  { value: "monthly", label: "Monthly" },
] as const;
