"use client";

import { ButtonLink } from "@components/ui";
import { CounterIcon } from "@components/icons";
import { EmptyState } from "@components/empty-state";
import { useWeekStart } from "@lib/use-week-start";

import { CounterRow } from "../planning/counters/counter-row";
import { endOfWeek, localToday } from "../planning/counters/counter-helpers";
import { useCounterList } from "../planning/counters/use-counters";
import { TaskCard, TaskLineNote } from "../planning/task-section.ui";
import { useCountersEnabled } from "../settings/use-counters-enabled";
import { usePreference } from "../settings/use-preference";
import { OverviewCardHeader } from "./overview.ui";

/** Active Counters with something to mark today; nothing while the module is off. */
export function OverviewCounters() {
  const { enabled: moduleEnabled } = useCountersEnabled();
  const { value: isShown } = usePreference("countersOnOverview");
  const enabled = moduleEnabled && isShown;
  const query = useCounterList(
    "active",
    endOfWeek(localToday(), useWeekStart()),
    enabled,
  );
  if (!enabled) return null;
  const counters = (query.data ?? []).filter((counter) =>
    counter.week.some((day) => day.date === counter.today && day.tracked),
  );

  return (
    <TaskCard
      label="Counters"
      header={
        <OverviewCardHeader
          icon={CounterIcon}
          title="Counters"
          count={query.data ? counters.length : null}
          href="/planning/counters"
          linkLabel="All counters"
        />
      }
    >
      {query.isPending ? (
        <TaskLineNote>Loading…</TaskLineNote>
      ) : query.isError ? (
        <TaskLineNote>Could not load counters.</TaskLineNote>
      ) : counters.length === 0 ? (
        <EmptyState
          icon={CounterIcon}
          title="Nothing to mark today"
          text="Counters due today show up here, ready to tick."
        >
          <ButtonLink href="/planning/counters" variant="secondary">
            Open Counters
          </ButtonLink>
        </EmptyState>
      ) : (
        <ul>
          {counters.map((counter) => (
            <CounterRow key={counter.id} counter={counter} />
          ))}
        </ul>
      )}
    </TaskCard>
  );
}
