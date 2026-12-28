"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Collapsible,
  CollapsibleContent,
  Select,
  SelectValue,
  Spinner,
  cn,
} from "@repo/ui";
import {
  MINUTES_PER_DAY,
  formatWallDate,
  type AllocationTier,
  type DayBounds,
  type Space,
  type SpaceDistribution,
  type TimeDistribution,
} from "@repo/api/todex";

import {
  Button,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@components/ui";
import { toast } from "@lib/toast";
import { EmptyState } from "@components/empty-state";
import { ChevronIcon, LayersIcon } from "@components/icons";
import {
  pageCanvasClassName,
  pageTitleClassName,
  usePageCrumbs,
} from "@components/shell";
import { formatMinuteOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useWeekStart } from "@lib/use-week-start";
import { orderWeek } from "@lib/week";
import { useTimeFormat } from "@lib/use-time-format";

import { useSpaceDialogs } from "../planning/space-dialogs";
import { SpaceTile } from "../planning/space-tile";
import { TaskCard } from "../planning/task-section.ui";
import { useUserPreferences } from "../settings/use-calendar-enabled";
import { deviceTimeZone } from "./calendar-datetime";
import {
  planClass,
  planHint,
  plannedByWeekday,
  planStatus,
  weekRange,
} from "./calendar-day-panel-helpers";
import {
  DISTRIBUTION_QUERY_KEY,
  syncDraftSpaces,
  WEEKDAY_LABELS,
  WEEK_ORDER,
  distributionTotals,
  formatDuration,
  parseClock,
  parseDuration,
  setAllocationLimit,
  setAllocationMinutes,
  shortNights,
} from "./time-distribution-helpers";
import { AnchorSelect, useAnchorSeries } from "./calendar-day-anchors";

const NO_TIER = "none";
const TIER_OPTIONS: { value: AllocationTier; label: string }[] = [
  { value: "p0", label: "P0" },
  { value: "p1", label: "P1" },
  { value: "p2", label: "P2" },
  { value: "p3", label: "P3" },
];
const GRID_COLUMNS =
  "grid grid-cols-[minmax(180px,1.6fr)_120px_repeat(7,minmax(64px,1fr))_76px] items-center gap-x-2";

export function TimeDistributionPage() {
  usePageCrumbs([
    { label: "Calendar", href: "/calendar" },
    { label: "Time distribution" },
  ]);
  const weekOrder = useWeekOrder();
  const { openCreateSpace } = useSpaceDialogs();
  const queryClient = useQueryClient();
  const distributionQuery = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
    // Spaces may have been added since the cached copy.
    refetchOnMount: "always",
  });
  const spacesQuery = useQuery({
    queryKey: ["boards"],
    queryFn: () => todexClient.spaces.list(),
  });
  const timeZone = deviceTimeZone();
  const thisWeek = weekRange(formatWallDate(new Date(), timeZone));
  const preferences = useUserPreferences();
  const seriesQuery = useAnchorSeries();
  const overviewQuery = useQuery({
    queryKey: ["calendar-overview", thisWeek.from, thisWeek.to, timeZone],
    queryFn: () => todexClient.calendar.overview({ ...thisWeek, timeZone }),
  });
  const [draft, setDraft] = useState<TimeDistribution | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fresh = distributionQuery.data;
    if (!fresh) return;
    // Spaces created or deleted elsewhere show up without discarding edits.
    setDraft((current) => (current ? syncDraftSpaces(current, fresh) : fresh));
  }, [distributionQuery.data]);

  const save = useMutation({
    mutationFn: (next: TimeDistribution) =>
      todexClient.calendar.distribution.update(next),
    onSuccess: (saved) => {
      queryClient.setQueryData(DISTRIBUTION_QUERY_KEY, saved);
      void queryClient.invalidateQueries({ queryKey: ["calendar-overview"] });
      setDraft(saved);
      toast.success("Time distribution saved");
    },
    onError: (error) => toast.error(error.message),
  });
  const savingDistribution = save.isPending;

  if (distributionQuery.isError || spacesQuery.isError) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">
          Could not load the time distribution.
        </p>
      </PageShell>
    );
  }
  if (!draft || !spacesQuery.data) {
    return (
      <PageShell>
        <Spinner delay={150} className="flex-1" />
      </PageShell>
    );
  }

  const spacesById = new Map(
    spacesQuery.data.map((space) => [space.id, space]),
  );
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(distributionQuery.data);
  const totals = distributionTotals(draft.spaces);
  const sleepMin = preferences.data?.sleepMinMinutes ?? null;
  const nights =
    sleepMin === null ? [] : shortNights(draft.dayBounds, sleepMin);

  function updateSpace(
    spaceId: string,
    change: (space: SpaceDistribution) => SpaceDistribution,
  ) {
    setDraft(
      (current) =>
        current && {
          ...current,
          spaces: current.spaces.map((space) =>
            space.spaceId === spaceId ? change(space) : space,
          ),
        },
    );
  }

  /** Anchors apply to every weekday; the fixed times stay the fallback. */
  function setAnchor(
    field: "startAnchorEventId" | "endAnchorEventId",
    eventId: string | null,
  ) {
    setDraft(
      (current) =>
        current && {
          ...current,
          dayBounds: current.dayBounds.map((bounds) => ({
            ...bounds,
            [field]: eventId,
          })),
        },
    );
  }

  function updateBounds(weekday: number, change: Partial<DayBounds>) {
    setDraft(
      (current) =>
        current && {
          ...current,
          dayBounds: current.dayBounds.map((bounds) =>
            bounds.weekday === weekday ? { ...bounds, ...change } : bounds,
          ),
        },
    );
  }

  function toggle(spaceId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(spaceId)) next.delete(spaceId);
      else next.add(spaceId);
      return next;
    });
  }

  return (
    <PageShell
      actions={
        <>
          <Button
            variant="ghost"
            size="sm"
            disabled={!dirty || savingDistribution}
            onClick={() => setDraft(distributionQuery.data ?? null)}
          >
            Discard
          </Button>
          <Button
            size="sm"
            loading={save.isPending}
            disabled={!dirty}
            onClick={() => save.mutate(draft)}
          >
            Save
          </Button>
        </>
      }
    >
      <SectionCard
        title="Plannable hours"
        description="Autoscale only plans inside these hours"
      >
        <div className={cn(GRID_COLUMNS, "pb-2 text-xs text-muted-foreground")}>
          <span />
          <span />
          {weekOrder.map((weekday) => (
            <span key={weekday} className="text-center">
              {WEEKDAY_LABELS[weekday]}
            </span>
          ))}
          <span className="text-right">Week</span>
        </div>

        <BoundsRow
          label="From"
          dayBounds={draft.dayBounds}
          read={(bounds) => bounds.startMinute}
          parse={(text, bounds) => {
            const start = parseClock(text);
            return start !== null && start < bounds.endMinute ? start : null;
          }}
          onChange={(weekday, startMinute) =>
            updateBounds(weekday, { startMinute })
          }
        />
        <BoundsRow
          label="Until"
          dayBounds={draft.dayBounds}
          read={(bounds) => bounds.endMinute}
          parse={(text, bounds) => parseClock(text, bounds.startMinute)}
          onChange={(weekday, endMinute) =>
            updateBounds(weekday, { endMinute })
          }
          hint={(bounds) => (bounds.endMinute > MINUTES_PER_DAY ? "+1" : null)}
        />
        <div className={cn(GRID_COLUMNS, "py-0.5")}>
          <span
            className="text-muted-foreground"
            title="How much of the day goes to tasks"
          >
            Execution hours
          </span>
          <span />
          {weekOrder.map((weekday) => (
            <DurationCell
              key={weekday}
              label={`Execution hours on ${WEEKDAY_LABELS[weekday]}`}
              minutes={executionMinutesOf(draft.dayBounds, weekday)}
              onCommit={(minutes) =>
                updateBounds(weekday, {
                  executionMinutes: minutes > 0 ? minutes : undefined,
                })
              }
            />
          ))}
          <span className="text-right tabular-nums">
            {formatDuration(
              weekOrder.reduce<number>(
                (total, weekday) =>
                  total + executionMinutesOf(draft.dayBounds, weekday),
                0,
              ),
            )}
          </span>
        </div>
        <p className="py-1 text-xs text-muted-foreground">
          Execution hours are how much of the day goes to tasks. Today&apos;s
          capacity uses them, or less when calendar events without tasks leave
          less time. Empty days use the allocated hours below.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3 py-1 text-xs text-muted-foreground">
          <AnchorSelect
            label="Starts with"
            value={draft.dayBounds[0]?.startAnchorEventId ?? null}
            series={seriesQuery.data ?? []}
            onChange={(eventId) => setAnchor("startAnchorEventId", eventId)}
          />
          <AnchorSelect
            label="Ends with"
            value={draft.dayBounds[0]?.endAnchorEventId ?? null}
            series={seriesQuery.data ?? []}
            onChange={(eventId) => setAnchor("endAnchorEventId", eventId)}
          />
        </div>
        {nights.length > 0 && sleepMin !== null ? (
          <p role="status" className="px-1 py-1 text-xs text-amber-500">
            Sleep under your {formatDuration(sleepMin)} minimum:{" "}
            {nights
              .map(
                (night) =>
                  `${WEEKDAY_LABELS[night.weekday]} → ${WEEKDAY_LABELS[(night.weekday + 1) % 7]} ${formatDuration(night.minutes)}`,
              )
              .join(", ")}
          </p>
        ) : null}
      </SectionCard>
      <SectionCard
        title="Hours per day"
        description="Type hours, e.g. 1:30. New Spaces appear here on their own."
      >
        <div className={cn(GRID_COLUMNS, "pb-2 text-xs text-muted-foreground")}>
          <span>Space</span>
          <span>Tier</span>
          {weekOrder.map((weekday) => (
            <span key={weekday} className="text-center">
              {WEEKDAY_LABELS[weekday]}
            </span>
          ))}
          <span className="text-right">Week</span>
        </div>
        {draft.spaces.length === 0 ? (
          <EmptyState
            icon={LayersIcon}
            title="No Spaces to share time between"
            text="Create a Space and decide how much of each weekday it gets."
          >
            <Button onClick={() => openCreateSpace()}>New Space</Button>
          </EmptyState>
        ) : null}
        {draft.spaces.map((distribution) => (
          <SpaceRows
            key={distribution.spaceId}
            distribution={distribution}
            space={spacesById.get(distribution.spaceId)}
            weekTotal={totals.bySpace.get(distribution.spaceId) ?? 0}
            planned={
              overviewQuery.data
                ? plannedByWeekday(overviewQuery.data, distribution.spaceId)
                : null
            }
            expanded={expanded.has(distribution.spaceId)}
            onToggle={() => toggle(distribution.spaceId)}
            onChange={(change) => updateSpace(distribution.spaceId, change)}
          />
        ))}

        <div className="my-2 border-t border-[#222226]" />
        <div className={cn(GRID_COLUMNS, "py-1 font-medium")}>
          <span>Allocated</span>
          <span />
          {weekOrder.map((weekday) => (
            <span key={weekday} className="text-center tabular-nums">
              {formatDuration(totals.byWeekday[weekday] ?? 0)}
            </span>
          ))}
          <span className="text-right tabular-nums">
            {formatDuration(totals.week)}
          </span>
        </div>
        <div className={cn(GRID_COLUMNS, "py-1 text-muted-foreground")}>
          <span>Unallocated of 24 h / 168 h</span>
          <span />
          {weekOrder.map((weekday) => (
            <SignedDuration
              key={weekday}
              minutes={MINUTES_PER_DAY - (totals.byWeekday[weekday] ?? 0)}
            />
          ))}
          <SignedDuration minutes={totals.unallocated} className="text-right" />
        </div>
      </SectionCard>
    </PageShell>
  );
}

