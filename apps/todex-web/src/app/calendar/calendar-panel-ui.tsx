"use client";

import type { ReactNode, Ref } from "react";
import { ChevronRight, Maximize2, X, type LucideIcon } from "lucide-react";
import { cn } from "@repo/ui";
import type { CalendarRsvpStatus } from "@repo/api/todex";

import { DatePicker } from "../planning/task-pickers";
import {
  combineLocalDateAndTime,
  isoToDateInput,
  isoToLocalTimeInput,
} from "../planning/task-helpers";

import { formatDurationLabel } from "./calendar-datetime";

/** Borderless control that shows a surface only on hover/focus, like a calendar detail row. */
export const GHOST_FIELD =
  "h-8 w-full min-w-0 rounded-md bg-transparent px-2 text-sm text-foreground outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent";

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240] as const;

/** Right-hand calendar panel: one header, a scrolling body and an optional pinned footer. */
export function SidePanel({
  title,
  onClose,
  closeLabel = "Close",
  actions,
  header,
  footer,
  children,
  className,
}: {
  title?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  /** Icon buttons placed before the close button. */
  actions?: ReactNode;
  /** Replaces the title, e.g. with tabs. */
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside className={cn(PANEL_ASIDE, className)}>
      <PanelHeader
        title={header ?? title}
        actions={actions}
        closeLabel={closeLabel}
        onClose={onClose}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {children}
      </div>
      {footer ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-border px-4 py-3">
          {footer}
        </div>
      ) : null}
    </aside>
  );
}

/** Header row every right-hand calendar panel uses. */
export function PanelHeader({
  title,
  actions,
  closeLabel = "Close",
  onClose,
}: {
  title: ReactNode;
  actions?: ReactNode;
  closeLabel?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-3">
      <div className="min-w-0 flex-1 truncate text-sm font-semibold">
        {title}
      </div>
      {actions}
      <PanelIconButton label={closeLabel} onClick={onClose}>
        <X size={16} />
      </PanelIconButton>
    </div>
  );
}

export const PANEL_ASIDE =
  "flex w-[22rem] shrink-0 flex-col border-l border-border bg-background";

export function PanelIconButton({
  label,
  onClick,
  children,
  tone = "default",
  disabled,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  tone?: "default" | "danger";
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent disabled:opacity-40",
        tone === "danger" ? "hover:text-destructive" : "hover:text-foreground",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Icon gutter + content, the basic line of an event's details. */
export function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-start gap-x-3">
      <Icon
        size={16}
        aria-label={label}
        className="mt-2 text-muted-foreground"
      />
      <div className="flex min-w-0 flex-col gap-1">{children}</div>
    </div>
  );
}

