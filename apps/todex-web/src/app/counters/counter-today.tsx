"use client";

import type { ReactNode } from "react";
import type { CounterDay, CounterDetail } from "@repo/api/todex";
import { cn } from "@repo/ui";

import {
  activeSegmentClassName,
  segmentClassName,
  segmentedGroupClassName,
} from "@components/segmented-control";

import {
  highlightedCardClassName,
  TaskCard,
  TaskTextButton,
} from "../planning/task-section.ui";
import { dayState, formatLocalDate, hasMarks } from "./counter-helpers";
import { DAY_STATE_LABEL, DayMark, StateSwatch } from "./day-mark";
import { useDayChange } from "./use-day-change";

export function CounterToday({ counter }: { counter: CounterDetail }) {
  const day = [...counter.week, ...counter.month].find(
    ({ date }) => date === counter.today,
  );

  return (
    <TaskCard
      title="Today"
      contentClassName={highlightedCardClassName}
      header={
        <span className="ml-auto text-[12.5px] text-muted-foreground">
          {formatLocalDate(counter.today)}
        </span>
      }
    >
      {day && (day.tracked || day.loggable) ? (
        <TodayMarks counter={counter} day={day} />
      ) : (
        <div className="flex items-center gap-3 p-4">
          <span
            aria-hidden
            className="size-9 rounded-[10px] border border-dashed border-[#28282d]"
          />
          <p className="text-[15px] font-semibold text-muted-foreground">
            {counter.status === "archived"
              ? "This counter is archived"
              : "Not scheduled today"}
          </p>
        </div>
      )}
    </TaskCard>
  );
}

function TodayMarks({ counter, day }: TodayMarksProps) {
  const { change, startSkip, isPending, skipDialog } = useDayChange(
    counter,
    day.date,
  );
  const state = dayState(day);
  const { completed, capacity } = day;
  const isDisabled = isPending || !day.loggable;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 p-4">
        <DayMark day={day} className="size-9 rounded-[10px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <p aria-live="polite" className="text-[15px] font-semibold">
            {state === "partial"
              ? `${completed} of ${capacity} done`
              : day.tracked
                ? DAY_STATE_LABEL[state]
                : "Not scheduled today"}
          </p>
          {!day.tracked ? (
            <p className="text-xs text-muted-foreground">
              Did it anyway? Mark it and the day counts.
            </p>
          ) : capacity > 1 ? (
            <p className="text-xs text-muted-foreground">
              Passes when all {capacity} times are done. One fail fails the day.
            </p>
          ) : null}
        </div>
        {hasMarks(day) ? (
          <TaskTextButton
            disabled={isDisabled}
            onClick={() => change({ status: "empty" })}
          >
            Clear
          </TaskTextButton>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 px-4 pb-4">
        {capacity > 1 ? (
          <div className="mr-auto flex items-center gap-4">
            <TaskTextButton
              disabled={isDisabled || completed >= capacity}
              onClick={() =>
                change({ status: "completed", count: completed + 1 })
              }
            >
              + Add one
            </TaskTextButton>
            {completed > 0 ? (
              <TaskTextButton
                disabled={isDisabled}
                onClick={() =>
                  change(
                    completed === 1
                      ? { status: "empty" }
                      : { status: "completed", count: completed - 1 },
                  )
                }
              >
                – Remove one
              </TaskTextButton>
            ) : null}
          </div>
        ) : null}
        <div
          role="group"
          aria-label="Mark today"
          className={segmentedGroupClassName}
        >
          <MarkButton
            active={state === "passed"}
            disabled={isDisabled}
            onClick={() => change({ status: "completed", count: capacity })}
          >
            <StateSwatch state="passed" />
            {capacity > 1 ? `Pass all ${capacity}` : "Pass"}
          </MarkButton>
          <MarkButton
            active={state === "skipped"}
            disabled={isDisabled}
            onClick={startSkip}
          >
            <StateSwatch state="skipped" />
            Skip…
          </MarkButton>
          <MarkButton
            active={state === "failed"}
            disabled={isDisabled}
            onClick={() => change({ status: "failed" })}
          >
            <StateSwatch state="failed" />
            Fail
          </MarkButton>
        </div>
      </div>
      {skipDialog}
    </>
  );
}

function MarkButton({ active, disabled, onClick, children }: MarkButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        segmentClassName,
        "whitespace-nowrap",
        active && activeSegmentClassName,
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

interface TodayMarksProps {
  counter: CounterDetail;
  day: CounterDay;
}

interface MarkButtonProps {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}
