"use client";

import { useMemo } from "react";
import Link from "next/link";
import { addDaysToDate } from "@repo/api/todex";
import type { Counter } from "@repo/api/todex";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from "@repo/ui";

import { ChevronIcon } from "@components/icons";

import { useCountersEnabled } from "../../settings/use-counters-enabled";
import { groupBySection, localToday } from "./counter-helpers";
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
  const list = useCounterList("active", date, active);
  const counters = useMemo(() => {
    if (!active || list.isPlaceholderData || sections.isLoading) return [];
    return groupBySection(list.data ?? [], sections.data ?? [])
      .flatMap((group) => group.counters)
      .filter((counter) => counter.week[6]?.tracked);
  }, [
    active,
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
    <Collapsible open={!collapsed} onOpenChange={onToggleCollapsed} asChild>
      <section
        aria-labelledby="schedule-counters-heading"
        className="mt-6 flex shrink-0 flex-col gap-2"
      >
        <div className="flex items-center gap-2">
          <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-sm font-semibold hover:bg-surface">
            <ChevronIcon
              size={14}
              className={cn(
                "text-muted-foreground transition-transform duration-base ease-out-soft motion-reduce:transition-none",
                !collapsed && "rotate-90",
              )}
            />
            <span id="schedule-counters-heading">Counters</span>
            <span className="text-muted-foreground">{counters.length}</span>
          </CollapsibleTrigger>
          <Link
            href="/planning/counters"
            className="px-1 text-xs text-muted-foreground hover:text-foreground"
          >
            All
          </Link>
        </div>
        <CollapsibleContent>
          <ul className="flex flex-col gap-2">
            {counters.map((counter) => (
              <CounterRow key={counter.id} counter={counter} />
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

interface ScheduleBlockProps {
  counters: Counter[];
  isError: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}
