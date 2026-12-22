"use client";

import {
  createContext,
  use,
  useEffect,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minimize2,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";
import {
  formatTaskRecurrence,
  type AutoscaleMode,
  type CalendarRsvpStatus,
  type TaskRecurrence,
} from "@repo/api/todex";

import { formatMinuteOfDay, minuteOfDay } from "@lib/time-format";

import { DatePicker } from "../planning/task-pickers";
import { TaskRecurrencePicker } from "../planning/task-recurrence-picker";
import {
  combineLocalDateAndTime,
  isoToDateInput,
  isoToLocalTimeInput,
} from "../planning/task-helpers";

import { AUTOSCALE_MODE_LABELS } from "./calendar-autoscale-helpers";
import { BesideCardContext, useBesideCard } from "./beside-card";
import { fitCard, fitCardLeft } from "./calendar-card-fit";
import { formatDurationLabel } from "./calendar-datetime";
import { TimeField } from "./time-field";

/** Borderless control that shows a surface only on hover/focus. */
export const GHOST_FIELD =
  "h-8 min-w-0 rounded-md bg-transparent px-1.5 text-sm text-foreground outline-none transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent";

/** As wide as its text where the browser supports it, else enough for "12:30 pm". */
const TIME_FIELD = cn(
  GHOST_FIELD,
  "w-[4.2rem] px-1 text-center tabular-nums supports-[field-sizing:content]:w-auto supports-[field-sizing:content]:[field-sizing:content]",
);

/** Every right-hand calendar panel: a floating card in the event panel's colours. */
export const PANEL_ASIDE =
  "m-2 flex w-[22rem] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl";

/** Wider panel for event details, so labels and values sit on one line. */
export const EVENT_PANEL_ASIDE = "w-[26rem]";

const TRAVEL_OPTIONS = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120] as const;
const AUTOSCALE_ORDER: AutoscaleMode[] = ["flexible", "fixed_length", "locked"];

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
  /** Replaces the title, e.g. with the title input. */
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
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3">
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
    <div className="flex min-h-12 shrink-0 items-center gap-1 border-b border-border py-1.5 pl-4 pr-2">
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

/** Label column + value; with an icon in the full panel, without in the quick card. */
export function LabelRow({
  icon: Icon,
  label,
  children,
}: {
  icon?: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid min-h-9 items-center gap-x-3",
        Icon
          ? "grid-cols-[1rem_5.5rem_minmax(0,1fr)]"
          : "grid-cols-[5.5rem_minmax(0,1fr)]",
      )}
    >
      {Icon ? <Icon size={16} className="text-muted-foreground" /> : null}
      <span className="text-sm text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        {children}
      </div>
    </div>
  );
}

