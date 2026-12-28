"use client";

import { useWeekStart } from "@lib/use-week-start";

import { useCountersEnabled } from "../settings/use-counters-enabled";
import { endOfWeek, localToday } from "../counters/counter-helpers";
import { useCounterList } from "../counters/use-counters";

/** Active Counters linked to a Space; undefined until loaded or while the module is off. */
export function useSpaceCounters(spaceId: string) {
  const { enabled } = useCountersEnabled();
  const query = useCounterList(
    "active",
    endOfWeek(localToday(), useWeekStart()),
    enabled,
  );
  return {
    enabled,
    counters: enabled
      ? query.data?.filter((counter) => counter.spaceIds.includes(spaceId))
      : undefined,
    isError: query.isError,
  };
}
