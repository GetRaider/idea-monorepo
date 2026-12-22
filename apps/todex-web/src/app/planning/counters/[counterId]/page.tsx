"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button, Skeleton, cn } from "@repo/ui";
import { formatCounterRule } from "@repo/api/todex";
import type { CounterDetail } from "@repo/api/todex";

import { usePageCrumbs } from "@/components/shell";
import { staleContentClassName } from "@lib/stale-content";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { CounterFormDialog } from "../counter-form-dialog";
import { formatLocalDate } from "../counter-helpers";
import { CounterHistory } from "../counter-history";
import { CounterLinks } from "../counter-links";
import { CounterStatTiles } from "../counter-stat-tiles";
import { DayStrip } from "../day-strip";
import { useWeekWindow } from "../use-week-window";
import { useCounter, useCounterActions } from "../use-counters";
import {
  BackToToday,
  CounterWeekHeader,
  DayTrack,
  WeekArrow,
} from "../week-header";

export default function CounterPage() {
  const { counterId } = useParams<{ counterId: string }>();
  const week = useWeekWindow();
  const { data, isPending, isError, isPlaceholderData } = useCounter(
    counterId,
    week.until,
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
  if (gate.showSkeleton) return <CounterDetailSkeleton />;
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
    <div
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        gate.contentClassName,
        isPlaceholderData && staleContentClassName,
      )}
    >
      <CounterCard counter={data} week={week} />
    </div>
  );
}

function CounterDetailSkeleton() {
  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-8 overflow-auto px-6 pb-6 pt-3"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-wrap gap-4 rounded-2xl border border-border p-3">
        <div className="grid min-w-0 flex-[1_1_22rem] grid-cols-3 gap-2">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-16 rounded-xl" />
          ))}
        </div>
        <div className="flex min-w-0 flex-[999_1_22rem] flex-col gap-3 py-1">
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={index} className="mx-auto size-9 rounded-full" />
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={index} className="mx-auto size-9 rounded-full" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CounterCard({
  counter,
  week,
}: {
  counter: CounterDetail;
  week: ReturnType<typeof useWeekWindow>;
}) {
  const { update, setStatus, isPending } = useCounterActions(counter.id);
  const [isEditing, setIsEditing] = useState(false);
  const isArchived = counter.status === "archived";

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-8 overflow-auto px-6 pb-6 pt-3">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="flex min-w-0 items-center gap-3 text-2xl font-semibold tracking-tight">
            <Link
              href="/planning/counters"
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              Counters
            </Link>
            <span className="shrink-0 text-muted-foreground">›</span>
            <span className="truncate">{counter.name}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <BackToToday
              weeksBack={week.weeksBack}
              onChange={week.setWeeksBack}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsEditing(true)}
            >
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={isPending}
              onClick={() =>
                setStatus.mutate(isArchived ? "active" : "archived")
              }
            >
              {isArchived ? "Restore" : "Archive"}
            </Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {formatCounterRule(counter)} · {counter.timeZone}
          {isArchived ? " · Archived" : null}
        </p>
        {counter.pendingChange ? (
          <p className="text-sm text-amber-400">
            From {formatLocalDate(counter.pendingChange.effectiveDate)}:{" "}
            {formatCounterRule(counter.pendingChange)}
          </p>
        ) : null}
      </header>
      <div className="flex flex-wrap gap-4 rounded-2xl border border-border bg-white/[0.02] p-3">
        {/* Beside the days it keeps its width; on its own line it fills it. */}
        <div className="min-w-0 flex-[1_1_22rem]">
          <CounterStatTiles counter={counter} />
        </div>
        <div className="flex min-w-0 flex-[999_1_22rem] flex-col gap-2 py-1">
          <CounterWeekHeader
            days={counter.week}
            today={week.today}
            className="border-0 px-0"
          />
          <DayTrack
            before={
              <WeekArrow
                direction="earlier"
                weeksBack={week.weeksBack}
                onChange={week.setWeeksBack}
              />
            }
            after={
              <WeekArrow
                direction="later"
                weeksBack={week.weeksBack}
                onChange={week.setWeeksBack}
              />
            }
          >
            <DayStrip counter={counter} />
          </DayTrack>
        </div>
      </div>
      <CounterLinks counter={counter} />
      <CounterHistory counter={counter} />
      {isEditing ? (
        <CounterFormDialog
          counter={counter}
          isPending={update.isPending}
          onClose={() => setIsEditing(false)}
          onSubmit={(values) =>
            update.mutate(values, { onSuccess: () => setIsEditing(false) })
          }
        />
      ) : null}
    </section>
  );
}
