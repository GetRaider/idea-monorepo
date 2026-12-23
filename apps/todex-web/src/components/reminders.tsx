"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { formatTimeOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useNow } from "@lib/use-now";
import { useTimeFormat } from "@lib/use-time-format";
import { useWeekStart } from "@lib/use-week-start";

import { deviceTimeZone } from "../app/calendar/calendar-datetime";
import { blocksStartedBetween } from "../app/overview/overview-day";
import {
  dayState,
  endOfWeek,
  localToday,
} from "../app/planning/counters/counter-helpers";
import { useCounterList } from "../app/planning/counters/use-counters";
import { localDayScheduleQuery } from "../app/planning/task-helpers";
import {
  scheduleTasksQueryOptions,
  useTasks,
} from "../app/planning/tasks-provider";
import { useCalendarEnabled } from "../app/settings/use-calendar-enabled";
import { useCountersEnabled } from "../app/settings/use-counters-enabled";
import { usePreference } from "../app/settings/use-preference";

/** Browser notifications the account asked for, while Todex is open in a tab. */
export function Reminders() {
  const { value: blockStarts } = usePreference("notifyBlockStart");
  const { value: counters } = usePreference("notifyCounters");
  return (
    <>
      {blockStarts ? <BlockStartReminder /> : null}
      {counters ? <CountersReminder /> : null}
    </>
  );
}

function BlockStartReminder() {
  const now = useNow();
  const checkedUntil = useRef(now);
  const timeFormat = useTimeFormat();
  const {
    state: { boards },
  } = useTasks();
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const today = localDayScheduleQuery(0);
  const { data: tasks } = useQuery(scheduleTasksQueryOptions(today));
  const { data: events } = useQuery({
    queryKey: ["calendar-events", today.scheduleFrom, today.scheduleTo],
    queryFn: () =>
      todexClient.calendar.events.list({
        from: today.scheduleFrom,
        to: today.scheduleTo,
      }),
    enabled: calendarEnabled,
  });

  useEffect(() => {
    const from = checkedUntil.current;
    if (from >= now || !tasks || (calendarEnabled && !events)) return;
    checkedUntil.current = now;
    const started = blocksStartedBetween({
      tasks,
      events: calendarEnabled ? (events ?? []) : [],
      spaces: boards,
      from,
      now,
      timeZone: deviceTimeZone(),
    });
    for (const { title, start } of started) {
      notify(
        title || "Untitled",
        `Starts at ${formatTimeOfDay(start, timeFormat)}`,
        `todex-block-${start.getTime()}-${title}`,
      );
    }
  }, [boards, calendarEnabled, events, now, tasks, timeFormat]);

  return null;
}

function CountersReminder() {
  const now = useNow();
  const { enabled: moduleEnabled } = useCountersEnabled();
  const isEvening = now.getHours() >= COUNTERS_REMINDER_HOUR;
  const { data: counters, isPlaceholderData } = useCounterList(
    "active",
    endOfWeek(localToday(), useWeekStart()),
    moduleEnabled && isEvening,
  );

  useEffect(() => {
    if (!moduleEnabled || !isEvening || !counters || isPlaceholderData) return;
    const today = localToday();
    if (window.localStorage.getItem(COUNTERS_REMINDED_KEY) === today) return;
    window.localStorage.setItem(COUNTERS_REMINDED_KEY, today);
    const open = counters.filter((counter) =>
      counter.week.some(
        (day) =>
          day.date === today &&
          day.tracked &&
          ["none", "partial"].includes(dayState(day)),
      ),
    ).length;
    if (open === 0) return;
    notify(
      "Counters",
      open === 1
        ? "1 counter is not marked today"
        : `${open} counters are not marked today`,
      `todex-counters-${today}`,
    );
  }, [counters, isEvening, isPlaceholderData, moduleEnabled]);

  return null;
}

/** The tag keeps two open tabs from showing the same reminder twice. */
function notify(title: string, body: string, tag: string) {
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  new Notification(title, { body, tag });
}

const COUNTERS_REMINDER_HOUR = 21;
const COUNTERS_REMINDED_KEY = "todex-counters-reminded";
