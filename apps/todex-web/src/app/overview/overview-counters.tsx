"use client";

import { CounterRow } from "../planning/counters/counter-row";
import { endOfWeek, localToday } from "../planning/counters/counter-helpers";
import { useCounterList } from "../planning/counters/use-counters";
import { TaskCard, TaskLineNote } from "../planning/task-section.ui";
import { useCountersEnabled } from "../settings/use-counters-enabled";
import { OverviewCardHeader } from "./overview.ui";

/** Active Counters with something to mark today; nothing while the module is off. */
export function OverviewCounters() {
  const { enabled } = useCountersEnabled();
  const query = useCounterList("active", endOfWeek(localToday()), enabled);
  if (!enabled) return null;
  const counters = (query.data ?? []).filter((counter) =>
    counter.week.some((day) => day.date === counter.today && day.tracked),
  );

  return (
    <TaskCard
      label="Counters today"
      header={
        <OverviewCardHeader
          title="Counters today"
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
        <TaskLineNote>Nothing to mark today</TaskLineNote>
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
