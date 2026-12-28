import { goalPeriodName, goalPeriodOf } from "@repo/api/todex";
import type { DocSummary } from "@repo/api/todex";

/** Goals under the year and quarter they are planned for, earliest first. `goalYears` show even when empty. */
export function groupGoals(
  goals: readonly DocSummary[],
  goalYears: readonly number[] = [],
): GoalGroups {
  const sorted = goals.toSorted(compareGoals);
  const years = [
    ...new Set([
      ...goalYears,
      ...sorted.flatMap((goal) => (goal.goalYear ? goal.goalYear : [])),
    ]),
  ].sort((left, right) => left - right);
  return {
    years: years.map((year) => {
      const planned = sorted.filter((goal) => goal.goalYear === year);
      return {
        year,
        count: planned.length,
        averageProgress: averageProgress(planned),
        quarters: QUARTERS.map((quarter) => ({
          quarter,
          goals: planned.filter((goal) => goal.goalQuarter === quarter),
        })).filter((group) => group.goals.length > 0),
      };
    }),
    backlog: sorted.filter((goal) => goal.goalYear === null),
  };
}

/** "31 Mar 2027", without the year while it is the current one. */
export function formatGoalDate(date: string, currentYear: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  return day.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(day.getUTCFullYear() === currentYear ? {} : { year: "numeric" }),
  });
}

export function goalPeriodLabel(year: number | null, quarter: number | null) {
  return goalPeriodName(year, quarter) ?? "Backlog";
}

/** What picking a due date changes; clearing it leaves the period as it is. */
export function dueDatePeriod(deadline: string) {
  return deadline
    ? { deadline, ...goalPeriodOf(deadline) }
    : { deadline: null };
}

/** This year and the next two, and the goal's own year when it is another. */
export function yearChoices(currentYear: number, year: number | null) {
  const years = [currentYear, currentYear + 1, currentYear + 2];
  if (year !== null && !years.includes(year)) years.push(year);
  return years.sort((left, right) => left - right);
}

/** Years that can be added to the page: last year and the next five, without the shown ones. */
export function addableYears(currentYear: number, shown: readonly number[]) {
  return Array.from(
    { length: 7 },
    (_, index) => currentYear - 1 + index,
  ).filter((year) => !shown.includes(year));
}

function averageProgress(goals: readonly DocSummary[]): number {
  const total = goals.reduce(
    (sum, goal) => sum + (goal.progressPercent ?? 0),
    0,
  );
  return goals.length === 0 ? 0 : Math.round(total / goals.length);
}

function compareGoals(left: DocSummary, right: DocSummary): number {
  if (left.goalDeadline !== right.goalDeadline) {
    if (left.goalDeadline === null) return 1;
    if (right.goalDeadline === null) return -1;
    return left.goalDeadline.localeCompare(right.goalDeadline);
  }
  return left.createdAt.localeCompare(right.createdAt);
}

/** A year's goals without a quarter come last. */
const QUARTERS = [1, 2, 3, 4, null] as const;

export const QUARTER_MONTHS: Record<number, string> = {
  1: "Jan – Mar",
  2: "Apr – Jun",
  3: "Jul – Sep",
  4: "Oct – Dec",
};

export interface GoalYear {
  year: number;
  count: number;
  averageProgress: number;
  quarters: { quarter: number | null; goals: DocSummary[] }[];
}

interface GoalGroups {
  years: GoalYear[];
  backlog: DocSummary[];
}
