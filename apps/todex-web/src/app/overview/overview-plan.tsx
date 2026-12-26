"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatEstimation, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn, Skeleton } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { PlanningIcon, SunIcon } from "@components/icons";
import { useOpenCreateMenu } from "@components/create-menu";
import { EmptyState } from "@components/empty-state";
import { Button } from "@components/ui";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import {
  activeSegmentClassName,
  segmentClassName,
  segmentedGroupClassName,
} from "@components/segmented-control";
import { todexClient } from "@lib/todex-client";

import { DISTRIBUTION_QUERY_KEY } from "../calendar/time-distribution-helpers";
import { useSpaceDialogs } from "../planning/space-dialogs";
import { SpaceTile } from "../planning/space-tile";
import { TaskLock } from "../planning/task-blocked";
import {
  TaskDateChips,
  TaskEstimateChip,
  TaskPriorityChip,
  TaskRepeatLabel,
} from "../planning/task-chips";
import {
  localDayScheduleQuery,
  statusAfterDoneToggle,
} from "../planning/task-helpers";
import { TaskKeySelect } from "../planning/task-key-select";
import {
  TaskCard,
  TaskLineNote,
  TaskTextButton,
} from "../planning/task-section.ui";
import {
  scheduleTasksQueryOptions,
  upcomingRepeatsQueryOptions,
  useTasks,
} from "../planning/tasks-provider";
import { UpcomingRepeat } from "../planning/upcoming-repeat";
import { useEnqueueTasks } from "../planning/use-enqueue-tasks";
import { useTaskItem } from "../planning/use-task-item";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import {
  planDay,
  plannedTasks,
  type DayPlan,
  type PlanGroup,
} from "./overview-day";
import { overviewLinkClassName } from "./overview.ui";

