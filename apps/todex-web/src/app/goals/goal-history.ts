import type { GoalActivity, GoalStatus } from "@repo/api/todex";

import { formatGoalDate } from "./goal-periods";
import { GOAL_STATUS_LABEL } from "./goal-status";

export function goalHistoryLine(
  entry: Exclude<GoalActivity, { kind: "comment" }>,
  currentYear: number,
): string {
  if (entry.kind === "created") return "Goal created";
  const { from, to } = entry;
  if (entry.kind === "status")
    return `Status changed: ${statusLabel(from)} → ${statusLabel(to)}`;
  if (entry.kind === "when")
    return `When changed: ${from ?? "Backlog"} → ${to ?? "Backlog"}`;
  if (to === null) return "Due date removed";
  return from === null
    ? `Due date set to ${formatGoalDate(to, currentYear)}`
    : `Due date changed: ${formatGoalDate(from, currentYear)} → ${formatGoalDate(to, currentYear)}`;
}

function statusLabel(status: string | null) {
  return GOAL_STATUS_LABEL[status as GoalStatus] ?? "None";
}
