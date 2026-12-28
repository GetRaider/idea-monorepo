"use client";

import { useState } from "react";

import type { CounterDetail, CounterOccurrence } from "@repo/api/todex";

import { Button } from "@components/ui";
import { CloseIcon } from "@components/icons";

import { TaskCard, TaskTextButton } from "../planning/task-section.ui";
import { formatLocalDate, type DayState } from "./counter-helpers";
import { DAY_STATE_LABEL, StateSwatch } from "./day-mark";
import { useCounterActions } from "./use-counters";

const PREVIEW_COUNT = 10;

export function CounterHistory({ counter }: { counter: CounterDetail }) {
  const { remove } = useCounterActions(counter.id);
  const [showsAll, setShowsAll] = useState(false);
  const { history } = counter;
  const shown = showsAll ? history : history.slice(0, PREVIEW_COUNT);

  return (
    <TaskCard
      title="History"
      header={
        history.length > PREVIEW_COUNT ? (
          <TaskTextButton
            className="ml-auto"
            aria-expanded={showsAll}
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll ? "Show fewer" : `Show all ${history.length}`}
          </TaskTextButton>
        ) : null
      }
    >
      {history.length === 0 ? (
        <p className="px-4 py-3.5 text-[13px] text-muted-foreground">
          Nothing marked yet
        </p>
      ) : (
        <ul className="divide-y divide-[#222226]">
          {shown.map((occurrence) => {
            const state = OCCURRENCE_STATE[occurrence.status];
            const date = formatLocalDate(occurrence.date);
            return (
              <li
                key={occurrence.id}
                className="flex min-h-14 items-center gap-3 px-4 py-2 text-[13px]"
              >
                <StateSwatch
                  state={state}
                  className="size-7 rounded-lg text-xs"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-medium">{date}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {occurrenceNote(occurrence)}
                  </span>
                </div>
                <span className="text-[12.5px] text-muted-foreground">
                  {DAY_STATE_LABEL[state]}
                </span>
                {occurrence.deletable ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 text-muted-foreground"
                    aria-label={`Remove ${DAY_STATE_LABEL[state].toLowerCase()} entry of ${date}`}
                    loading={
                      remove.isPending && remove.variables === occurrence.id
                    }
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(occurrence.id)}
                  >
                    <CloseIcon size={14} />
                  </Button>
                ) : (
                  <span aria-hidden className="size-7" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </TaskCard>
  );
}

function occurrenceNote(occurrence: CounterOccurrence): string {
  if (occurrence.skipReason) return occurrence.skipReason;
  if (occurrence.source === "task") {
    return `Task: ${occurrence.taskSummary ?? "no longer linked"}`;
  }
  if (occurrence.source === "system") return "Not done";
  return "Marked by hand";
}

const OCCURRENCE_STATE: Record<CounterOccurrence["status"], DayState> = {
  completed: "passed",
  skipped: "skipped",
  failed: "failed",
};