function executionMinutesOf(dayBounds: DayBounds[], weekday: number) {
  return (
    dayBounds.find((bounds) => bounds.weekday === weekday)?.executionMinutes ??
    0
  );
}

function useWeekOrder() {
  return orderWeek(WEEK_ORDER, useWeekStart());
}

function PageShell({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-auto",
        pageCanvasClassName,
      )}
    >
      <div className="mb-2 flex min-h-[30px] flex-wrap items-center gap-x-3.5 gap-y-2">
        <h1 className={cn(pageTitleClassName, "shrink-0")}>
          Time distribution
        </h1>
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
          How many hours each Space gets per weekday
        </p>
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      </div>
      {children}
    </section>
  );
}

/** A titled card on the page, scrolling sideways on narrow screens. */
function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <TaskCard
      label={title}
      className="shrink-0"
      header={
        <>
          <h2 className="shrink-0 text-[15px] font-semibold leading-none">
            {title}
          </h2>
          <p className="ml-auto truncate pl-4 text-[12.5px] text-muted-foreground">
            {description}
          </p>
        </>
      }
      contentClassName="overflow-x-auto"
    >
      <div className="min-w-[860px] px-4 py-3 text-[13.5px]">{children}</div>
    </TaskCard>
  );
}

function SpaceRows({
  distribution,
  space,
  weekTotal,
  planned,
  expanded,
  onToggle,
  onChange,
}: {
  distribution: SpaceDistribution;
  space: Space | undefined;
  weekTotal: number;
  /** This week's planned minutes per weekday; null while loading. */
  planned: Map<number, number> | null;
  expanded: boolean;
  onToggle: () => void;
  onChange: (change: (space: SpaceDistribution) => SpaceDistribution) => void;
}) {
  const weekOrder = useWeekOrder();
  const name = space?.name ?? "Unknown space";
  const allocationOf = (weekday: number) =>
    distribution.allocations.find(
      (allocation) => allocation.weekday === weekday,
    );

  return (
    <div className="py-0.5">
      <div className={GRID_COLUMNS}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? "Hide" : "Show"} floors and caps for ${name}`}
          className="flex min-w-0 items-center gap-2 rounded-md py-1 text-left hover:text-foreground"
          onClick={onToggle}
        >
          <ChevronIcon
            size={12}
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-base ease-out-soft motion-reduce:transition-none",
              expanded && "rotate-90",
            )}
          />
          {space ? <SpaceTile space={space} size={20} /> : null}
          <span className="truncate">{name}</span>
        </button>
        <Select
          value={distribution.tier ?? NO_TIER}
          onValueChange={(value) =>
            onChange((current) => ({
              ...current,
              tier: value === NO_TIER ? null : (value as AllocationTier),
            }))
          }
        >
          <SelectTrigger aria-label={`Tier for ${name}`} className="h-8">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_TIER}>No tier</SelectItem>
            {TIER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {weekOrder.map((weekday) => (
          <DurationCell
            key={weekday}
            label={`${name} on ${WEEKDAY_LABELS[weekday]}`}
            minutes={allocationOf(weekday)?.minutes ?? 0}
            onCommit={(minutes) =>
              onChange((current) => ({
                ...current,
                allocations: setAllocationMinutes(
                  current.allocations,
                  weekday,
                  minutes,
                ),
              }))
            }
          />
        ))}
        <span className="text-right tabular-nums">
          {formatDuration(weekTotal)}
        </span>
      </div>
      {planned && (planned.size > 0 || weekTotal > 0) ? (
        <div className={cn(GRID_COLUMNS, "text-xs text-muted-foreground")}>
          <span className="pl-9">Planned this week</span>
          <span />
          {weekOrder.map((weekday) => {
            const minutes = planned.get(weekday) ?? 0;
            const plan = planStatus(
              minutes,
              allocationOf(weekday)?.minutes ?? 0,
            );
            return (
              <span
                key={weekday}
                className={cn("text-center tabular-nums", planClass(plan))}
                title={planHint(plan)}
                aria-label={`${name} planned on ${WEEKDAY_LABELS[weekday]}: ${formatDuration(minutes)}`}
              >
                {formatDuration(minutes)}
              </span>
            );
          })}
          <span className="text-right tabular-nums">
            {formatDuration(
              [...planned.values()].reduce((sum, value) => sum + value, 0),
            )}
          </span>
        </div>
      ) : null}
      <Collapsible open={expanded}>
        <CollapsibleContent>
          {(["minMinutes", "maxMinutes"] as const).map((limit) => (
            <div
              key={limit}
              className={cn(GRID_COLUMNS, "text-xs text-muted-foreground")}
            >
              <span className="pl-9">
                {limit === "minMinutes" ? "Floor" : "Cap"}
              </span>
              <span />
              {weekOrder.map((weekday) => {
                const allocation = allocationOf(weekday);
                if (!allocation)
                  return (
                    <span key={weekday} className="text-center">
                      –
                    </span>
                  );
                return (
                  <DurationCell
                    key={weekday}
                    compact
                    label={`${name} ${limit === "minMinutes" ? "floor" : "cap"} on ${WEEKDAY_LABELS[weekday]}`}
                    minutes={allocation[limit]}
                    onCommit={(minutes) =>
                      onChange((current) => ({
                        ...current,
                        allocations: setAllocationLimit(
                          current.allocations,
                          weekday,
                          limit,
                          minutes,
                        ),
                      }))
                    }
                  />
                );
              })}
              <span />
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function BoundsRow({
  label,
  dayBounds,
  read,
  parse,
  onChange,
  hint,
}: {
  label: string;
  dayBounds: DayBounds[];
  read: (bounds: DayBounds) => number;
  parse: (text: string, bounds: DayBounds) => number | null;
  onChange: (weekday: number, minutes: number) => void;
  hint?: (bounds: DayBounds) => string | null;
}) {
  const weekOrder = useWeekOrder();
  const timeFormat = useTimeFormat();
  return (
    <div className={cn(GRID_COLUMNS, "py-0.5")}>
      <span className="text-muted-foreground">{label}</span>
      <span />
      {weekOrder.map((weekday) => {
        const bounds = dayBounds.find((entry) => entry.weekday === weekday);
        if (!bounds) return <span key={weekday} />;
        return (
          <TextCell
            key={weekday}
            label={`${label} on ${WEEKDAY_LABELS[weekday]}`}
            value={formatMinuteOfDay(read(bounds), timeFormat)}
            suffix={hint?.(bounds) ?? null}
            inputMode="text"
            invalidMessage="Enter a time like 14:30 or 2:30 pm; the day must end after it starts"
            parse={(text) => parse(text, bounds)}
            onCommit={(minutes) => onChange(weekday, minutes)}
          />
        );
      })}
      <span />
    </div>
  );
}

function DurationCell({
  label,
  minutes,
  compact = false,
  onCommit,
}: {
  label: string;
  minutes: number;
  compact?: boolean;
  onCommit: (minutes: number) => void;
}) {
  return (
    <TextCell
      label={label}
      compact={compact}
      value={minutes > 0 || compact ? formatDuration(minutes) : ""}
      placeholder="–"
      invalidMessage="Enter a duration as h:mm, up to 24:00"
      parse={parseDuration}
      onCommit={onCommit}
    />
  );
}

/** A small text field that keeps what is typed and commits a parsed value on blur or Enter. */
function TextCell({
  label,
  value,
  placeholder,
  suffix = null,
  compact = false,
  inputMode = "numeric",
  invalidMessage,
  parse,
  onCommit,
}: {
  label: string;
  value: string;
  invalidMessage: string;
  placeholder?: string;
  suffix?: string | null;
  compact?: boolean;
  inputMode?: "numeric" | "text";
  parse: (text: string) => number | null;
  onCommit: (minutes: number) => void;
}) {
  const [text, setText] = useState(value);

  useEffect(() => {
    setText(value);
  }, [value]);

  // An entry that can't be read goes back to the saved value, so Save never
  // keeps a value other than the one on screen.
  function commit() {
    if (text === value) return;
    const parsed = parse(text);
    if (parsed === null) {
      setText(value);
      toast.error(invalidMessage);
      return;
    }
    onCommit(parsed);
  }

  return (
    <span className="relative flex items-center">
      <input
        aria-label={label}
        inputMode={inputMode}
        value={text}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-lg border border-[#26262b] bg-[#0b0b0d] px-1 text-center tabular-nums outline-none placeholder:text-[#6f6f76]",
          "hover:border-[#3a3a40] focus:border-[#535359]",
          compact ? "h-7 text-xs" : "h-[30px]",
        )}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") setText(value);
        }}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-0.5 text-[10px] text-muted-foreground">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}

function SignedDuration({
  minutes,
  className,
}: {
  minutes: number;
  className?: string;
}) {
  const over = minutes < 0;
  return (
    <span
      className={cn(
        "text-center tabular-nums",
        over ? "text-[#f08a84]" : "",
        className,
      )}
    >
      {over ? `−${formatDuration(-minutes)}` : formatDuration(minutes)}
    </span>
  );
}

/** Picks a repeating event that sets the day's start or end; "Fixed time" uses the rows above. */
