import type { CSSProperties, ReactNode } from "react";
import { GoalStatus, TaskPriority } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { PRIORITY_DOT } from "../planning/task-board.ui";
import { PRIORITY_LABEL } from "../planning/task-helpers";
import { GOAL_STATUS_LABEL, GOAL_STATUS_TONE } from "./goal-status";

/** Four pixels of progress in the Space color. */
export function GoalBar({ percent, color, className }: GoalBarProps) {
  return (
    <span
      className={cn(
        "block h-1 overflow-hidden rounded-sm bg-[#262629]",
        className,
      )}
    >
      <span
        className="block h-full w-[var(--goal-width)] rounded-sm bg-[var(--goal-color)]"
        style={
          {
            "--goal-width": `${percent}%`,
            "--goal-color": color,
          } as CSSProperties
        }
      />
    </span>
  );
}

export function GoalStatusGlyph({ status }: { status: GoalStatus }) {
  return (
    <svg
      aria-hidden
      width={14}
      height={14}
      viewBox="0 0 14 14"
      fill="none"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", GOAL_STATUS_TONE[status])}
    >
      {STATUS_GLYPH[status]}
    </svg>
  );
}

export function GoalStatusPill({ status }: { status: GoalStatus }) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[color-mix(in_srgb,var(--goal-tone)_20%,transparent)] px-2.5 text-xs font-medium text-[color-mix(in_srgb,var(--goal-tone)_70%,white)]",
        GOAL_STATUS_TONE[status],
      )}
    >
      <span
        aria-hidden
        className="size-2 rounded-full bg-[color:var(--goal-tone)]"
      />
      {GOAL_STATUS_LABEL[status]}
    </span>
  );
}

export function GoalPriorityLabel({ priority }: GoalPriorityLabelProps) {
  const shown = priority ?? TaskPriority.MEDIUM;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span
        aria-hidden
        className={cn("size-2 rounded-full", PRIORITY_DOT[shown])}
      />
      {PRIORITY_LABEL[shown]}
    </span>
  );
}

export function MetaDot() {
  return (
    <span aria-hidden className="text-[#4a4a50]">
      ·
    </span>
  );
}

const STATUS_GLYPH: Record<GoalStatus, ReactNode> = {
  [GoalStatus.TODO]: <circle cx="7" cy="7" r="5.5" stroke="var(--goal-tone)" />,
  [GoalStatus.ACTIVE]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="var(--goal-tone)" />
      <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill="var(--goal-tone)" />
    </>
  ),
  [GoalStatus.PAUSED]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="var(--goal-tone)" />
      <path
        d="M5.6 4.8v4.4M8.4 4.8v4.4"
        stroke="var(--goal-tone)"
        strokeWidth="1.5"
      />
    </>
  ),
  [GoalStatus.WONT_DO]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="var(--goal-tone)" />
      <path d="M4.6 7h4.8" stroke="var(--goal-tone)" />
    </>
  ),
  [GoalStatus.DONE]: (
    <>
      <circle cx="7" cy="7" r="6.3" fill="var(--goal-tone)" />
      <path d="M4.3 7.2l1.8 1.8 3.6-3.8" stroke="#080808" />
    </>
  ),
};

interface GoalPriorityLabelProps {
  /** Null in the type only; every goal has one. */
  priority: TaskPriority | null;
}

interface GoalBarProps {
  percent: number;
  color: string;
  className?: string;
}
