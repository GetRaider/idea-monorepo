import { GoalStatus } from "@repo/api/todex";
import type { DocSummary } from "@repo/api/todex";

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  [GoalStatus.WANT]: "Want To Do",
  [GoalStatus.TODO]: "To Do",
  [GoalStatus.ACTIVE]: "In Progress",
  [GoalStatus.PAUSED]: "Postponed",
  [GoalStatus.DONE]: "Achieved",
};

/** Sets `--goal-tone` for the glyph, pill, column and card of a status. */
export const GOAL_STATUS_TONE: Record<GoalStatus, string> = {
  [GoalStatus.WANT]: "[--goal-tone:#c3a6ff]",
  [GoalStatus.TODO]: "[--goal-tone:#a5a9b0]",
  [GoalStatus.ACTIVE]: "[--goal-tone:#6eaaf5]",
  [GoalStatus.PAUSED]: "[--goal-tone:#f0a35e]",
  [GoalStatus.DONE]: "[--goal-tone:#8fe0a8]",
};

/** Every status with its goals, in the order a goal goes through them. */
export function goalsByStatus(goals: readonly DocSummary[]) {
  return Object.values(GoalStatus).map((status) => ({
    status,
    goals: goals.filter(
      (goal) => (goal.goalStatus ?? GoalStatus.TODO) === status,
    ),
  }));
}