/** What today or tomorrow holds, against the time of the day. */
export function OverviewPlan({ now }: { now: Date }) {
  const {
    state: { boards },
    meta: { isLoading: spacesLoading },
  } = useTasks();
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const enqueueTasks = useEnqueueTasks();
  const openCreateMenu = useOpenCreateMenu();
  const { openCreateSpace } = useSpaceDialogs();
  const inbox = boards.find((board) => board.isInbox);
  const hasSpaces = boards.some((board) => !board.isInbox);
  const [day, setDay] = useState<PlanDayId>("today");
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [isAdding, setIsAdding] = useState(false);
  const queries = {
    today: useQuery(scheduleTasksQueryOptions(localDayScheduleQuery(0))),
    tomorrow: useQuery(scheduleTasksQueryOptions(localDayScheduleQuery(1))),
  };
  const upcoming = {
    today: useQuery(upcomingRepeatsQueryOptions(localDayScheduleQuery(0))).data,
    tomorrow: useQuery(upcomingRepeatsQueryOptions(localDayScheduleQuery(1)))
      .data,
  };
  const distributionQuery = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
    enabled: calendarEnabled,
  });
  const query = queries[day];
  const tasks = plannedTasks(query.data ?? []);
  const selected = tasks.filter((task) => selectedIds.has(task.id));
  const plan = planDay({
    tasks,
    upcoming: upcoming[day] ?? [],
    spaces: boards,
    distribution: calendarEnabled ? (distributionQuery.data?.spaces ?? []) : [],
    weekday: (now.getDay() + (day === "today" ? 0 : 1)) % 7,
  });

  function toggle(taskId: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(taskId)) next.add(taskId);
      return next;
    });
  }

  async function addToQueue() {
    setIsAdding(true);
    await enqueueTasks(selected);
    setIsAdding(false);
    setSelectedIds(new Set());
  }

  return (
    <TaskCard
      label="Planning"
      header={
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2 py-2">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold leading-none">
            <PlanningIcon size={15} className="shrink-0 text-[#8d8d93]" />
            Planning
          </h2>
          <div
            role="group"
            aria-label="Day"
            className={segmentedGroupClassName}
          >
            {PLAN_DAYS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={day === id}
                className={cn(
                  segmentClassName,
                  day === id && activeSegmentClassName,
                )}
                onClick={() => {
                  setDay(id);
                  setSelectedIds(new Set());
                }}
              >
                <span className="leading-none">{label}</span>
                {queries[id].data ? (
                  <span
                    className={cn(
                      "inline-flex h-4 items-center rounded-[5px] bg-white/5 px-[5px] text-[11px] leading-none tabular-nums text-[#6a6a72]",
                      day === id && "bg-white/10 text-[#d6d6da]",
                    )}
                  >
                    {plannedTasks(queries[id].data).length +
                      (upcoming[id]?.length ?? 0)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3">
            {selected.length > 0 ? (
              <>
                <span className="text-[12.5px] tabular-nums text-muted-foreground">
                  {selected.length} selected
                </span>
                <TaskTextButton onClick={() => setSelectedIds(new Set())}>
                  Clear
                </TaskTextButton>
                <Button
                  size="sm"
                  loading={isAdding}
                  onClick={() => void addToQueue()}
                >
                  Add to execution queue ({selected.length})
                </Button>
              </>
            ) : calendarEnabled ? (
              <Link
                href="/calendar/distribution"
                className={overviewLinkClassName}
              >
                Time distribution
              </Link>
            ) : null}
          </div>
        </div>
      }
    >
      {query.isPending || spacesLoading ? (
        <PlanSkeleton />
      ) : query.isError ? (
        <TaskLineNote>Could not load the plan.</TaskLineNote>
      ) : (
        <>
          <PlanCapacity plan={plan} />
          {plan.groups.length === 0 ? (
            <EmptyState
              icon={SunIcon}
              title="Nothing planned"
              text={
                hasSpaces
                  ? "Give tasks a date and they line up here by Space."
                  : "Create your first Space, or drop a task into Inbox and sort it later."
              }
            >
              {hasSpaces ? null : (
                <Button onClick={() => openCreateSpace()}>New Space</Button>
              )}
              {inbox ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    openCreateMenu({ kind: "task", spaceId: inbox.id })
                  }
                >
                  Add task
                </Button>
              ) : null}
            </EmptyState>
          ) : (
            plan.groups.map((group) => (
              <PlanSpace
                key={group.space.id}
                group={group}
                selectedIds={selectedIds}
                onToggle={toggle}
              />
            ))
          )}
        </>
      )}
    </TaskCard>
  );
}

function PlanCapacity({ plan }: { plan: DayPlan }) {
  const { groups, plannedMinutes, allocatedMinutes } = plan;
  const freeMinutes = allocatedMinutes - plannedMinutes;
  if (plannedMinutes === 0 && allocatedMinutes === 0) return null;

  return (
    <div className="px-4 py-4">
      <p className="mb-3 flex items-baseline gap-2 text-[13px] tabular-nums text-muted-foreground">
        <span className="text-xl font-bold tracking-[-0.01em] text-foreground">
          {formatMinutes(plannedMinutes)}
        </span>
        {allocatedMinutes > 0
          ? `of ${formatMinutes(allocatedMinutes)} planned`
          : "planned"}
        {allocatedMinutes > 0 ? (
          <span className={cn("ml-auto", freeMinutes < 0 && "text-[#f0a0a0]")}>
            {freeMinutes < 0
              ? `over by ${formatMinutes(-freeMinutes)}`
              : `${formatMinutes(freeMinutes)} free`}
          </span>
        ) : null}
      </p>
      <div aria-hidden className="flex h-2 gap-[3px]">
        {groups.map(({ space, plannedMinutes: minutes }) => (
          <PlanSegment key={space.id} minutes={minutes} color={space.color} />
        ))}
        {freeMinutes > 0 ? (
          <PlanSegment minutes={freeMinutes} color="#26262b" />
        ) : null}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-muted-foreground">
        {groups.map(({ space, plannedMinutes: minutes }) => (
          <PlanLegend
            key={space.id}
            label={space.name}
            minutes={minutes}
            color={space.color}
          />
        ))}
        {freeMinutes > 0 ? (
          <PlanLegend label="Free" minutes={freeMinutes} color="#37373b" />
        ) : null}
      </ul>
    </div>
  );
}

function PlanSegment({ minutes, color }: PlanSegmentProps) {
  if (minutes === 0) return null;
  return (
    <span
      className="basis-0 rounded bg-[var(--segment-color)] [flex-grow:var(--segment-minutes)]"
      style={
        {
          "--segment-minutes": minutes,
          "--segment-color": color,
        } as CSSProperties
      }
    />
  );
}

function PlanLegend({ label, minutes, color }: PlanLegendProps) {
  return (
    <li className="flex items-center gap-1.5">
      <span
        aria-hidden
        className="size-[7px] rounded-full bg-[var(--legend-color)]"
        style={{ "--legend-color": color } as CSSProperties}
      />
      {label}
      <span className="ml-1 font-medium tabular-nums text-[#d6d6da]">
        {formatMinutes(minutes)}
      </span>
    </li>
  );
}

function PlanSpace({ group, selectedIds, onToggle }: PlanSpaceProps) {
  const { space, tasks, upcoming, plannedMinutes, allocatedMinutes } = group;
  const overMinutes = plannedMinutes - allocatedMinutes;

  return (
    <section aria-label={space.name}>
      <header className="flex min-h-11 items-center gap-2.5 border-t border-[#222226] px-4 text-[12.5px] tabular-nums text-muted-foreground">
        <SpaceTile space={space} size={20} />
        <h3 className="truncate text-[13px] font-semibold text-foreground">
          {space.name}
        </h3>
        <span className="shrink-0">
          {formatMinutes(plannedMinutes)}
          {allocatedMinutes > 0 ? ` of ${formatMinutes(allocatedMinutes)}` : ""}
        </span>
        {allocatedMinutes > 0 ? (
          <>
            <span
              aria-hidden
              className="h-1 w-[70px] shrink-0 overflow-hidden rounded-sm bg-[#262629]"
            >
              <span
                className="block h-full w-[var(--space-share)] rounded-sm bg-[var(--space-color)]"
                style={
                  {
                    "--space-share": `${Math.min(100, (plannedMinutes / allocatedMinutes) * 100)}%`,
                    "--space-color": overMinutes > 0 ? "#e5534b" : space.color,
                  } as CSSProperties
                }
              />
            </span>
            {overMinutes > 0 ? (
              <span className="shrink-0 text-[#f0a0a0]">
                over {formatMinutes(overMinutes)}
              </span>
            ) : null}
          </>
        ) : null}
      </header>
      <ul>
        {tasks.map((task) => (
          <PlanTask
            key={task.id}
            task={task}
            selected={selectedIds.has(task.id)}
            selecting={selectedIds.size > 0}
            onToggle={() => onToggle(task.id)}
          />
        ))}
        {upcoming.map((repeat) => (
          <li key={repeat.occurrenceKey + repeat.seriesId}>
            <UpcomingRepeat repeat={repeat} layout="plan" />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanTask({ task, selected, selecting, onToggle }: PlanTaskProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  const item = useTaskItem(task);
  const isDone = task.status === TaskStatus.DONE;

  return (
    <li
      data-task-id={task.id}
      className={cn(
        "group relative flex min-h-[46px] items-center gap-2.5 border-t border-[#222226] px-4 text-[13.5px] hover:bg-[#1a1a1d]",
        selected && "bg-[#232328] hover:bg-[#232328]",
      )}
    >
      <TaskKeySelect
        taskKey={task.taskKey}
        selected={selected}
        visible={selecting}
        onToggle={onToggle}
        className="z-10 w-[52px]"
      />
      <Checkbox
        aria-label={`Complete ${task.taskKey}`}
        checked={isDone}
        className="relative z-10"
        onCheckedChange={() =>
          updateTaskStatus(task.id, statusAfterDoneToggle(task.status))
        }
      />
      <span className="flex min-w-0 flex-1 items-center gap-2">
        <Link
          href={tasksUrlHelper.routing.buildBoardUrl(
            task.spaceId,
            task.taskKey,
          )}
          className={cn(
            "min-w-0 truncate font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white/30",
            isDone && "text-muted-foreground",
          )}
          onClick={(event) => {
            if (!selecting) return;
            event.preventDefault();
            onToggle();
          }}
        >
          <TaskLock taskId={task.id} />
          {task.summary}
        </Link>
        <span className="relative z-10 hidden shrink-0 items-center gap-2 lg:flex">
          <TaskDateChips
            task={task}
            onSchedule={item.setSchedule}
            onDueDate={item.setDueDate}
          />
          <TaskRepeatLabel task={task} />
        </span>
      </span>
      <span className="relative z-10 hidden w-[84px] shrink-0 sm:flex">
        <TaskPriorityChip
          priority={task.priority}
          onSelect={item.setPriority}
        />
      </span>
      <span className="relative z-10 flex w-[72px] shrink-0 justify-end">
        <TaskEstimateChip
          estimation={task.estimation}
          onSelect={item.setEstimation}
        />
      </span>
    </li>
  );
}

function PlanSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="px-4 py-4">
      <Skeleton className="mb-4 h-5 w-40" />
      <Skeleton className="mb-6 h-2 w-full" />
      {[56, 48, 60, 40].map((width) => (
        <Skeleton
          key={width}
          className="mb-5 h-3.5 w-[var(--line-width)] last:mb-1"
          style={{ "--line-width": `${width}%` } as CSSProperties}
        />
      ))}
    </div>
  );
}

function formatMinutes(minutes: number) {
  return formatEstimation(minutes) || "0m";
}

const PLAN_DAYS = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
] as const;

type PlanDayId = (typeof PLAN_DAYS)[number]["id"];

interface PlanSegmentProps {
  minutes: number;
  color: string;
}

interface PlanLegendProps extends PlanSegmentProps {
  label: string;
}

interface PlanSpaceProps {
  group: PlanGroup;
  selectedIds: ReadonlySet<string>;
  onToggle: (taskId: string) => void;
}

interface PlanTaskProps {
  task: Task;
  selected: boolean;
  /** A click selects instead of opening while something is selected. */
  selecting: boolean;
  onToggle: () => void;
}
