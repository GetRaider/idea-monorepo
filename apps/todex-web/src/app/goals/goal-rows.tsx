"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DocSummary } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { EmptyCard, EmptyState } from "@components/empty-state";
import { CalendarIcon, ChevronIcon, GoalIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
import { ButtonLink } from "@components/ui";
import { todexClient } from "@lib/todex-client";

import { CollapsibleCard } from "../planning/task-section.ui";
import { GoalBoard } from "./goal-board";
import { groupGoals, QUARTER_MONTHS, type GoalYear } from "./goal-periods";
import { GoalTable, GoalTableRows } from "./goal-table";
import { newGoalUrl } from "./new-goal-url";
import { useGoalViews } from "./use-goal-views";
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
  const { viewOf, setView } = useGoalViews(newGoalSpaceId ?? "all");
  const { years, backlog } = groupGoals(goals, goalYears);

  function toggle(key: string) {
    setClosed((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  function rows(planned: DocSummary[]) {
    return (
      <GoalTableRows
        goals={planned}
        spaceById={spaceById}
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
          {rows(planned)}
        </QuarterGroup>
      );
    });
  }

  function board(planned: DocSummary[], year?: number) {
    return (
      <GoalBoard
        goals={planned}
        spaceById={spaceById}
        showSpace={showSpace}
        currentYear={currentYear}
        newGoal={canCreate ? { spaceId: newGoalSpaceId, year } : null}
      />
    );
  }

  function viewSwitch(section: string) {
    if (closed.has(section)) return null;
    return (
      <SegmentedControl
        label={`View of ${section === BACKLOG ? "Backlog" : section}`}
        value={viewOf(section)}
        options={VIEW_OPTIONS}
        onChange={(view) => setView(section, view)}
      />
    );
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
            <span className="flex items-center gap-4">
              {group.count > 0 ? (
                `${group.averageProgress}% average progress`
              ) : (
                <button
                  type="button"
                  className="rounded hover:text-foreground"
                  onClick={() => removeYear(group.year)}
                >
                  Remove year
                </button>
              )}
              {viewSwitch(String(group.year))}
            </span>
          }
          open={!closed.has(String(group.year))}
          onToggle={() => toggle(String(group.year))}
        >
          {viewOf(String(group.year)) === "board" ? (
            board(
              group.quarters.flatMap((quarter) => quarter.goals),
              group.year,
            )
          ) : group.count > 0 ? (
            <GoalTable showSpace={showSpace}>{quarterRows(group)}</GoalTable>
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
          aside={
            <span className="flex items-center gap-4">
              Pick a year to plan these
              {viewSwitch(BACKLOG)}
            </span>
          }
          open={!closed.has(BACKLOG)}
          onToggle={() => toggle(BACKLOG)}
        >
          {viewOf(BACKLOG) === "board" ? (
            board(backlog)
          ) : (
            <GoalTable showSpace={showSpace}>{rows(backlog)}</GoalTable>
          )}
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

const BACKLOG = "backlog";

const VIEW_OPTIONS = [
  { value: "table" as const, label: "Table" },
  { value: "board" as const, label: "Board" },
];

interface QuarterGroupProps {
  title: string;
  hint: string | undefined;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

interface GoalRowsProps {
  goals: DocSummary[];
  /** Where a goal made from an empty state goes; left out to pick it there. */
  newGoalSpaceId?: string;
  /** Off for Inbox, which has no goals of its own. */
  canCreate?: boolean;
  showSpace?: boolean;
}
