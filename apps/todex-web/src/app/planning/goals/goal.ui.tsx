import type { CSSProperties, ReactNode } from "react";
import { GoalStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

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
      className="shrink-0"
    >
      {STATUS_GLYPH[status]}
    </svg>
  );
}

export function MetaDot() {
  return (
    <span aria-hidden className="text-[#4a4a50]">
      ·
    </span>
  );
}

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  [GoalStatus.TODO]: "To Do",
  [GoalStatus.ACTIVE]: "In Progress",
  [GoalStatus.PAUSED]: "Postponed",
  [GoalStatus.DONE]: "Achieved",
};

const STATUS_GLYPH: Record<GoalStatus, ReactNode> = {
  [GoalStatus.TODO]: <circle cx="7" cy="7" r="5.5" stroke="#8a8a92" />,
  [GoalStatus.ACTIVE]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="#ffd60a" />
      <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill="#ffd60a" />
    </>
  ),
  [GoalStatus.PAUSED]: (
    <>
      <circle cx="7" cy="7" r="5.5" stroke="#8fb5e8" />
      <path d="M5.6 4.8v4.4M8.4 4.8v4.4" stroke="#8fb5e8" strokeWidth="1.5" />
    </>
  ),
  [GoalStatus.DONE]: (
    <>
      <circle cx="7" cy="7" r="6.3" fill="#8fe0a8" />
      <path d="M4.3 7.2l1.8 1.8 3.6-3.8" stroke="#080808" />
    </>
  ),
};

interface GoalBarProps {
  percent: number;
  color: string;
  className?: string;
}
