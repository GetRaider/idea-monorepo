import { GoalStatus, TaskStatus } from "@repo/api/todex";
import type {
  CalendarEvent,
  DocSummary,
  Space,
  SpaceDistribution,
  Task,
  TaskCalendarPreview,
} from "@repo/api/todex";

import { eventBlocks } from "../calendar/calendar-blocks";
import { nextEvent } from "../calendar/next-event";
import { groupGoals } from "../planning/goals/goal-periods";
import {
  activeScheduleSlots,
  isMidnightSchedule,
} from "../planning/task-helpers";

/** The tasks of one day by Space, next to the time each Space has on that weekday. */
export function planDay({
  tasks,
  upcoming,
  spaces,
  distribution,
  weekday,
}: PlanDayInput): DayPlan {
  const allocated = new Map(
    distribution.map((item) => [
      item.spaceId,
      item.allocations.find((allocation) => allocation.weekday === weekday)
        ?.minutes ?? 0,
    ]),
  );
  const groups = spaces
    .toSorted((left, right) => Number(left.isInbox) - Number(right.isInbox))
    .map((space) => {
      const planned = tasks
        .filter((task) => task.spaceId === space.id)
        .sort((left, right) => scheduleTime(left) - scheduleTime(right));
      const repeats = upcoming.filter((repeat) => repeat.spaceId === space.id);
      return {
        space,
        tasks: planned,
        upcoming: repeats,
        plannedMinutes: sum(
          [...planned, ...repeats].map((item) => item.estimation),
        ),
        allocatedMinutes: allocated.get(space.id) ?? 0,
      };
    })
    .filter((group) => group.tasks.length + group.upcoming.length > 0);
  return {
    groups,
    plannedMinutes: sum(groups.map((group) => group.plannedMinutes)),
    allocatedMinutes: sum([...allocated.values()]),
  };
}

export function plannedTasks(tasks: Task[]): Task[] {
  return tasks.filter((task) => task.status !== TaskStatus.CANCELLED);
}

/** The next event or scheduled task after `now`; all-day ones have no time to show. */
export function nextBlock({
  tasks,
  ...eventInput
}: NextBlockInput): NextBlock | null {
  const { now, until } = eventInput;
  const event = nextEvent(eventInput);
  const [next] = [...(event ? [event] : []), ...scheduledTasks(tasks)]
    .filter(({ start }) => start > now && start < until)
    .sort((left, right) => left.start.getTime() - right.start.getTime());
  return next ? { title: next.title, start: next.start } : null;
}

/** Events and scheduled tasks that started after `from`, up to and including `now`. */
export function blocksStartedBetween({
  tasks,
  events,
  spaces,
  from,
  now,
  timeZone,
}: StartedBlocksInput): NextBlock[] {
  const until = new Date(now.getTime() + 1);
  const started = eventBlocks(events, spaces, from, until, timeZone)
    .filter((block) => !block.allDay)
    .map(({ title, start }) => ({ title, start }));
  return [...started, ...scheduledTasks(tasks)].filter(
    ({ start }) => start > from && start <= now,
  );
}

/** What to remind of now: blocks about to start, and those that just did. */
export function blockReminders({
  from,
  now,
  ...input
}: StartedBlocksInput): BlockReminder[] {
  const soon = new Date(now.getTime() + REMIND_BEFORE_MINUTES * 60_000);
  return [
    ...blocksStartedBetween({ ...input, from, now }).map((block) => ({
      ...block,
      minutesLeft: 0,
    })),
    ...blocksStartedBetween({ ...input, from: now, now: soon }).map(
      (block) => ({
        ...block,
        minutesLeft: Math.ceil(
          (block.start.getTime() - now.getTime()) / 60_000,
        ),
      }),
    ),
  ];
}

/** Goals still to be reached, of this year and the next one, earliest first. */
export function goalsInWork(
  goals: DocSummary[],
  currentYear: number,
): DocSummary[] {
  const { years } = groupGoals(
    goals.filter(
      ({ goalStatus }) =>
        goalStatus !== GoalStatus.DONE && goalStatus !== GoalStatus.WONT_DO,
    ),
  );
  return years
    .filter(({ year }) => year === currentYear || year === currentYear + 1)
    .flatMap(({ quarters }) => quarters.flatMap((quarter) => quarter.goals))
    .slice(0, OVERVIEW_GOAL_LIMIT);
}

const OVERVIEW_GOAL_LIMIT = 5;

/** Tasks with a time of day, once per slot. */
function scheduledTasks(tasks: Task[]): NextBlock[] {
  return tasks.flatMap((task) =>
    activeScheduleSlots(task)
      .filter((slot) => !isMidnightSchedule(slot.startAt))
      .map((slot) => ({ title: task.summary, start: new Date(slot.startAt) })),
  );
}

function scheduleTime(task: Task): number {
  return Math.min(
    ...task.scheduleSlots
      .filter((slot) => slot.retiredAt == null)
      .map((slot) => Date.parse(slot.startAt)),
  );
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

interface PlanDayInput {
  tasks: Task[];
  /** Repeats of that day that are not tasks yet. */
  upcoming: TaskCalendarPreview[];
  spaces: Space[];
  /** Empty while Calendar is off. */
  distribution: SpaceDistribution[];
  /** 0 = Sunday. */
  weekday: number;
}

const REMIND_BEFORE_MINUTES = 10;

interface NextBlockInput {
  tasks: Task[];
  events: CalendarEvent[];
  spaces: Space[];
  now: Date;
  until: Date;
  timeZone: string;
}

interface StartedBlocksInput {
  tasks: Task[];
  events: CalendarEvent[];
  spaces: Space[];
  from: Date;
  now: Date;
  timeZone: string;
}

interface NextBlock {
  title: string;
  start: Date;
}

interface BlockReminder extends NextBlock {
  /** 0 once it has started. */
  minutesLeft: number;
}

export interface DayPlan {
  groups: PlanGroup[];
  plannedMinutes: number;
  /** 0 when no time is allocated on that weekday. */
  allocatedMinutes: number;
}

export interface PlanGroup {
  space: Space;
  tasks: Task[];
  upcoming: TaskCalendarPreview[];
  plannedMinutes: number;
  allocatedMinutes: number;
}
