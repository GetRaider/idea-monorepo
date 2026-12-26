"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DocType } from "@repo/api/todex";

import { ButtonLink } from "@components/ui";
import { GoalIcon } from "@components/icons";
import { EmptyState } from "@components/empty-state";
import { OpenMenu } from "@components/shell";
import { todexClient } from "@lib/todex-client";

import { GoalBar } from "../planning/goals/goal.ui";
import { SpaceTile } from "../planning/space-tile";
import { TaskCard, TaskLineNote } from "../planning/task-section.ui";
import { useTasks } from "../planning/tasks-provider";
import { goalsInWork } from "./overview-day";
import { OverviewCardHeader } from "./overview.ui";

export function OverviewGoals({ currentYear }: { currentYear: number }) {
  const {
    state: { boards },
  } = useTasks();
  const docsQuery = useQuery({
    queryKey: ["docs"],
    queryFn: () => todexClient.docs.list(),
  });
  const goals = goalsInWork(
    (docsQuery.data ?? []).filter((doc) => doc.type === DocType.GOAL),
    currentYear,
  );

  return (
    <TaskCard
      label="Goals"
      header={
        <OverviewCardHeader
          icon={GoalIcon}
          title="Goals"
          count={docsQuery.data ? goals.length : null}
          href="/planning/goals"
          linkLabel="All goals"
        />
      }
    >
      {docsQuery.isPending ? (
        <TaskLineNote>Loading…</TaskLineNote>
      ) : docsQuery.isError ? (
        <TaskLineNote>Could not load goals.</TaskLineNote>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={GoalIcon}
          title="No goals in work"
          text="Goals planned for this year or the next show their progress here."
        >
          <ButtonLink href="/planning/goals" variant="secondary">
            Open Goals
          </ButtonLink>
        </EmptyState>
      ) : (
        goals.map((goal) => {
          const space = boards.find((item) => item.id === goal.spaceId);
          const percent = goal.progressPercent ?? 0;
          const href = `/planning/goals/${goal.id}`;
          return (
            <OpenMenu
              key={goal.id}
              target={{
                href,
                label: goal.title,
                spaceColor: space?.color ?? null,
              }}
            >
              <Link
                href={href}
                className="flex min-h-[46px] items-center gap-3 border-t border-[#222226] px-4 text-[13.5px] first:border-t-0 hover:bg-[#1c1c20]"
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {goal.title}
                </span>
                <span className="flex w-[130px] min-w-0 shrink-0 items-center gap-2 text-[12.5px] text-muted-foreground">
                  <SpaceTile space={space} size={18} />
                  <span className="truncate">{space?.name}</span>
                </span>
                <GoalBar
                  percent={percent}
                  color={space?.color ?? "#a5a9b0"}
                  className="w-14 shrink-0"
                />
                <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {percent}%
                </span>
              </Link>
            </OpenMenu>
          );
        })
      )}
    </TaskCard>
  );
}
