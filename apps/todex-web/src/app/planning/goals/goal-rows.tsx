"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { GoalStatus } from "@repo/api/todex";
import type { DocSummary, Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { EmptyCard, EmptyState } from "@components/empty-state";
import { CalendarIcon, ChevronIcon, GoalIcon } from "@components/icons";
import { ButtonLink } from "@components/ui";
import { OpenMenu } from "@/components/shell";
import { todexClient } from "@lib/todex-client";

import { SpaceTile } from "../space-tile";
import { CollapsibleCard } from "../task-section.ui";
import {
  formatGoalDate,
  groupGoals,
  QUARTER_MONTHS,
  type GoalYear,
} from "./goal-periods";
import { GoalBar, GoalStatusGlyph, MetaDot } from "./goal.ui";
import { GOAL_STATUS_LABEL } from "./goal-status";
import { newGoalUrl } from "./new-goal-url";
import { useGoalYears } from "./use-goal-years";

/** Goals by year and quarter, with the years added by hand, then the ones without a year. */
export function GoalRows({
  goals,
  newGoalSpaceId,
  canCreate = true,
  showSpace = false,
}: GoalRowsProps) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const spacesQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const spaceById = new Map(
    (spacesQuery.data ?? []).map((space) => [space.id, space]),
  );
  const currentYear = new Date().getFullYear();
  const { goalYears, removeYear } = useGoalYears();
  const { years, backlog } = groupGoals(goals, goalYears);

  function toggle(key: string) {
    setClosed((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function row(goal: DocSummary) {
    return (
      <GoalRow
        key={goal.id}
        goal={goal}
        space={spaceById.get(goal.spaceId)}
        showSpace={showSpace}
        currentYear={currentYear}
      />
    );
  }

  function quarterRows({ year, quarters }: GoalYear) {
    return quarters.map(({ quarter, goals: planned }) => {
      const key = `${year}-${quarter ?? "any"}`;
      return (
        <QuarterGroup
          key={key}
          title={quarter ? `Q${quarter}` : "Any time"}
          hint={quarter ? QUARTER_MONTHS[quarter] : "No quarter set"}
          count={planned.length}
          open={!closed.has(key)}
          onToggle={() => toggle(key)}
        >
          {planned.map(row)}
        </QuarterGroup>
      );
    });
  }

  if (years.length === 0 && backlog.length === 0) {
    return (
      <EmptyCard
        icon={GoalIcon}
        title="No goals yet"
        text={
          canCreate
            ? "Write down what you want to reach, link tasks to it and follow the progress. Goals are grouped by year and quarter."
            : "Goals live in your Spaces. Open one to set a goal for it."
        }
      >
        {canCreate ? (
          <ButtonLink
            variant="primary"
            size="md"
            href={newGoalUrl({ spaceId: newGoalSpaceId })}
          >
            New goal
          </ButtonLink>
        ) : null}
      </EmptyCard>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {years.map((group) => (
        <CollapsibleCard
          key={group.year}
          title={String(group.year)}
          count={group.count}
          badge={
            group.year === currentYear ? (
              <span className="ml-3 rounded-full border border-[#55555b] px-2 py-[3px] text-[11.5px] leading-none">
                Current year
              </span>
            ) : null
          }
          aside={
            group.count > 0 ? (
              `${group.averageProgress}% average progress`
            ) : (
              <button
                type="button"
                className="rounded hover:text-foreground"
                onClick={() => removeYear(group.year)}
              >
                Remove year
              </button>
            )
          }
          open={!closed.has(String(group.year))}
          onToggle={() => toggle(String(group.year))}
        >
          {group.count > 0 ? (
            quarterRows(group)
          ) : (
            <EmptyState
              icon={CalendarIcon}
              title={`Nothing planned for ${group.year}`}
              text="Create a goal here, or set this year on one from the Backlog."
            >
              {canCreate ? (
                <ButtonLink
                  variant="secondary"
                  href={newGoalUrl({
                    spaceId: newGoalSpaceId,
                    year: group.year,
                  })}
                >
                  New goal in {group.year}
                </ButtonLink>
              ) : null}
            </EmptyState>
          )}
        </CollapsibleCard>
      ))}
      {backlog.length > 0 ? (
        <CollapsibleCard
          title="Backlog"
          count={backlog.length}
          aside="Pick a year to plan these"
          open={!closed.has("backlog")}
          onToggle={() => toggle("backlog")}
        >
          {backlog.map(row)}
        </CollapsibleCard>
      ) : null}
    </div>
  );
}

function QuarterGroup({
  title,
  hint,
  count,
  open,
  onToggle,
  children,
}: QuarterGroupProps) {
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2.5 border-t border-[#222226] px-4 text-left text-[13px] first:border-t-0 hover:bg-white/[0.02]"
        onClick={onToggle}
      >
        <ChevronIcon
          size={12}
          className={cn(
            "mx-0.5 text-muted-foreground transition-transform motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
        <span className="font-semibold">{title}</span>
        <span className="text-[12.5px] text-[#6f6f76]">{hint}</span>
        <span className="ml-auto text-xs tabular-nums text-[#6f6f76]">
          {count}
        </span>
      </button>
      {open ? children : null}
    </>
  );
}

function GoalRow({ goal, space, showSpace, currentYear }: GoalRowProps) {
  const href = `/planning/goals/${goal.id}`;
  const status = goal.goalStatus ?? GoalStatus.TODO;
  const tasks = goal.goalTasks;
  const percent = goal.progressPercent ?? 0;

  return (
    <OpenMenu
      target={{ href, label: goal.title, spaceColor: space?.color ?? null }}
    >
      <Link
        href={href}
        className="flex min-h-[58px] items-center gap-3 border-t border-[#222226] px-4 py-2 first:border-t-0 hover:bg-[#1c1c20]"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-[13.5px] font-medium">
            {goal.title}
          </span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs tabular-nums text-muted-foreground">
            {showSpace && space ? (
              <>
                <SpaceTile space={space} size={16} />
                <span className="truncate">{space.name}</span>
                <MetaDot />
              </>
            ) : null}
            <GoalStatusGlyph status={status} />
            {GOAL_STATUS_LABEL[status]}
            {goal.goalDeadline ? (
              <>
                <MetaDot />
                Due {formatGoalDate(goal.goalDeadline, currentYear)}
              </>
            ) : null}
            <MetaDot />
            {tasks && tasks.total > 0
              ? `${tasks.done} of ${tasks.total} tasks`
              : "No tasks yet"}
          </span>
        </span>
        {goal.goalYear === null ? (
          <span className="shrink-0 text-[12.5px] text-[#6f6f76]">
            Not scheduled
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-3">
            <GoalBar
              percent={percent}
              color={space?.color ?? "#a5a9b0"}
              className="hidden w-[120px] sm:block"
            />
            <span className="w-[38px] text-right text-[13px] tabular-nums">
              {percent}%
            </span>
          </span>
        )}
        <ChevronIcon size={12} className="shrink-0 text-[#6f6f76]" />
      </Link>
    </OpenMenu>
  );
}

interface QuarterGroupProps {
  title: string;
  hint: string | undefined;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

interface GoalRowProps {
  goal: DocSummary;
  space: Space | undefined;
  showSpace: boolean;
  currentYear: number;
}

interface GoalRowsProps {
  goals: DocSummary[];
  /** Where a goal made from an empty state goes; left out to pick it there. */
  newGoalSpaceId?: string;
  /** Off for Inbox, which has no goals of its own. */
  canCreate?: boolean;
  showSpace?: boolean;
}
