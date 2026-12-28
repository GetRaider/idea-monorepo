import { addDaysToDate } from "@repo/api/todex";
import type {
  Counter,
  CounterDay,
  CounterOccurrence,
  CounterRule,
} from "@repo/api/todex";

import type {
  CounterDayRow,
  CounterOccurrenceRow,
  CounterRow,
} from "../../db/schema";
import { calendarDays, countStatus, streaks, totalDays } from "./counter-days";
import {
  isSameSchedule,
  isScheduled,
  localDate,
  nextScheduledDate,
} from "./counter-schedule";

/**
 * Puts a rule in force from a date. A new schedule counts its interval from
 * that date; a new target alone keeps the old rhythm.
 */
export function applyRule(
  counter: CounterRow,
  rule: CounterRule,
  from: string,
): CounterRow {
  const isNewSchedule = !isSameSchedule(counter.schedule, rule.schedule);
  return {
    ...counter,
    schedule: rule.schedule,
    target: rule.target,
    anchorDate: isNewSchedule ? from : counter.anchorDate,
    pendingChange: null,
    pendingChangeEffectiveDate: null,
  };
}

/**
 * The target of each date, or null when the Counter does not track it. A saved
 * day keeps its own target; any other date follows the schedule.
 */
export function targetResolver(
  counter: CounterRow,
  days: readonly CounterDayRow[],
  today: string,
): (date: string) => number | null {
  const saved = new Map(days.map((day) => [day.localDate, day.target]));
  return (date) => {
    const target = saved.get(date);
    if (target !== undefined) return target;
    if (counter.status !== "active") return null;
    const rule = ruleOn(counter, date, today);
    return isScheduled(rule.schedule, rule.anchorDate, date)
      ? rule.target
      : null;
  };
}

/** The target in force on a date, scheduled or not. */
export function ruleTargetOn(
  counter: CounterRow,
  date: string,
  today: string,
): number {
  return ruleOn(counter, date, today).target;
}

export function toCounterOccurrence(
  counter: CounterRow,
  row: OccurrenceWithTask,
): CounterOccurrence {
  return {
    id: row.id,
    date: row.localDate,
    status: row.status,
    source: row.source,
    skipReason: row.skipReason,
    taskId: row.taskId,
    taskSummary: row.taskSummary,
    deletable: counter.status === "active" && row.source !== "system",
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCounter(
  input: CounterData & {
    spaceIds: string[];
    until?: string;
  },
): Counter {
  const { counter, occurrences, days } = input;
  const today = localDate(input.now, counter.timeZone);
  const isActive = counter.status === "active";
  const targetOn = targetResolver(counter, days, today);
  const todayTarget = isActive ? targetOn(today) : null;
  const todaysEntries = occurrences.filter((entry) => entry.date === today);
  const progress =
    todayTarget === null
      ? null
      : {
          completed: countStatus(todaysEntries, "completed"),
          target: todayTarget,
        };
  const tomorrow = addDaysToDate(today, 1);
  const upcoming = ruleOn(counter, tomorrow, today);
  const streak = streaks({
    days: days
      .filter((day) => day.localDate < today)
      .map((day) => ({
        date: day.localDate,
        outcome: day.outcome,
        skipped: day.skipped,
      })),
    today: progress && {
      ...progress,
      hasFail: countStatus(todaysEntries, "failed") > 0,
    },
    createdOn: localDate(counter.createdAt, counter.timeZone),
    isScheduledOn: (date) =>
      isScheduled(counter.schedule, counter.anchorDate, date),
  });
  const until = input.until ?? today;
  return {
    id: counter.id,
    name: counter.name,
    sectionId: counter.sectionId,
    color: counter.color,
    spaceIds: input.spaceIds,
    countsAnyTask: input.spaceIds.length > 0 && counter.countsAnyTask,
    position: counter.position,
    schedule: counter.schedule,
    target: counter.target,
    timeZone: counter.timeZone,
    showInToday: counter.showInToday,
    status: counter.status,
    today,
    progress: {
      today: progress,
      nextDate: isActive
        ? nextScheduledDate(upcoming.schedule, upcoming.anchorDate, today)
        : null,
    },
    pendingChange: counter.pendingChange
      ? {
          ...counter.pendingChange,
          // The stored date, not an assumption about tomorrow.
          effectiveDate: counter.pendingChangeEffectiveDate ?? tomorrow,
        }
      : null,
    stats: {
      // A day marked ahead counts once it comes.
      totalDays: totalDays(
        occurrences.filter((entry) => entry.date <= today),
        targetOn,
      ),
      streak: streak.current,
      bestStreak: streak.best,
    },
    week: calendarDays({
      from: addDaysToDate(until, -6),
      until,
      isActive,
      targetOn,
      ruleTargetOn: (date) => ruleTargetOn(counter, date, today),
      entries: occurrences,
    }),
  };
}

/** Every day of a month (YYYY-MM), by default the one today is in. */
export function toCounterMonth(
  { counter, occurrences, days, now }: CounterData,
  month?: string,
): CounterDay[] {
  const today = localDate(now, counter.timeZone);
  const [year, monthNumber] = (month ?? today.slice(0, 7))
    .split("-")
    .map(Number) as [number, number];
  return calendarDays({
    from: utcDate(year, monthNumber - 1, 1),
    until: utcDate(year, monthNumber, 0),
    isActive: counter.status === "active",
    targetOn: targetResolver(counter, days, today),
    ruleTargetOn: (date) => ruleTargetOn(counter, date, today),
    entries: occurrences,
  });
}

function utcDate(year: number, monthIndex: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

/** A waiting change already decides the days from its effective date on. */
function ruleOn(counter: CounterRow, date: string, today: string): CounterRow {
  if (!counter.pendingChange) return counter;
  const effective =
    counter.pendingChangeEffectiveDate ?? addDaysToDate(today, 1);
  if (date < effective) return counter;
  return applyRule(counter, counter.pendingChange, effective);
}

export type OccurrenceWithTask = CounterOccurrenceRow & {
  taskSummary: string | null;
};

interface CounterData {
  counter: CounterRow;
  occurrences: readonly CounterOccurrence[];
  days: readonly CounterDayRow[];
  now: Date;
}
