"use client";

import { cn } from "@repo/ui";

import { PageHeader, pageCanvasClassName } from "@components/shell";
import { useHydrated } from "@lib/use-hydrated";
import { useNow } from "@lib/use-now";

import { OverviewCounters } from "./overview-counters";
import { OverviewGoals } from "./overview-goals";
import { OverviewPlan } from "./overview-plan";
import { OverviewStats } from "./overview-stats";

export default function OverviewPage() {
  const isHydrated = useHydrated();

  return (
    <main
      className={cn(
        "min-h-0 min-w-0 flex-1 overflow-auto",
        pageCanvasClassName,
      )}
    >
      {isHydrated ? <OverviewDay /> : <PageHeader title="Overview" />}
    </main>
  );
}

function OverviewDay() {
  const now = useNow();

  return (
    <>
      <PageHeader
        title="Overview"
        titleAside={
          <span className="ml-2 flex h-9 items-center text-[13px] text-muted-foreground">
            {now.toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </span>
        }
      />
      <OverviewStats now={now} />
      <OverviewPlan now={now} />
      <div className="mt-8 grid items-start gap-7 xl:auto-cols-fr xl:grid-flow-col">
        <OverviewGoals currentYear={now.getFullYear()} />
        <OverviewCounters />
      </div>
    </>
  );
}
