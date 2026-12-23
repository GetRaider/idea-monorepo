"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Counter, CounterDay, SetCounterDayBody } from "@repo/api/todex";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@repo/ui";

import { CheckIcon } from "@components/icons";

import {
  dayLabel,
  dayState,
  formatLocalDate,
  hasMarks,
} from "./counter-helpers";
import { DayMark, StateSwatch } from "./day-mark";
import { SkipDialog } from "./skip-dialog";
import { useCounterActions } from "./use-counters";

/** One day of a Counter; a click opens what can be done with it. */
export function DayButton({
  counter,
  day,
  children,
  className,
}: DayButtonProps) {
  const { setDay, isPending } = useCounterActions(counter.id);
  const [isSkipping, setIsSkipping] = useState(false);
  const skipAfterClose = useRef(false);
  const label = dayLabel(day);
  const mark = (
    <DayMark
      day={day}
      isToday={day.date === counter.today}
      className={className}
    >
      {children}
    </DayMark>
  );

  if (!day.loggable) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span role="img" aria-label={label} className="flex">
            {mark}
          </span>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    );
  }

  const change = (next: SetCounterDayBody) =>
    setDay.mutate({ date: day.date, change: next });

  // The skip dialog opens once the menu is gone, or the menu takes focus back.
  function openSkipAfterClose(event: Event) {
    if (!skipAfterClose.current) return;
    skipAfterClose.current = false;
    event.preventDefault();
    setIsSkipping(true);
  }

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={label}
                aria-busy={isPending || undefined}
                className={cn(
                  "flex rounded-[9px] outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-ring",
                  isPending && "opacity-60",
                )}
              >
                {mark}
              </button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent
          align="end"
          className="w-52"
          onCloseAutoFocus={openSkipAfterClose}
        >
          <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
            {formatLocalDate(day.date)} · {counter.name}
          </DropdownMenuLabel>
          <DayMenuItems
            day={day}
            isPending={isPending}
            onChange={change}
            onSkip={() => {
              skipAfterClose.current = true;
            }}
          />
        </DropdownMenuContent>
      </DropdownMenu>
      {isSkipping ? (
        <SkipDialog
          counterName={counter.name}
          date={day.date}
          isPending={setDay.isPending}
          onClose={() => setIsSkipping(false)}
          onSkip={(skipReason) =>
            setDay.mutate(
              { date: day.date, change: { status: "skipped", skipReason } },
              { onSuccess: () => setIsSkipping(false) },
            )
          }
        />
      ) : null}
    </>
  );
}

function DayMenuItems({ day, isPending, onChange, onSkip }: DayMenuItemsProps) {
  const state = dayState(day);
  const { completed, capacity } = day;

  return (
    <>
      {capacity > 1 ? (
        <>
          <DropdownMenuItem
            disabled={isPending || completed >= capacity}
            onSelect={(event) => {
              // Several times a day are often marked in one go.
              event.preventDefault();
              onChange({ status: "completed", count: completed + 1 });
            }}
          >
            <StateSwatch state="partial" />
            Add one
            <Hint>
              {completed} of {capacity} done
            </Hint>
          </DropdownMenuItem>
          {completed > 0 ? (
            <DropdownMenuItem
              disabled={isPending}
              onSelect={(event) => {
                event.preventDefault();
                onChange(
                  completed === 1
                    ? { status: "empty" }
                    : { status: "completed", count: completed - 1 },
                );
              }}
            >
              <StateSwatch state="none" />
              Remove one
            </DropdownMenuItem>
          ) : null}
        </>
      ) : null}
      <DropdownMenuItem
        disabled={isPending}
        onSelect={() => onChange({ status: "completed", count: capacity })}
      >
        <StateSwatch state="passed" />
        {capacity > 1 ? `Pass all ${capacity}` : "Pass"}
        <Current shown={state === "passed"} />
      </DropdownMenuItem>
      <DropdownMenuItem disabled={isPending} onSelect={onSkip}>
        <StateSwatch state="skipped" />
        {state === "partial" ? "Skip the rest…" : "Skip…"}
        <Current shown={state === "skipped"} />
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={isPending}
        onSelect={() => onChange({ status: "failed" })}
      >
        <StateSwatch state="failed" />
        Fail
        <Current shown={state === "failed"} />
      </DropdownMenuItem>
      {hasMarks(day) ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={isPending}
            onSelect={() => onChange({ status: "empty" })}
          >
            <StateSwatch state="none" />
            Clear day
          </DropdownMenuItem>
        </>
      ) : null}
    </>
  );
}

function Current({ shown }: { shown: boolean }) {
  return shown ? (
    <CheckIcon size={13} className="ml-auto text-[#8fe0a8]" />
  ) : null;
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <span className="ml-auto text-xs tabular-nums text-muted-foreground">
      {children}
    </span>
  );
}

interface DayButtonProps {
  counter: Counter;
  day: CounterDay;
  /** Shown while the day has no result. */
  children?: ReactNode;
  className?: string;
}

interface DayMenuItemsProps {
  day: CounterDay;
  isPending: boolean;
  onChange: (change: SetCounterDayBody) => void;
  onSkip: () => void;
}
