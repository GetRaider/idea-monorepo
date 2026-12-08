"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Skeleton,
  cn,
} from "@repo/ui";
import type { Counter, CounterStatus } from "@repo/api/todex";

import { NewButton } from "@components/new-button";
import { staleContentClassName } from "@lib/stale-content";
import { useSkeletonGate } from "@lib/use-skeleton-gate";

import { CounterFormDialog } from "./counter-form-dialog";
import { dayShare, formatLocalDate } from "./counter-helpers";
import { CounterSections } from "./counter-sections";
import { SectionNameDialog } from "./section-name-dialog";
import { useWeekWindow } from "./use-week-window";
import {
  useCounterActions,
  useCounterList,
  useCounterSections,
  useCreateCounter,
  useSectionActions,
} from "./use-counters";
import { BackToToday, CounterWeekHeader, WeekArrow } from "./week-header";

export default function CountersPage() {
  const router = useRouter();
  const [status, setStatus] = useState<CounterStatus>("active");
  // Which dialog is open; a new counter remembers the section it starts in.
  const [creating, setCreating] = useState<Creating | null>(null);
  const createAfterClose = useRef<Creating | null>(null);
  const { weeksBack, setWeeksBack, today, until } = useWeekWindow();
  // A column of the week, so the choice stays put while browsing weeks.
  const [selectedColumn, setSelectedColumn] = useState<number | null>(null);
  const { data, isPending, isError, isPlaceholderData } = useCounterList(
    status,
    until,
  );
  const sectionsQuery = useCounterSections();
  const listGate = useSkeletonGate(isPending || sectionsQuery.isPending);
  const sectionActions = useSectionActions();
  const createCounter = useCreateCounter((counterId) => {
    setCreating(null);
    router.push(`/planning/counters/${counterId}`);
  });

  // A dialog opens once the menu is gone, or the menu takes focus back.
  function openDialogAfterClose(event: Event) {
    const next = createAfterClose.current;
    if (!next) return;
    createAfterClose.current = null;
    event.preventDefault();
    setCreating(next);
  }

  function renderList() {
    if (listGate.hold) return <div className="flex-1" />;
    if (listGate.showSkeleton) return <CountersSkeleton />;
    if (isError || sectionsQuery.isError) {
      return (
        <p
          className={cn(
            "text-sm text-muted-foreground",
            listGate.contentClassName,
          )}
        >
          Could not load counters.
        </p>
      );
    }
    const sections = sectionsQuery.data;
    const days = data[0]?.week;
    // Empty sections are still worth showing on the active list.
    if (!days && (status === "archived" || sections.length === 0)) {
      return (
        <p className="text-sm text-muted-foreground">
          {status === "active"
            ? "No counters yet. Add one to track how regularly you do something."
            : "No archived counters."}
        </p>
      );
    }
    if (status === "archived") {
      return (
        <div
          className={cn(
            listGate.contentClassName,
            isPlaceholderData && staleContentClassName,
          )}
        >
          <CounterSections
            counters={data}
            sections={sections}
            renderAction={(counter) => <RestoreButton counter={counter} />}
          />
        </div>
      );
    }
    const selectedDate =
      selectedColumn === null ? undefined : days?.[selectedColumn]?.date;
    const hasScheduled =
      selectedColumn === null ||
      data.some((counter) => counter.week[selectedColumn]?.tracked);
    return (
      <div
        className={cn(
          "flex flex-col gap-4",
          listGate.contentClassName,
          isPlaceholderData && staleContentClassName,
        )}
      >
        {days ? (
          <CounterWeekHeader
            days={days}
            today={today}
            ringShare={(column) => dayShare(data, column)}
            selectedColumn={selectedColumn}
            onSelect={(column) =>
              setSelectedColumn(column === selectedColumn ? null : column)
            }
            before={
              <WeekArrow
                direction="earlier"
                weeksBack={weeksBack}
                onChange={setWeeksBack}
              />
            }
            after={
              <WeekArrow
                direction="later"
                weeksBack={weeksBack}
                onChange={setWeeksBack}
              />
            }
            className="rounded-2xl border-border bg-white/[0.02] py-3"
          />
        ) : null}
        {selectedDate ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p aria-live="polite" className="text-muted-foreground">
              {hasScheduled ? "Scheduled on" : "Nothing is scheduled on"}{" "}
              {formatLocalDate(selectedDate)}
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedColumn(null)}
            >
              Show all
            </Button>
          </div>
        ) : null}
        <CounterSections
          counters={data}
          sections={sections}
          selectedColumn={days ? selectedColumn : null}
          onCreate={(sectionId) => setCreating({ kind: "counter", sectionId })}
        />
      </div>
    );
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto px-6 pb-6 pt-3">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Counters</h1>
        <div className="flex flex-wrap items-center gap-4">
          {status === "active" ? (
            <BackToToday
              weeksBack={weeksBack}
              onChange={(next) => {
                setWeeksBack(next);
                setSelectedColumn(null);
              }}
            />
          ) : null}
          <div role="group" aria-label="Counter status" className="flex gap-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.status}
                type="button"
                aria-pressed={status === tab.status}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm",
                  status === tab.status
                    ? "bg-surface text-foreground"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
                onClick={() => setStatus(tab.status)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <NewButton />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onCloseAutoFocus={openDialogAfterClose}
            >
              <DropdownMenuItem
                onSelect={() => {
                  createAfterClose.current = {
                    kind: "counter",
                    sectionId: null,
                  };
                }}
              >
                Counter
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  createAfterClose.current = { kind: "section" };
                }}
              >
                Section
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {renderList()}
      {creating?.kind === "section" ? (
        <SectionNameDialog
          isPending={sectionActions.create.isPending}
          onClose={() => setCreating(null)}
          onSubmit={(name) =>
            sectionActions.create.mutate(name, {
              onSuccess: () => {
                setCreating(null);
                // Sections are listed on the active tab only.
                setStatus("active");
              },
            })
          }
        />
      ) : null}
      {creating?.kind === "counter" ? (
        <CounterFormDialog
          defaultSectionId={creating.sectionId}
          isPending={createCounter.isPending}
          onClose={() => setCreating(null)}
          onSubmit={(values) =>
            createCounter.mutate({
              ...values,
              showInToday: true,
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            })
          }
        />
      ) : null}
    </section>
  );
}

function CountersSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-7 gap-2 py-3">
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} className="mx-auto size-9 rounded-full" />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-4 rounded-2xl border border-border px-3 py-3"
        >
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-40" />
          <div className="ml-auto grid w-[15.75rem] shrink-0 grid-cols-7">
            {Array.from({ length: 7 }, (_, day) => (
              <Skeleton key={day} className="mx-auto size-7 rounded-full" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function RestoreButton({ counter }: { counter: Counter }) {
  const { setStatus, isPending } = useCounterActions(counter.id);
  return (
    <Button
      size="sm"
      variant="outline"
      loading={isPending}
      onClick={() => setStatus.mutate("active")}
    >
      Restore
    </Button>
  );
}

const STATUS_TABS = [
  { status: "active", label: "Active" },
  { status: "archived", label: "Archived" },
] as const;

type Creating =
  { kind: "section" } | { kind: "counter"; sectionId: string | null };
