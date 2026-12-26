"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@repo/ui";
import { addDaysToDate, formatWallDate } from "@repo/api/todex";

import { EmptyState } from "@components/empty-state";
import { BarsIcon, ChevronIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
import { SpaceSwatch } from "@components/space-swatch";
import { todexClient } from "@lib/todex-client";

import { deviceTimeZone } from "./calendar-datetime";
import {
  formatSignedDuration,
  planClass,
  planHint,
  actualPercent,
  summarizeOverview,
  weekRange,
  type OverviewRow,
} from "./calendar-day-panel-helpers";
import { useCalendar } from "./calendar-provider";
import {
  SideCard,
  SideCardHeader,
  SideCardHint,
  sideIconButtonClassName,
} from "./calendar-side-card";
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
    <SideCard label="Time" className="min-h-0 flex-1 overflow-hidden">
      <SideCardHeader
        closeLabel="Close Time"
        onClose={() => setTimeOpen(false)}
      >
        <SegmentedControl
          label="Time span"
          value={span}
          options={SPAN_OPTIONS}
          onChange={setSpan}
        />
      </SideCardHeader>
      <div className="flex shrink-0 items-center justify-between border-b border-[#1f1f22] px-3 py-2.5">
        <button
          type="button"
          aria-label={`Previous ${span}`}
          className={sideIconButtonClassName}
          onClick={() => setDate(addDaysToDate(date, -step))}
        >
          <ChevronIcon size={14} className="rotate-180" />
        </button>
        <button
          type="button"
          className="rounded text-[13.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white/30"
          title="Back to today"
          onClick={() => setDate(today)}
        >
          {rangeLabel(range, span)}
        </button>
        <button
          type="button"
          aria-label={`Next ${span}`}
          className={sideIconButtonClassName}
          onClick={() => setDate(addDaysToDate(date, step))}
        >
          <ChevronIcon size={14} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {overview.isError ? (
          <p className="px-1.5 py-3 text-xs text-destructive">
            Could not load the time overview.
          </p>
        ) : null}
        {summary && summary.rows.length === 0 ? (
          <EmptyState
            size="lg"
            icon={BarsIcon}
            title="Nothing here yet"
            text="Allocate time to your Spaces, plan blocks or run a session to compare them."
          />
        ) : null}
        {summary?.rows.map((row) => (
          <SpaceTime key={row.spaceId} row={row} />
        ))}
        {summary && summary.rows.length > 0 ? (
          <SpaceTime row={{ ...summary.totals, name: "Total", plan: "even" }} />
        ) : null}
        {summary && span === "week" ? (
          <p className="px-1.5 pt-1 text-xs tabular-nums text-[#8d8d93]">
            Unallocated: {formatSignedDuration(summary.unallocated)} of 168:00
          </p>
        ) : null}
      </div>
      <SideCardHint>
        <span>Allocated comes from Time distribution.</span>
        <Link
          href="/calendar/distribution"
          className="shrink-0 rounded text-[12.5px] text-[#8d8d93] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
        >
          Edit
        </Link>
      </SideCardHint>
    </SideCard>
  );
}

/** A Space's row, or the total when it has no colour. */
function SpaceTime({ row }: { row: SpaceTimeRow }) {
  return (
    <section
      aria-label={`${row.name} time`}
      className={cn(
        "flex flex-col gap-2 border-t px-1.5 py-3 first:border-t-0",
        row.color ? "border-[#1a1a1d]" : "border-[#2e2e33]",
      )}
    >
      <h3 className="flex items-center gap-2 text-[13px] font-semibold">
        {row.color ? <SpaceSwatch color={row.color} /> : null}
        <span className="truncate">{row.name}</span>
      </h3>
      <dl className="grid grid-cols-4 gap-1.5">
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
          className={row.left < 0 ? "text-[#f0a0a0]" : undefined}
        />
      </dl>
      <div
        aria-hidden
        className="h-[3px] overflow-hidden rounded-sm bg-[#26262b]"
      >
        <div
          className="h-full w-[var(--todex-progress)] bg-[var(--todex-swatch)]"
          style={{
            ["--todex-progress" as string]: `${actualPercent(row)}%`,
            ["--todex-swatch" as string]: row.color ?? "#d8d8dc",
          }}
        />
      </div>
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
      <dt className="mb-0.5 text-[10.5px] font-medium text-[#76767d]">
        {label}
      </dt>
      <dd
        className={cn("text-[13px] font-semibold tabular-nums", className)}
        title={hint}
      >
        {value}
      </dd>
    </div>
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

const SPAN_OPTIONS = [
  { value: "day" as const, label: "Day" },
  { value: "week" as const, label: "Week" },
];

type SpaceTimeRow = Omit<OverviewRow, "spaceId" | "color"> & {
  color?: string;
};
