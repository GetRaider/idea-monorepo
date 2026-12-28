import { skipToken, useQuery } from "@tanstack/react-query";
import { formatWallDate } from "@repo/api/todex";

import { todexClient } from "@lib/todex-client";

import { usePlannableDay } from "../calendar/calendar-day-bounds";
import { DISTRIBUTION_QUERY_KEY } from "../calendar/time-distribution-helpers";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import {
  busyEventMinutes,
  dayCapacity,
  dayTotalMinutes,
  plannableWindow,
} from "./execution-capacity";
import { useExecution } from "./execution-provider";
import { openEstimateMinutes } from "./execution-time";

/** Today's total, tracked and queued minutes; `ready` is false until all are known. */
export function useDayCapacity() {
  const {
    state: { queue },
    meta: { tracking },
  } = useExecution();
  const { enabled } = useCalendarEnabled();
  const now = new Date();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = formatWallDate(now, timeZone);
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
    enabled,
  });
  const day = usePlannableDay(today, enabled);
  const activity = useQuery({
    queryKey: ["execution", "activity", today, today, timeZone, null],
    queryFn: () =>
      todexClient.execution.activity({ from: today, to: today, timeZone }),
    refetchInterval: tracking ? TRACKED_REFRESH_MS : false,
  });
  const plannable = day.data ? plannableWindow(day.data, timeZone) : null;
  const eventRange = plannable && {
    from: plannable.from.toISOString(),
    to: plannable.to.toISOString(),
  };
  const events = useQuery({
    queryKey: ["calendar-events", eventRange?.from, eventRange?.to],
    queryFn: eventRange
      ? () => todexClient.calendar.events.list(eventRange)
      : skipToken,
    enabled,
  });
  const totalMinutes = enabled
    ? dayTotalMinutes({
        spaces: distribution.data?.spaces ?? [],
        dayBounds: distribution.data?.dayBounds ?? [],
        weekday: now.getDay(),
        day: day.data,
        busyMinutes: plannable
          ? busyEventMinutes(events.data ?? [], plannable)
          : 0,
      })
    : null;
  const trackedMinutes = Math.floor(
    (activity.data?.executionSeconds ?? 0) / 60,
  );
  const queuedMinutes = openEstimateMinutes(queue.map((item) => item.task));

  return {
    ready:
      activity.data != null &&
      (!enabled ||
        (!distribution.isPending &&
          !day.isPending &&
          (!plannable || !events.isPending))),
    totalMinutes,
    trackedMinutes,
    queuedMinutes,
    ...dayCapacity({ totalMinutes, trackedMinutes, queuedMinutes }),
  };
}

const TRACKED_REFRESH_MS = 60_000;
