import { goalPeriodName } from "@repo/api/todex";
import type { GoalChange, GoalDocBody } from "@repo/api/todex";

/** The history lines a goal update leaves: when it is planned, its deadline, its status. */
export function goalChanges(
  before: GoalDocBody,
  after: GoalDocBody,
): Pick<GoalChange, "kind" | "from" | "to">[] {
  const changes = [
    {
      kind: "when" as const,
      from: goalPeriodName(before.year, before.quarter),
      to: goalPeriodName(after.year, after.quarter),
    },
    {
      kind: "deadline" as const,
      from: before.deadline,
      to: after.deadline,
    },
    { kind: "status" as const, from: before.status, to: after.status },
  ];
  return changes.filter((change) => change.from !== change.to);
}
