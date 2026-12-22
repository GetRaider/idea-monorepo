import Link from "next/link";
import { GoalStatus } from "@repo/api/todex";
import type { DocSummary } from "@repo/api/todex";

import { OpenMenu } from "@/components/shell";

export function GoalRows({
  goals,
  emptyLabel,
}: {
  goals: DocSummary[];
  emptyLabel: string;
}) {
  if (goals.length === 0) {
    return (
      <p className="px-2 py-2 text-sm text-muted-foreground">{emptyLabel}</p>
    );
  }

  return (
    <ul className="flex flex-col">
      {sortGoals(goals).map((goal) => (
        <li key={goal.id}>
          <OpenMenu
            target={{
              href: `/planning/goals/${goal.id}`,
              label: goal.title,
              spaceColor: null,
            }}
          >
            <Link
              href={`/planning/goals/${goal.id}`}
              className="flex items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-surface"
            >
              <span className="min-w-0 flex-1 truncate">{goal.title}</span>
              <span className="w-16 shrink-0 text-muted-foreground">
                {GOAL_STATUS_LABEL[goal.goalStatus ?? GoalStatus.ACTIVE]}
              </span>
              <span className="w-24 shrink-0 text-muted-foreground">
                {goal.goalDeadline ?? "—"}
              </span>
              <span className="w-12 shrink-0 text-right tabular-nums text-muted-foreground">
                {goal.progressPercent ?? 0}%
              </span>
            </Link>
          </OpenMenu>
        </li>
      ))}
    </ul>
  );
}

function sortGoals(goals: DocSummary[]) {
  return [...goals].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
}

const GOAL_STATUS_LABEL: Record<GoalStatus, string> = {
  [GoalStatus.ACTIVE]: "Active",
  [GoalStatus.PAUSED]: "Paused",
  [GoalStatus.DONE]: "Done",
};
