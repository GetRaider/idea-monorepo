"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, cn } from "@repo/ui";
import { addDaysToDate, formatWallDate } from "@repo/api/todex";

import { CloseIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { deviceTimeZone } from "./calendar-datetime";
import {
  formatSignedDuration,
  planClass,
  planHint,
  summarizeOverview,
  weekRange,
  type OverviewRow,
} from "./calendar-day-panel-helpers";
import { useCalendar } from "./calendar-provider";
import { formatDuration } from "./time-distribution-helpers";

/** Allocated / planned / actual / left per Space for one day or one week. */
export function CalendarDayPanel() {
  const {
    state: { boards },
    actions: { setTimeOpen },
  } = useCalendar();
  const timeZone = deviceTimeZone();
  const today = formatWallDate(new Date(), timeZone);
  const [span, setSpan] = useState<"day" | "week">("day");
  const [date, setDate] = useState(today);
  const range = span === "day" ? { from: date, to: date } : weekRange(date);
  const overview = useQuery({
    queryKey: ["calendar-overview", range.from, range.to, timeZone],
    queryFn: () => todexClient.calendar.overview({ ...range, timeZone }),
    refetchInterval: 60_000,
  });
  const summary = overview.data
    ? summarizeOverview(overview.data, boards)
    : null;
  const step = span === "day" ? 1 : 7;

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <div className="flex min-w-0 flex-1 rounded-lg bg-surface p-0.5">
          <SpanButton active={span === "day"} onClick={() => setSpan("day")}>
            Day
          </SpanButton>
          <SpanButton active={span === "week"} onClick={() => setSpan("week")}>
            Week
          </SpanButton>
        </div>
        <button
          type="button"
          aria-label="Close time panel"
          className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
          onClick={() => setTimeOpen(false)}
        >
          <CloseIcon size={14} />
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={span === "day" ? "Previous day" : "Previous week"}
          onClick={() => setDate(addDaysToDate(date, -step))}
        >
          ‹
        </Button>
        <button
          type="button"
          className="font-medium"
          title="Back to today"
          onClick={() => setDate(today)}
        >
          {rangeLabel(range, span)}
        </button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={span === "day" ? "Next day" : "Next week"}
          onClick={() => setDate(addDaysToDate(date, step))}
        >
          ›
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 pb-6">
        {overview.isError ? (
          <p className="text-xs text-destructive">
            Could not load the time overview.
          </p>
        ) : null}
        {summary && summary.rows.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No allocated, planned or tracked time for this {span}.
          </p>
        ) : null}
        {summary?.rows.map((row) => (
          <SpaceTime key={row.spaceId} row={row} />
        ))}
        {summary && summary.rows.length > 0 ? (
          <div className="mt-1 border-t border-border pt-2">
            <SpaceTime
              row={{
                spaceId: "total",
                name: "Total",
                color: "transparent",
                ...summary.totals,
                plan: "even",
              }}
            />
          </div>
        ) : null}
        {summary && span === "week" ? (
          <p className="text-xs text-muted-foreground">
            Unallocated: {formatSignedDuration(summary.unallocated)} of 168:00
          </p>
        ) : null}
      </div>
    </aside>
  );
}

function SpaceTime({ row }: { row: OverviewRow }) {
  return (
    <section className="flex flex-col gap-1" aria-label={`${row.name} time`}>
      <div className="flex items-center gap-1.5 text-sm font-medium">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: row.color }}
        />
        <span className="truncate">{row.name}</span>
      </div>
      <dl className="grid grid-cols-4 gap-1 text-xs">
        <Stat label="Allocated" value={formatDuration(row.allocated)} />
        <Stat
          label="Planned"
          value={formatDuration(row.planned)}
          className={planClass(row.plan)}
          hint={planHint(row.plan)}
        />
        <Stat label="Actual" value={formatDuration(row.actual)} />
        <Stat
          label="Left"
          value={formatSignedDuration(row.left)}
          className={row.left < 0 ? "text-destructive" : undefined}
        />
      </dl>
    </section>
  );
}

function Stat({
  label,
  value,
  className,
  hint,
}: {
  label: string;
  value: string;
  className?: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col">
      <dt className="text-[10px] text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums", className)} title={hint}>
        {value}
      </dd>
    </div>
  );
}

function SpanButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "flex-1 rounded-md px-2 py-1 text-xs",
        active ? "bg-background font-medium" : "text-muted-foreground",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function rangeLabel(range: { from: string; to: string }, span: "day" | "week") {
  const format = (date: string) =>
    new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
      weekday: span === "day" ? "short" : undefined,
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return span === "day"
    ? format(range.from)
    : `${format(range.from)} – ${format(range.to)}`;
}
