"use client";

import type { DocSummary } from "@repo/api/todex";
import { DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import { CalendarIcon, NewIcon } from "@components/icons";
import {
  Button,
  ButtonLink,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";

import { addableYears, groupGoals } from "./goal-periods";
import { newGoalUrl } from "./new-goal-url";
import { useGoalYears } from "./use-goal-years";

/** New year and New goal, for the header of a goals page. */
export function GoalPageActions({
  goals,
  spaceId,
  canCreate = true,
}: GoalPageActionsProps) {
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
      {canCreate ? (
        <ButtonLink variant="primary" size="md" href={newGoalUrl({ spaceId })}>
          <NewIcon size={16} />
          New goal
        </ButtonLink>
      ) : null}
    </>
  );
}

interface GoalPageActionsProps {
  goals: readonly DocSummary[];
  /** The Space whose goals these are; left out on the page with all goals. */
  spaceId?: string;
  /** Off for Inbox, which has no goals of its own. */
  canCreate?: boolean;
}
