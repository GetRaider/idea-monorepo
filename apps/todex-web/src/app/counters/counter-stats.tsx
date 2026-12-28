import type { Counter } from "@repo/api/todex";

import {
  highlightedCardClassName,
  TaskCard,
} from "../planning/task-section.ui";
import { countLabel, weekSummary } from "./counter-helpers";

/** This week, the streak and the fails of one Counter. */
export function CounterStats({ counter }: { counter: Counter }) {
  const week = weekSummary(counter);
  const { streak, bestStreak, totalDays } = counter.stats;

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Stat
        label="This week"
        value={`${week.passed}/${week.scheduled}`}
        note={week.left > 0 ? `${week.left} to go` : "Nothing left to do"}
      />
      <Stat
        label="Streak"
        value={countLabel(streak, "day")}
        note={`Best: ${countLabel(bestStreak, "day")} · ${totalDays} in total`}
      />
      <Stat
        label="Failed"
        value={String(week.failed)}
        note={week.failed === 1 ? "day this week" : "days this week"}
        isHighlighted={week.failed > 0}
      />
    </div>
  );
}

function Stat({ label, value, note, isHighlighted = false }: StatProps) {
  return (
    <TaskCard
      label={label}
      header={
        <h2 className="text-[13px] font-normal text-muted-foreground">
          {label}
        </h2>
      }
      contentClassName={isHighlighted ? highlightedCardClassName : undefined}
    >
      <p className="flex flex-col gap-1 px-4 py-3.5">
        <span className="text-[22px] font-bold leading-[1.1] tabular-nums">
          {value}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {note}
        </span>
      </p>
    </TaskCard>
  );
}

interface StatProps {
  label: string;
  value: string;
  note: string;
  isHighlighted?: boolean;
}