/** Large borderless title, the first thing read in a card or panel. */
export function TitleField({
  value,
  placeholder = "Add title",
  disabled,
  autoFocus,
  onChange,
}: {
  value: string;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <input
      value={value}
      aria-label="Title"
      placeholder={placeholder}
      disabled={disabled}
      autoFocus={autoFocus}
      className="h-10 w-full min-w-0 rounded-md bg-transparent px-2 text-lg font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground hover:bg-accent/60 focus-visible:bg-accent/60 disabled:hover:bg-transparent"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** Date, start – end and a duration in one compact block (same in cards and panels). */
export function WhenEditor({
  start,
  end,
  allDay,
  disabled,
  onChange,
}: {
  start: string;
  end: string;
  allDay: boolean;
  disabled?: boolean;
  onChange: (range: { start: string; end: string }) => void;
}) {
  const minutes = Math.max(
    15,
    Math.round((Date.parse(end) - Date.parse(start)) / 60_000),
  );
  const choices = DURATION_OPTIONS.some((option) => option === minutes)
    ? DURATION_OPTIONS
    : [minutes, ...DURATION_OPTIONS].sort((left, right) => left - right);
  const date = isoToDateInput(start);

  function moveStart(dateValue: string, timeValue: string) {
    const iso = combineLocalDateAndTime(dateValue, timeValue || "00:00");
    if (!iso) return;
    const nextStart = new Date(iso);
    onChange({
      start: nextStart.toISOString(),
      end: new Date(nextStart.getTime() + minutes * 60_000).toISOString(),
    });
  }

  function moveEnd(timeValue: string) {
    const iso = combineLocalDateAndTime(date, timeValue);
    if (!iso) return;
    let nextEnd = new Date(iso);
    // An end before the start means the event runs past midnight.
    if (nextEnd.getTime() <= Date.parse(start)) {
      nextEnd = new Date(nextEnd.getTime() + 24 * 60 * 60_000);
    }
    onChange({ start, end: nextEnd.toISOString() });
  }

  return (
    <>
      <DatePicker
        appearance="plain"
        emptyLabel="Date"
        value={date}
        disabled={disabled}
        label={formatLongDay(start)}
        triggerClassName={cn(GHOST_FIELD, "justify-start font-medium")}
        onChange={(next) => {
          if (next) moveStart(next, isoToLocalTimeInput(start));
        }}
      />
      {allDay ? (
        <span className="px-2 text-sm text-muted-foreground">All day</span>
      ) : (
        <div className="flex items-center gap-0.5 text-sm">
          <input
            type="time"
            aria-label="Start time"
            disabled={disabled}
            value={isoToLocalTimeInput(start)}
            className={cn(GHOST_FIELD, "w-auto tabular-nums")}
            onChange={(event) => moveStart(date, event.target.value)}
          />
          <span className="text-muted-foreground">–</span>
          <input
            type="time"
            aria-label="End time"
            disabled={disabled}
            value={isoToLocalTimeInput(end)}
            className={cn(GHOST_FIELD, "w-auto tabular-nums")}
            onChange={(event) => moveEnd(event.target.value)}
          />
          <select
            aria-label="Duration"
            disabled={disabled}
            value={minutes}
            className={cn(
              GHOST_FIELD,
              "ml-auto w-auto appearance-none rounded-full bg-accent/60 px-2.5 text-xs font-medium text-muted-foreground",
            )}
            onChange={(event) =>
              onChange({
                start,
                end: new Date(
                  Date.parse(start) + Number(event.target.value) * 60_000,
                ).toISOString(),
              })
            }
          >
            {choices.map((choice) => (
              <option key={choice} value={choice}>
                {formatDurationLabel(choice)}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}

/** Space picker with the space's colour dot. */
export function SpaceField({
  boards,
  spaceId,
  disabled,
  requireSpace,
  onChange,
}: {
  boards: { id: string; name: string; color?: string | null }[];
  spaceId: string | null;
  disabled?: boolean;
  /** Tasks are picked from a space, so "No space" can't be chosen. */
  requireSpace?: boolean;
  onChange: (spaceId: string | null) => void;
}) {
  return (
    <select
      aria-label="Space"
      disabled={disabled}
      value={spaceId ?? ""}
      className={cn(GHOST_FIELD, !spaceId && "text-muted-foreground")}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="" disabled={requireSpace}>
        No space
      </option>
      {boards.map((board) => (
        <option key={board.id} value={board.id}>
          {board.name}
        </option>
      ))}
    </select>
  );
}

/** "Going?" Yes / No / Maybe as one segmented control. */
export function RsvpField({
  value,
  onChange,
}: {
  value: CalendarRsvpStatus | null;
  onChange: (status: CalendarRsvpStatus) => void;
}) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">Going?</span>
      <div className="flex flex-1 rounded-lg bg-accent/50 p-0.5">
        {RSVP.map((option) => (
          <button
            key={option.status}
            type="button"
            aria-pressed={value === option.status}
            className={cn(
              "flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
              value === option.status
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => onChange(option.status)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Two or more options as tabs, e.g. Event | Task. */
export function SegmentedTabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg bg-accent/50 p-0.5" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={cn(
            "rounded-md px-3 py-1 text-xs font-medium transition-colors",
            value === option.value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Collapsible group for secondary settings, closed by default to keep panels calm. */
export function PanelSection({
  icon: Icon,
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  icon: LucideIcon;
  title: string;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      className="group border-t border-border px-4 py-1"
      open={defaultOpen}
    >
      <summary className="flex h-10 cursor-pointer list-none items-center gap-3 text-sm [&::-webkit-details-marker]:hidden">
        <Icon size={16} className="text-muted-foreground" />
        <span className="font-medium">{title}</span>
        {summary ? (
          <span className="min-w-0 flex-1 truncate text-right text-xs text-muted-foreground">
            {summary}
          </span>
        ) : (
          <span className="flex-1" />
        )}
        <ChevronRight
          size={14}
          className="text-muted-foreground transition-transform group-open:rotate-90"
        />
      </summary>
      <div className="flex flex-col gap-3 pb-3 pt-1">{children}</div>
    </details>
  );
}

/** Floating card next to a slot or event: the same frame for new and existing events. */
export function QuickCard({
  ref,
  className,
  position,
  header,
  onClose,
  onMore,
  onSubmit,
  footer,
  children,
}: {
  ref?: Ref<HTMLFormElement>;
  className: string;
  position: { left: number; top: number; maxHeight: number };
  header?: ReactNode;
  onClose: () => void;
  onMore: () => void;
  onSubmit: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <form
      ref={ref}
      className={cn(
        className,
        "absolute z-30 flex w-[23rem] max-w-[calc(100%-1rem)] flex-col overflow-y-auto rounded-2xl border border-border bg-popover shadow-2xl",
      )}
      style={position}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex items-center gap-1 px-3 pt-2">
        <div className="min-w-0 flex-1">{header}</div>
        <PanelIconButton label="Open details" onClick={onMore}>
          <Maximize2 size={15} />
        </PanelIconButton>
        <PanelIconButton label="Close" onClick={onClose}>
          <X size={16} />
        </PanelIconButton>
      </div>
      <div className="flex flex-col gap-2 px-3 pb-1">{children}</div>
      <div className="flex items-center justify-end gap-2 px-4 pb-3 pt-2">
        {footer}
      </div>
    </form>
  );
}

/** "Friday, 5 December" in the user's locale. */
export function formatLongDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

const RSVP: { status: CalendarRsvpStatus; label: string }[] = [
  { status: "yes", label: "Yes" },
  { status: "no", label: "No" },
  { status: "maybe", label: "Maybe" },
];
