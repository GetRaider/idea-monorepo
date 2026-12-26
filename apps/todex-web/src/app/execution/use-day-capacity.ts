import { useQuery } from "@tanstack/react-query";
import { formatWallDate } from "@repo/api/todex";

import { todexClient } from "@lib/todex-client";

import { DISTRIBUTION_QUERY_KEY } from "../calendar/time-distribution-helpers";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { dayCapacity } from "./execution-capacity";
import { useExecution } from "./execution-provider";
import { openEstimateMinutes } from "./execution-time";

/** Today's allocated, tracked and queued minutes; `ready` is false until all are known. */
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
  const activity = useQuery({
    queryKey: ["execution", "activity", today, today, timeZone, null],
    queryFn: () =>
      todexClient.execution.activity({ from: today, to: today, timeZone }),
    refetchInterval: tracking ? TRACKED_REFRESH_MS : false,
  });
  const totalMinutes = enabled
    ? (distribution.data?.spaces ?? [])
        .flatMap((space) => space.allocations)
        .filter((allocation) => allocation.weekday === now.getDay())
        .reduce((sum, allocation) => sum + allocation.minutes, 0)
    : 0;
  const trackedMinutes = Math.floor(
    (activity.data?.executionSeconds ?? 0) / 60,
  );
  const queuedMinutes = openEstimateMinutes(queue.map((item) => item.task));

  return {
    ready: activity.data != null && (!enabled || !distribution.isPending),
    totalMinutes,
    trackedMinutes,
    queuedMinutes,
    ...dayCapacity({ totalMinutes, trackedMinutes, queuedMinutes }),
  };
}

const TRACKED_REFRESH_MS = 60_000;
