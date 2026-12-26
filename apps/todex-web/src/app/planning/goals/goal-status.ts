import { GoalStatus } from "@repo/api/todex";

export const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  [GoalStatus.TODO]: "To Do",
  [GoalStatus.ACTIVE]: "In Progress",
  [GoalStatus.PAUSED]: "Postponed",
  [GoalStatus.DONE]: "Achieved",
};
