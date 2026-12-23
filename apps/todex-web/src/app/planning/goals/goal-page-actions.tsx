"use client";

import type { DocSummary } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import { CalendarIcon } from "@components/icons";
import { NewButton } from "@components/new-button";
import { Button, DropdownMenuContent, DropdownMenuItem } from "@components/ui";

import { addableYears, groupGoals } from "./goal-periods";
import { useCreateGoal } from "./use-create-goal";
import { useGoalYears } from "./use-goal-years";

/** New year and New goal, for the header of a goals page. */
export function GoalPageActions({ goals, spaceId }: GoalPageActionsProps) {
  const createGoal = useCreateGoal();
  const { goalYears, addYear, isLoaded, isSaving } = useGoalYears();
  const currentYear = new Date().getFullYear();
  const shownYears = groupGoals(goals, goalYears).years.map(({ year }) => year);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" disabled={isSaving}>
            <CalendarIcon size={16} />
            New year
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" title="Add a year" className="w-48">
          {addableYears(currentYear, shownYears).map((year) => (
            <DropdownMenuItem
              key={year}
              disabled={!isLoaded}
              className="tabular-nums"
              onSelect={() => addYear(year)}
            >
              {year}
              {year === currentYear ? (
                <span className="ml-auto text-xs text-muted-foreground">
                  Current year
                </span>
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <NewButton
        onClick={() => createGoal.mutate({ spaceId })}
        loading={createGoal.isPending}
      >
        New goal
      </NewButton>
    </>
  );
}

interface GoalPageActionsProps {
  goals: readonly DocSummary[];
  /** Where a new goal goes. */
  spaceId: string | undefined;
}
