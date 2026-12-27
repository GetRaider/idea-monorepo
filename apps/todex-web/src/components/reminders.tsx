"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { formatTimeOfDay } from "@lib/time-format";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { useNow } from "@lib/use-now";
import { useTimeFormat } from "@lib/use-time-format";
import { useWeekStart } from "@lib/use-week-start";

import { deviceTimeZone } from "../app/calendar/calendar-datetime";
import { blockReminders } from "../app/overview/overview-day";
import {
  dayState,
  endOfWeek,
  localToday,
} from "../app/planning/counters/counter-helpers";
import { useCounterList } from "../app/planning/counters/use-counters";
import {
  isClosedStatus,
  localDayScheduleQuery,
} from "../app/planning/task-helpers";
import {
  scheduleTasksQueryOptions,
  useTasks,
} from "../app/planning/tasks-provider";
import { useCalendarEnabled } from "../app/settings/use-calendar-enabled";
import { useCountersEnabled } from "../app/settings/use-counters-enabled";
import { usePreference } from "../app/settings/use-preference";

/** Reminders the account asked for, while Todex is open in a tab. */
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

/** A toast 10 minutes before a block and at its start; outside the tab, also a browser notification. */
function BlockStartReminder() {
  const router = useRouter();
  const now = useNow();
  const checkedAt = useRef<Date | null>(null);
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
    if (checkedAt.current === now || !tasks || (calendarEnabled && !events))
      return;
    const from = checkedAt.current ?? now;
    checkedAt.current = now;
    const reminders = blockReminders({
      tasks: tasks.filter((task) => !isClosedStatus(task.status)),
      events: calendarEnabled ? (events ?? []) : [],
      spaces: boards,
      // After sleep, what started long ago is no news.
      from: new Date(Math.max(from.getTime(), now.getTime() - LATEST_MS)),
      now,
      timeZone: deviceTimeZone(),
    });
    for (const { title, start, minutesLeft } of reminders) {
      const phase = minutesLeft > 0 ? "soon" : "start";
      const tag = `todex-block-${phase}-${start.getTime()}-${title}`;
      if (window.sessionStorage.getItem(tag)) continue;
      window.sessionStorage.setItem(tag, "1");
      const time = formatTimeOfDay(start, timeFormat);
      const name = title || "Untitled";
      const text =
        minutesLeft > 0
          ? `Starts in ${minutesLeft} min, at ${time}`
          : `Starts now, at ${time}`;
      toast(name, {
        description: text,
        duration: REMINDER_TOAST_MS,
        action: { label: "Open", onClick: () => router.push("/calendar") },
      });
      if (!document.hasFocus()) notify(name, text, tag);
    }
  }, [boards, calendarEnabled, events, now, router, tasks, timeFormat]);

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
const REMINDER_TOAST_MS = 20_000;
const LATEST_MS = 5 * 60_000;
