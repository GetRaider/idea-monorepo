import type { GoalStatus } from "@repo/api/todex";

/** The page where a goal is filled in before it exists. */
export function newGoalUrl({
  spaceId,
  year,
  status,
}: NewGoalTarget = {}): string {
  const query = new URLSearchParams();
  if (spaceId) query.set("space", spaceId);
  if (year) query.set("year", String(year));
  if (status) query.set("status", status);
  const search = query.toString();
  return `/planning/goals/new${search ? `?${search}` : ""}`;
}

interface NewGoalTarget {
  /** Left out where the goal's Space is still to be picked. */
  spaceId?: string;
  year?: number;
  status?: GoalStatus;
}
