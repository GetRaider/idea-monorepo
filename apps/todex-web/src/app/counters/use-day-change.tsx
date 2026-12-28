"use client";

import { useState, type ReactNode } from "react";
import type { Counter, SetCounterDayBody } from "@repo/api/todex";

import { SkipDialog } from "./skip-dialog";
import { useCounterActions } from "./use-counters";

/** Marks one day of a Counter; skipping asks for a reason first. */
export function useDayChange(counter: Counter, date: string): DayChange {
  const { setDay, isPending } = useCounterActions(counter.id);
  const [isSkipping, setIsSkipping] = useState(false);

  return {
    isPending,
    change: (next) => setDay.mutate({ date, change: next }),
    startSkip: () => setIsSkipping(true),
    skipDialog: isSkipping ? (
      <SkipDialog
        counterName={counter.name}
        date={date}
        isPending={setDay.isPending}
        onClose={() => setIsSkipping(false)}
        onSkip={(skipReason) =>
          setDay.mutate(
            { date, change: { status: "skipped", skipReason } },
            { onSuccess: () => setIsSkipping(false) },
          )
        }
      />
    ) : null,
  };
}

interface DayChange {
  isPending: boolean;
  change: (next: SetCounterDayBody) => void;
  startSkip: () => void;
  /** Rendered by the caller, outside of any menu. */
  skipDialog: ReactNode;
}
