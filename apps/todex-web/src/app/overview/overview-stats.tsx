"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { cn, Skeleton } from "@repo/ui";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import {
  CalendarIcon,
  ChevronIcon,
  InboxIcon,
  PlayIcon,
} from "@components/icons";
import { formatTimeOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { deviceTimeZone } from "../calendar/calendar-datetime";
import { useExecution } from "../execution/execution-provider";
import { isFinishedTask } from "../execution/execution-time";
import {
  localDayScheduleQuery,
  openSpaceTaskCount,
} from "../planning/task-helpers";
import { highlightedCardClassName } from "../planning/task-section.ui";
import {
  scheduleTasksQueryOptions,
  spaceTasksQueryOptions,
  useTasks,
} from "../planning/tasks-provider";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { nextBlock } from "./overview-day";

export function OverviewStats({ now }: { now: Date }) {
  return (
    <div className="mb-7 grid gap-3 sm:auto-cols-fr sm:grid-flow-col">
      <QueueStat />
      <InboxStat />
      <NextBlockStat now={now} />
    </div>
  );
}

function QueueStat() {
  const {
    state: { session, tasks, queue, isPending, isError },
    meta: { tracking },
  } = useExecution();
  const count = queue.filter((item) => !isFinishedTask(item.task)).length;

  return (
    <Stat
      icon={<PlayIcon size={14} />}
      label="Execution queue"
      href="/execution"
      state={isPending ? "loading" : isError ? "error" : "ready"}
      value={`${count} ${count === 1 ? "task" : "tasks"}`}
      detail={
        session
          ? [
              tracking ? "Session running" : "Session paused",
              tasks[0]?.spaceName,
            ]
              .filter(Boolean)
              .join(" · ")
          : "No session running"
      }
    />
  );
}

function InboxStat() {
  const {
    state: { boards },
  } = useTasks();
  const inboxId = boards.find((space) => space.isInbox)?.id ?? null;
  const tasksQuery = useQuery({
    ...spaceTasksQueryOptions(inboxId),
    enabled: inboxId !== null,
  });
  const count = inboxId
    ? openSpaceTaskCount(tasksQuery.data ?? [], inboxId)
    : 0;

  return (
    <Stat
      icon={<InboxIcon size={14} />}
      label="Inbox"
      href={inboxId ? tasksUrlHelper.routing.buildBoardUrl(inboxId) : "#"}
      state={
        tasksQuery.isPending
          ? "loading"
          : tasksQuery.isError
            ? "error"
            : "ready"
      }
      value={`${count} to sort`}
      detail={count > 0 ? "Tasks without a Space" : "Everything has a Space"}
    />
  );
}

function NextBlockStat({ now }: { now: Date }) {
  const {
    state: { boards },
  } = useTasks();
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const timeFormat = useTimeFormat();
  const today = localDayScheduleQuery(0);
  const tasksQuery = useQuery(scheduleTasksQueryOptions(today));
  const eventsQuery = useQuery({
    queryKey: ["calendar-events", today.scheduleFrom, today.scheduleTo],
    queryFn: () =>
      todexClient.calendar.events.list({
        from: today.scheduleFrom,
        to: today.scheduleTo,
      }),
    enabled: calendarEnabled,
  });
  const next = nextBlock({
    tasks: tasksQuery.data ?? [],
    events: calendarEnabled ? (eventsQuery.data ?? []) : [],
    spaces: boards,
    now,
    until: new Date(today.scheduleTo),
    timeZone: deviceTimeZone(),
  });
  const isPending =
    tasksQuery.isPending || (calendarEnabled && eventsQuery.isPending);
  const isError =
    tasksQuery.isError || (calendarEnabled && eventsQuery.isError);

  return (
    <Stat
      icon={<CalendarIcon size={14} />}
      label="Next block"
      href={
        calendarEnabled
          ? "/calendar"
          : tasksUrlHelper.routing.buildScheduleUrl("today")
      }
      state={isPending ? "loading" : isError ? "error" : "ready"}
      value={next ? formatTimeOfDay(next.start, timeFormat) : "—"}
      detail={next ? next.title || "Untitled" : "Nothing later today"}
      highlighted
    />
  );
}

function Stat({
  icon,
  label,
  href,
  state,
  value,
  detail,
  highlighted = false,
}: StatProps) {
  return (
    <Link
      href={href}
      aria-busy={state === "loading" || undefined}
      className="group min-w-0 rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-1.5 pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-white/30"
    >
      <span className="flex min-h-10 items-center gap-2 px-4 text-[13px] text-muted-foreground">
        {icon}
        {label}
        <ChevronIcon
          size={12}
          className="ml-auto text-[#6f6f76] group-hover:text-foreground"
        />
      </span>
      <span
        className={cn(
          "flex min-h-[78px] flex-col justify-center rounded-[10px] border border-[#222226] bg-[#141416] px-[15px] py-3.5",
          highlighted && highlightedCardClassName,
        )}
      >
        {state === "loading" ? (
          <>
            <Skeleton className="h-6 w-24" />
            <Skeleton className="mt-2 h-3 w-32" />
          </>
        ) : (
          <>
            <span className="text-2xl font-bold leading-tight tracking-[-0.01em] tabular-nums">
              {state === "error" ? "—" : value}
            </span>
            <span className="mt-[3px] truncate text-[12.5px] text-muted-foreground">
              {state === "error" ? "Could not load" : detail}
            </span>
          </>
        )}
      </span>
    </Link>
  );
}

interface StatProps {
  icon: ReactNode;
  label: string;
  href: string;
  state: "loading" | "error" | "ready";
  value: string;
  detail: string;
  highlighted?: boolean;
}