/** Large borderless title, the first thing read in a card or panel. */
export function TitleField({
  value,
  placeholder,
  disabled,
  autoFocus,
  onChange,
}: {
  value: string;
  placeholder: string;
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
      className="h-9 w-full min-w-0 bg-transparent text-xl font-semibold text-foreground outline-none placeholder:text-muted-foreground/60"
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** Native select drawn as plain text with a small chevron. */
export function InlineSelect({
  label,
  value,
  disabled,
  options,
  leading,
  hideChevron,
  onChange,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  options: { value: string; label: string; disabled?: boolean }[];
  leading?: ReactNode;
  hideChevron?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const beside = useBesideCard<HTMLButtonElement>();
  return (
    <Select
      value={value}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      onValueChange={onChange}
    >
      <SelectTrigger
        ref={beside.triggerRef}
        aria-label={label}
        className={cn(
          "h-8 w-auto min-w-0 gap-1.5 border-0 bg-transparent px-1.5 text-sm text-foreground shadow-none hover:bg-accent focus:ring-0 focus-visible:ring-1 data-[state=open]:bg-accent disabled:opacity-60 disabled:hover:bg-transparent",
          (hideChevron || disabled) && "[&>svg]:hidden",
        )}
      >
        {leading ? (
          // The trigger line-clamps direct spans, which clips glyphs; this wrapper opts out.
          <span className="!flex shrink-0 items-center !overflow-visible">
            {leading}
          </span>
        ) : null}
        <SelectValue />
      </SelectTrigger>
      <SelectContent {...(open ? beside.placement() : null)}>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Space picker with the space's colour dot. */
export function SpaceSelect({
  boards,
  spaceId,
  disabled,
  requireSpace,
  onChange,
}: {
  boards: { id: string; name: string; color?: string | null }[];
  spaceId: string | null;
  disabled?: boolean;
  /** Tasks always live in a space, so "No space" can't be chosen. */
  requireSpace?: boolean;
  onChange: (spaceId: string | null) => void;
}) {
  const color = boards.find((board) => board.id === spaceId)?.color;
  return (
    <InlineSelect
      label="Space"
      value={spaceId ?? NO_SPACE}
      disabled={disabled}
      leading={
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full border border-border"
          style={color ? { backgroundColor: color, borderColor: color } : {}}
        />
      }
      options={[
        { value: NO_SPACE, label: "No space", disabled: requireSpace },
        ...boards.map((board) => ({ value: board.id, label: board.name })),
      ]}
      onChange={(next) => onChange(next === NO_SPACE ? null : next)}
    />
  );
}

/** "Sat 5 Dec ⌄  19:00 – 20:30 · 1h 30m": date and times on one line. */
export function DateTimeValue({
  start,
  end,
  allDay,
  disabled,
  showDuration,
  part = "both",
  onChange,
}: {
  start: string;
  end: string;
  allDay: boolean;
  disabled?: boolean;
  showDuration?: boolean;
  /** The quick card shows date and times on separate rows. */
  part?: "both" | "date" | "time";
  onChange: (range: { start: string; end: string }) => void;
}) {
  const minutes = Math.max(
    0,
    Math.round((Date.parse(end) - Date.parse(start)) / 60_000),
  );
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
      {part === "time" ? null : (
        <DatePickerValue
          iso={start}
          disabled={disabled}
          onChange={(next) => moveStart(next, isoToLocalTimeInput(start))}
        />
      )}
      {allDay || part === "date" ? null : (
        <span className="inline-flex items-center gap-0.5">
          <TimeField
            label="Start time"
            minutes={minuteOfDay(new Date(start))}
            disabled={disabled}
            className={TIME_FIELD}
            onChange={(minute) =>
              moveStart(date, formatMinuteOfDay(minute, "24h"))
            }
          />
          <span className="text-muted-foreground">–</span>
          <TimeField
            label="End time"
            minutes={minuteOfDay(new Date(end))}
            disabled={disabled}
            className={TIME_FIELD}
            onChange={(minute) => moveEnd(formatMinuteOfDay(minute, "24h"))}
          />
          {showDuration ? (
            <span className="whitespace-nowrap pl-1 text-sm text-muted-foreground">
              · {formatDurationLabel(minutes)}
            </span>
          ) : null}
        </span>
      )}
    </>
  );
}

/** "Sat 5 Dec ⌄" opening the month picker. */
export function DatePickerValue({
  iso,
  disabled,
  onChange,
}: {
  iso: string;
  disabled?: boolean;
  onChange: (dateInput: string) => void;
}) {
  return (
    <DatePicker
      appearance="plain"
      emptyLabel="Date"
      value={isoToDateInput(iso)}
      disabled={disabled}
      label={
        <>
          {formatShortDay(iso)}
          {disabled ? null : (
            <ChevronDown size={14} className="text-muted-foreground" />
          )}
        </>
      }
      triggerClassName={cn(GHOST_FIELD, "gap-1.5")}
      onChange={(next) => {
        if (next) onChange(next);
      }}
    />
  );
}

/** Repeat rule as text with a chevron; read-only text for Google-only rules. */
export function RepeatValue({
  recurrence,
  start,
  disabled,
  readOnlyLabel,
  onChange,
}: {
  recurrence: TaskRecurrence | null;
  start: string;
  disabled?: boolean;
  /** Shown instead of the picker, e.g. for a custom Google rule. */
  readOnlyLabel?: string | null;
  onChange: (recurrence: TaskRecurrence | null) => void;
}) {
  if (disabled || readOnlyLabel) {
    return (
      <span className="px-1.5 text-sm text-muted-foreground">
        {readOnlyLabel ??
          (recurrence ? formatTaskRecurrence(recurrence) : "Does not repeat")}
      </span>
    );
  }
  return (
    <span className="inline-flex h-8 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-sm hover:bg-accent [&_button]:h-auto [&_button]:text-foreground">
      <TaskRecurrencePicker
        recurrence={recurrence}
        scheduleDate={start}
        dueDate={null}
        detail=""
        onChange={onChange}
      />
      <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
    </span>
  );
}

/** On/off switch, e.g. All day. */
export function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className={cn(
        "relative mx-1.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        checked ? "bg-foreground" : "bg-accent",
      )}
      onClick={() => onChange(!checked)}
    >
      <span
        className={cn(
          "absolute h-4 w-4 rounded-full bg-background shadow transition-transform",
          checked ? "translate-x-[1.125rem]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}

/** Autoscale mode as plain text with a chevron. */
export function AutoscaleSelect({
  value,
  disabled,
  inheritLabel,
  onChange,
}: {
  /** null = inherit (only offered when inheritLabel is set). */
  value: AutoscaleMode | null;
  disabled?: boolean;
  inheritLabel?: string;
  onChange: (mode: AutoscaleMode | null) => void;
}) {
  return (
    <InlineSelect
      label="Autoscale"
      value={value ?? (inheritLabel ? INHERIT : "flexible")}
      disabled={disabled}
      options={[
        ...(inheritLabel ? [{ value: INHERIT, label: inheritLabel }] : []),
        ...AUTOSCALE_ORDER.map((mode) => ({
          value: mode,
          label: AUTOSCALE_MODE_LABELS[mode],
        })),
      ]}
      onChange={(next) =>
        onChange(next === INHERIT ? null : (next as AutoscaleMode))
      }
    />
  );
}

/** "Before None  After 15m": buffer time around the event (travel, setup). */
export function TravelValue({
  before,
  after,
  disabled,
  onChange,
}: {
  before: number;
  after: number;
  disabled?: boolean;
  onChange: (change: {
    bufferBeforeMinutes?: number;
    bufferAfterMinutes?: number;
  }) => void;
}) {
  return (
    <>
      <span className="inline-flex flex-nowrap items-center">
        <span className="pl-1.5 text-sm text-muted-foreground">Before</span>
        <TravelSelect
          label="Buffer before"
          value={before}
          disabled={disabled}
          onChange={(minutes) => onChange({ bufferBeforeMinutes: minutes })}
        />
        <span className="pl-2 text-sm text-muted-foreground">After</span>
        <TravelSelect
          label="Buffer after"
          value={after}
          disabled={disabled}
          onChange={(minutes) => onChange({ bufferAfterMinutes: minutes })}
        />
      </span>
    </>
  );
}

function TravelSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (minutes: number) => void;
}) {
  const choices = TRAVEL_OPTIONS.some((option) => option === value)
    ? TRAVEL_OPTIONS
    : [value, ...TRAVEL_OPTIONS].sort((left, right) => left - right);
  return (
    <InlineSelect
      hideChevron
      label={label}
      value={String(value)}
      disabled={disabled}
      options={choices.map((minutes) => ({
        value: String(minutes),
        label: minutes === 0 ? "None" : formatDurationLabel(minutes),
      }))}
      onChange={(next) => onChange(Number(next))}
    />
  );
}

/** Text field drawn as a muted placeholder until filled, e.g. "Add people". */
export function InlineText({
  label,
  value,
  placeholder,
  disabled,
  invalid,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <input
      value={value}
      aria-label={label}
      placeholder={placeholder}
      disabled={disabled}
      className={cn(
        GHOST_FIELD,
        "w-full placeholder:text-muted-foreground",
        invalid && "text-destructive",
      )}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

/** "Going?" Yes / No / Maybe as one segmented control. */
export function RsvpField({
  value,
  size,
  onChange,
}: {
  value: CalendarRsvpStatus | null;
  size?: "sm";
  onChange: (status: CalendarRsvpStatus) => void;
}) {
  return (
    <SegmentedTabs
      // No answer yet counts as going.
      value={value ?? "yes"}
      size={size}
      options={RSVP}
      onChange={(status) => {
        if (status) onChange(status);
      }}
    />
  );
}

/** Two or more options as tabs, e.g. Task | Event. */
export function SegmentedTabs<T extends string>({
  value,
  options,
  size,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  size?: "sm";
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex gap-0.5 rounded-lg p-0.5" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={cn(
            "rounded-md font-medium transition-colors",
            size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
            value === option.value
              ? "bg-accent text-foreground"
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

/** Small disclosure for rarely used settings (e.g. date locks). */
export function Disclosure({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group">
      <summary className="grid min-h-9 cursor-pointer list-none grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-x-3 text-sm text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
        <Icon size={16} />
        <span>{title}</span>
        <ChevronRight
          size={14}
          className="transition-transform duration-base ease-out-soft motion-reduce:transition-none group-open:rotate-90"
        />
      </summary>
      <div className="flex flex-col gap-2 pb-2 pl-7 pt-1">{children}</div>
    </details>
  );
}

const PopupMotionContext = createContext<PopupMotion | null>(null);

const POPUP_EXIT_MS = 200;

export const popupMotionClassName =
  "origin-top-left data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft duration-base fill-mode-both motion-reduce:animate-none";

/** Keeps a floating card mounted long enough to fade and scale out. */
export function usePopupMotion() {
  return use(PopupMotionContext);
}

export function PopupExit({
  dismissRef,
  onExited,
  children,
}: {
  dismissRef: MutableRefObject<(() => void) | null>;
  onExited: () => void;
  children: ReactNode;
}) {
  const presence = usePresence({ onExited, exitMs: POPUP_EXIT_MS });
  useEffect(() => {
    dismissRef.current = presence.requestClose;
    return () => {
      dismissRef.current = null;
    };
  }, [dismissRef, presence.requestClose]);
  return (
    <PopupMotionContext.Provider
      value={{ state: presence.state, ref: presence.ref }}
    >
      {children}
    </PopupMotionContext.Provider>
  );
}

/** Floating card next to a slot or event: the same frame for new and existing ones. */
export function QuickCard({
  ref,
  className,
  label,
  position,
  expanded = false,
  header,
  actions,
  title,
  onClose,
  onMore,
  onSubmit,
  footer,
  children,
}: {
  ref?: Ref<HTMLFormElement>;
  className: string;
  /** Names the card for screen readers. */
  label: string;
  position: { left: number; top: number; maxHeight: number };
  /** Wider, with every field. */
  expanded?: boolean;
  /** Left of the buttons: the type switch or the type label. */
  header: ReactNode;
  /** Icon buttons before expand and close. */
  actions?: ReactNode;
  title: ReactNode;
  onClose: () => void;
  onMore: () => void;
  onSubmit: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const motion = use(PopupMotionContext);
  const [fit, setFit] = useState<{
    left: number;
    top: number;
    maxHeight: number;
  } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // On the document, so Esc also works after a click moved focus off the card.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector("[aria-modal='true']")) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  // Grow to the content and move up to fit, rather than scroll inside.
  useLayoutEffect(() => {
    const form = formRef.current;
    const content = contentRef.current;
    const frame = form?.offsetParent;
    if (!form || !content || !(frame instanceof HTMLElement)) return;
    const measure = () => {
      const borders = form.offsetHeight - form.clientHeight;
      setFit({
        left: fitCardLeft(position.left, form.offsetWidth, frame.clientWidth),
        ...fitCard(
          position,
          content.offsetHeight + borders,
          frame.clientHeight,
        ),
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [position, expanded]);
  const setRefs = (node: HTMLFormElement | null) => {
    formRef.current = node;
    motion?.ref(node);
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as { current: HTMLFormElement | null }).current = node;
  };
  return (
    <BesideCardContext.Provider value={formRef}>
      <form
        ref={setRefs}
        aria-label={label}
        data-state={motion?.state}
        className={cn(
          className,
          expanded ? "w-[500px]" : "w-[360px]",
          "absolute z-30 flex max-w-[calc(100%-1rem)] flex-col overflow-y-auto rounded-2xl border border-border bg-popover shadow-2xl",
          motion && popupMotionClassName,
        )}
        style={fit ?? position}
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div ref={contentRef} className="flex flex-col">
          <div className="flex items-center gap-1 pl-3 pr-2 pt-2">
            <div className="flex min-w-0 flex-1 items-center">{header}</div>
            {actions}
            <PanelIconButton
              label={expanded ? "Fewer details" : "More details"}
              onClick={onMore}
            >
              {expanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </PanelIconButton>
            <PanelIconButton label="Close" onClick={onClose}>
              <X size={16} />
            </PanelIconButton>
          </div>
          <div className="px-4 pb-2 pt-1">{title}</div>
          <div className="flex flex-col gap-0.5 border-t border-border px-4 py-3">
            {children}
          </div>
          <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border bg-popover px-3 py-3">
            {footer}
          </div>
        </div>
      </form>
    </BesideCardContext.Provider>
  );
}

/** "Event" or "Task" above the title of an existing block's card. */
export function CardKind({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
      <Icon size={13} aria-hidden />
      {children}
    </span>
  );
}

/** Trash icon; for a repeating event it asks whether to delete one or all. */
export function DeleteEventButton({
  repeating,
  canDeleteOne,
  onDelete,
}: {
  repeating: boolean;
  canDeleteOne: boolean;
  onDelete: (scope: "instance" | "all") => void;
}) {
  const [open, setOpen] = useState(false);
  if (!repeating) {
    return (
      <PanelIconButton
        label="Delete event"
        tone="danger"
        onClick={() => onDelete("all")}
      >
        <Trash2 size={16} />
      </PanelIconButton>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Delete event"
          title="Delete event"
          className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-destructive"
        >
          <Trash2 size={16} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-52 flex-col gap-1 p-1">
        {canDeleteOne ? (
          <button
            type="button"
            className="rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
            onClick={() => {
              setOpen(false);
              onDelete("instance");
            }}
          >
            Delete this event
          </button>
        ) : null}
        <button
          type="button"
          className="rounded-md px-3 py-2 text-left text-sm text-destructive hover:bg-accent"
          onClick={() => {
            setOpen(false);
            onDelete("all");
          }}
        >
          Delete all events
        </button>
      </PopoverContent>
    </Popover>
  );
}

/** "Sat 5 Dec" in the user's locale. */
export function formatShortDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

const INHERIT = "inherit";
const NO_SPACE = "none";

const RSVP: { value: CalendarRsvpStatus; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "maybe", label: "Maybe" },
];

interface PopupMotion {
  state: "open" | "closed";
  ref: (node: HTMLElement | null) => void;
}
