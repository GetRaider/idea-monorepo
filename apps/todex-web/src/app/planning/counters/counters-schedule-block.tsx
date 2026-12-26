"use client";

import { useMemo } from "react";
import Link from "next/link";
import { addDaysToDate } from "@repo/api/todex";
import type { Counter } from "@repo/api/todex";

import { useWeekStart } from "@lib/use-week-start";

import { useCountersEnabled } from "../../settings/use-counters-enabled";
import { CollapsibleCard } from "../task-section.ui";
import { endOfWeek, groupBySection, localToday } from "./counter-helpers";
import { CounterRow } from "./counter-row";
import { useCounterList, useCounterSections } from "./use-counters";

/**
 * Counters scheduled on Today or Tomorrow, in the Counters page order.
 * Nothing is loaded while the module is off or this is not a day view.
 */
export function useScheduledCounters(schedule: "today" | "tomorrow" | null) {
  const { enabled: moduleEnabled } = useCountersEnabled();
  const active = moduleEnabled && schedule !== null;
  const sections = useCounterSections(active);
  const today = localToday();
  const date = schedule === "tomorrow" ? addDaysToDate(today, 1) : today;
  const list = useCounterList(
    "active",
    endOfWeek(date, useWeekStart()),
    active,
  );
  const counters = useMemo(() => {
    if (!active || list.isPlaceholderData || sections.isLoading) return [];
    return groupBySection(list.data ?? [], sections.data ?? [])
      .flatMap((group) => group.counters)
      .filter((counter) =>
        counter.week.some((day) => day.date === date && day.tracked),
      );
  }, [
    active,
    date,
    list.data,
    list.isPlaceholderData,
    sections.data,
    sections.isLoading,
  ]);

  return {
    enabled: active,
    counters,
    isError: active && list.isError,
    isLoading:
      active &&
      (list.isLoading || list.isPlaceholderData || sections.isLoading),
  };
}

/** Last section of Today and Tomorrow. Hidden Counters are omitted by the caller. */
export function CountersScheduleBlock({
  counters,
  isError,
  collapsed,
  onToggleCollapsed,
}: ScheduleBlockProps) {
  if (isError) {
    return (
      <p className="mt-6 text-sm text-muted-foreground">
        Could not load counters.
      </p>
    );
  }
  if (counters.length === 0) return null;

  return (
    <div className="mt-4 shrink-0">
      <CollapsibleCard
        title="Counters"
        count={counters.length}
        aside={
          <Link href="/planning/counters" className="hover:text-foreground">
            All
          </Link>
        }
        open={!collapsed}
        onToggle={onToggleCollapsed}
      >
        <ul>
          {counters.map((counter) => (
            <CounterRow key={counter.id} counter={counter} />
          ))}
        </ul>
      </CollapsibleCard>
    </div>
  );
}

interface ScheduleBlockProps {
  counters: Counter[];
  isError: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}
