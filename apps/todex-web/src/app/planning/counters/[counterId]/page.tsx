"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DropdownMenu, DropdownMenuTrigger, Skeleton, cn } from "@repo/ui";
import { formatCounterRule } from "@repo/api/todex";
import type { CounterDetail } from "@repo/api/todex";

import { Button, DropdownMenuContent, DropdownMenuItem } from "@components/ui";
import { usePageCrumbs } from "@/components/shell";
import { EllipsisIcon } from "@components/icons";
import { useSkeletonGate } from "@lib/use-skeleton-gate";
import { useWeekStart } from "@lib/use-week-start";

import { docsSectionClassName } from "../../../knowledge/doc-collection";
import { MetaDot } from "../../goals/goal.ui";
import { countsFrom, endOfWeek, localToday } from "../counter-helpers";
import { CounterHistory } from "../counter-history";
import { CounterLinks } from "../counter-links";
import { CounterMonth } from "../counter-month";
import { CounterSettings } from "../counter-settings";
import { CounterStats } from "../counter-stats";
import { CounterToday } from "../counter-today";
import { useCounter, useCounterActions } from "../use-counters";

export default function CounterPage() {
  const { counterId } = useParams<{ counterId: string }>();
  const [month, setMonth] = useState(() => localToday().slice(0, 7));
  const { data, isPending, isError, isPlaceholderData } = useCounter(
    counterId,
    endOfWeek(localToday(), useWeekStart()),
    month,
  );
  usePageCrumbs(
    data
      ? [
          { label: "Counters", href: "/planning/counters" },
          { label: data.name },
        ]
      : null,
  );
  const gate = useSkeletonGate(isPending);

  if (gate.hold) return <div className="flex-1" />;
  if (gate.showSkeleton) return <CounterSkeleton />;
  if (isError || !data) {
    return (
      <p className="px-6 py-3 text-sm text-muted-foreground">
        Could not load this counter.{" "}
        <Link href="/planning/counters" className="underline">
          Back to counters
        </Link>
      </p>
    );
  }

  return (
    <section className={cn(docsSectionClassName(), gate.contentClassName)}>
      <CounterHeader counter={data} />
      <div className={GRID}>
        <div className={COLUMN}>
          <CounterToday counter={data} />
          <CounterStats counter={data} />
          <CounterMonth
            counter={data}
            month={month}
            isStale={isPlaceholderData}
            onMonthChange={setMonth}
          />
          <CounterHistory counter={data} />
        </div>
        <div className={COLUMN}>
          <CounterSettings counter={data} />
          <CounterLinks counter={data} />
        </div>
      </div>
    </section>
  );
}

function CounterHeader({ counter }: { counter: CounterDetail }) {
  const { setStatus } = useCounterActions(counter.id);
  const isArchived = counter.status === "archived";

  return (
    <>
      <header className="flex shrink-0 items-start gap-4">
        <h1 className="min-w-0 flex-1 break-words text-[26px] font-bold leading-[34px] tracking-[-0.022em]">
          {counter.name}
        </h1>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 text-muted-foreground"
              aria-label="Counter actions"
              loading={setStatus.isPending}
            >
              <EllipsisIcon size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onSelect={() =>
                setStatus.mutate(isArchived ? "active" : "archived")
              }
            >
              {isArchived ? "Restore counter" : "Archive counter"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <p className="mb-6 mt-2 flex shrink-0 flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        {isArchived ? (
          <>
            <span className="text-foreground">Archived</span>
            <MetaDot />
          </>
        ) : null}
        <span>{formatCounterRule(counter)}</span>
        <MetaDot />
        <span>{countsFrom(counter)}</span>
      </p>
    </>
  );
}

function CounterSkeleton() {
  return (
    <section
      className={docsSectionClassName()}
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-[34px] w-72 shrink-0" />
      <Skeleton className="mb-6 mt-2 h-5 w-56 shrink-0" />
      <div className={GRID}>
        <div className={COLUMN}>
          <Skeleton className="h-40 rounded-2xl" />
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-32 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-[340px] rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </section>
  );
}

const GRID = "grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]";

const COLUMN = "flex min-w-0 flex-col gap-4";
