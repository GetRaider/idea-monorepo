"use client";

import { useState } from "react";
import { DropdownMenu, DropdownMenuTrigger, Skeleton, cn } from "@repo/ui";
import type { Counter, CounterStatus } from "@repo/api/todex";

import { Button, DropdownMenuContent, DropdownMenuItem } from "@components/ui";
import { PageHeader } from "@/components/shell";
import { CounterIcon, EllipsisIcon, NewIcon } from "@components/icons";
import { EmptyCard } from "@components/empty-state";
import { NewButton } from "@components/new-button";
import { staleContentClassName } from "@lib/stale-content";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { docsSectionClassName } from "../../knowledge/doc-collection";
import { CounterSections, CURRENT_WEEK_LABEL } from "./counter-sections";
import { WeekNav } from "./counter-week";
import { CreateCounterDialog } from "./create-counter-dialog";
import { SectionNameDialog } from "./section-name-dialog";
import {
  useCounterActions,
  useCounterList,
  useCounterSections,
  useSectionActions,
} from "./use-counters";
import { useWeekWindow, type WeekWindow } from "./use-week-window";

export default function CountersPage() {
  const [status, setStatus] = useState<CounterStatus>("active");
  const [creating, setCreating] = useState<Creating | null>(null);
  const week = useWeekWindow();
  const isArchive = status === "archived";

  return (
    <section className={docsSectionClassName()}>
      <PageHeader
        title={isArchive ? "Archived counters" : "Counters"}
        actions={
          isArchive ? (
            <Button variant="secondary" onClick={() => setStatus("active")}>
              Back to counters
            </Button>
          ) : (
            <>
              <WeekNav week={week} />
              <ListMenu onShowArchive={() => setStatus("archived")} />
              <Button
                variant="secondary"
                onClick={() => setCreating({ kind: "section" })}
              >
                <NewIcon size={16} />
                New section
              </Button>
              <NewButton
                onClick={() =>
                  setCreating({ kind: "counter", sectionId: null })
                }
              >
                New counter
              </NewButton>
            </>
          )
        }
      />
      <CounterList status={status} week={week} onCreate={setCreating} />
      {creating?.kind === "section" ? (
        <NewSectionDialog onClose={() => setCreating(null)} />
      ) : null}
      {creating?.kind === "counter" ? (
        <CreateCounterDialog
          defaultSectionId={creating.sectionId}
          onClose={() => setCreating(null)}
        />
      ) : null}
    </section>
  );
}

function CounterList({ status, week, onCreate }: CounterListProps) {
  const { data, isPending, isError, isPlaceholderData } = useCounterList(
    status,
    week.until,
  );
  const sectionsQuery = useCounterSections();
  const sections = sectionsQuery.data;
  const gate = useSkeletonGate(isPending || sectionsQuery.isPending);

  if (gate.hold) return <div className="flex-1" />;
  if (gate.showSkeleton) return <CountersSkeleton />;
  if (isError || sectionsQuery.isError || !data || !sections) {
    return (
      <p className={cn("text-sm text-muted-foreground", gate.contentClassName)}>
        Could not load counters.
      </p>
    );
  }
  const isArchive = status === "archived";
  // Empty sections are still worth showing on the active list.
  if (data.length === 0 && (isArchive || sections.length === 0)) {
    return isArchive ? (
      <EmptyCard
        icon={CounterIcon}
        title="No archived counters"
        text="A counter you archive keeps its history and waits here."
      />
    ) : (
      <EmptyCard
        icon={CounterIcon}
        title="No counters yet"
        text="A counter shows how regularly you do something: mark each day, set a weekly target and watch the streak."
      >
        <Button onClick={() => onCreate({ kind: "counter", sectionId: null })}>
          New counter
        </Button>
      </EmptyCard>
    );
  }
  return (
    <div
      className={cn(
        gate.contentClassName,
        isPlaceholderData && staleContentClassName,
      )}
    >
      <CounterSections
        counters={data}
        sections={sections}
        {...(isArchive
          ? {
              renderAction: (counter: Counter) => (
                <RestoreButton counter={counter} />
              ),
            }
          : {
              progressLabel:
                week.weeksBack === 0 ? CURRENT_WEEK_LABEL : "average progress",
              onCreate: (sectionId: string | null) =>
                onCreate({ kind: "counter", sectionId }),
            })}
      />
    </div>
  );
}

function ListMenu({ onShowArchive }: { onShowArchive: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="size-[30px] text-muted-foreground"
          aria-label="Counter list options"
        >
          <EllipsisIcon size={16} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onShowArchive}>
          Show archived counters
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NewSectionDialog({ onClose }: { onClose: () => void }) {
  const { create } = useSectionActions();
  return (
    <SectionNameDialog
      isPending={create.isPending}
      onClose={onClose}
      onSubmit={(name) => create.mutate(name, { onSuccess: onClose })}
    />
  );
}

function RestoreButton({ counter }: { counter: Counter }) {
  const { setStatus, isPending } = useCounterActions(counter.id);
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={isPending}
      onClick={() => setStatus.mutate("active")}
    >
      Restore
    </Button>
  );
}

function CountersSkeleton() {
  return (
    <div
      className="rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-1.5 pb-1.5"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="flex min-h-[46px] items-center px-4">
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="rounded-[10px] border border-[#222226] bg-[#141416]">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex min-h-[62px] items-center gap-4 border-t border-[#222226] px-4 first:border-t-0"
          >
            <Skeleton className="h-3 w-40" />
            <div className="ml-auto flex gap-2">
              {Array.from({ length: 7 }, (_, day) => (
                <Skeleton key={day} className="mx-0.5 size-8 rounded-[9px]" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Which dialog is open; a new Counter remembers the section it starts in. */
type Creating =
  { kind: "section" } | { kind: "counter"; sectionId: string | null };

interface CounterListProps {
  status: CounterStatus;
  week: WeekWindow;
  onCreate: (creating: Creating) => void;
}
