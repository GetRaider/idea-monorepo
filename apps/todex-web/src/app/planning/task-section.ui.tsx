"use client";

import {
  createContext,
  useContext,
  useRef,
  type ComponentProps,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { Tooltip, TooltipContent, TooltipTrigger, cn } from "@repo/ui";

import { ChevronIcon, CloseIcon, PlusSquareIcon } from "@components/icons";

/** Outer card with a header line and the content on a lighter inner card. */
export function TaskCard({
  title,
  label = title,
  header,
  className,
  contentClassName,
  children,
}: TaskCardProps) {
  return (
    <section
      aria-label={label}
      className={cn(
        "rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-1.5 pb-1.5",
        className,
      )}
    >
      <div className="flex min-h-[46px] shrink-0 items-center px-4">
        {title ? (
          <h2 className="text-[15px] font-semibold leading-none">{title}</h2>
        ) : null}
        {header}
      </div>
      <div
        className={cn(
          "overflow-hidden rounded-[10px] border border-[#222226] bg-[#141416]",
          contentClassName,
        )}
      >
        {children}
      </div>
    </section>
  );
}

/** A card whose header folds its content away. */
export function CollapsibleCard({
  title,
  count,
  badge,
  aside,
  open,
  onToggle,
  titleProps,
  children,
}: CollapsibleCardProps) {
  return (
    <TaskCard
      label={title}
      className={cn(!open && "pb-0")}
      contentClassName={cn(!open && "hidden")}
      header={
        <>
          <button
            type="button"
            aria-expanded={open}
            className="flex min-w-0 items-center gap-2 rounded"
            onClick={onToggle}
            {...titleProps}
          >
            <ChevronIcon
              size={12}
              className={cn(
                "mx-0.5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
            <h2 className="truncate text-[15px] font-semibold leading-tight">
              {title}
            </h2>
            <span className="text-[13px] tabular-nums text-[#6f6f76]">
              {count}
            </span>
          </button>
          {badge}
          <span className="ml-auto shrink-0 pl-3 text-[12.5px] tabular-nums text-muted-foreground">
            {aside}
          </span>
        </>
      }
    >
      {children}
    </TaskCard>
  );
}

export function TaskTabs({
  label,
  tabs,
  active,
  onChange,
  children,
}: TaskTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  function focusTab(step: number) {
    const buttons = [
      ...(listRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]") ??
        []),
    ];
    const current = buttons.findIndex(
      (button) => button === document.activeElement,
    );
    const next = buttons[(current + step + buttons.length) % buttons.length];
    next?.focus();
    const tab = tabs.find((item) => item.id === next?.dataset.tab);
    if (tab && !tab.disabledReason) onChange(tab.id);
  }

  return (
    <div className="flex min-h-[46px] min-w-0 flex-1 flex-wrap items-center gap-x-4">
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="flex min-w-0 flex-wrap gap-x-[22px]"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") focusTab(1);
          if (event.key === "ArrowLeft") focusTab(-1);
        }}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          const button = (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tab={tab.id}
              aria-selected={isActive}
              aria-disabled={tab.disabledReason ? true : undefined}
              tabIndex={isActive ? 0 : -1}
              className={cn(
                "relative flex h-[46px] items-center gap-1.5 text-[13px]",
                isActive
                  ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground"
                  : "text-muted-foreground",
                tab.disabledReason
                  ? "cursor-default text-[#55555b]"
                  : "hover:text-foreground",
              )}
              onClick={() => {
                if (!tab.disabledReason) onChange(tab.id);
              }}
            >
              {tab.id}
              {tab.count != null ? (
                <span className="text-[11.5px] tabular-nums text-[#6f6f76]">
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
          if (!tab.disabledReason) return button;
          return (
            <Tooltip key={tab.id}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent>{tab.disabledReason}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      {children ? (
        <div className="ml-auto flex items-center gap-3.5">{children}</div>
      ) : null}
    </div>
  );
}

export function TaskTextButton({
  className,
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center gap-[5px] whitespace-nowrap text-[12.5px] text-muted-foreground hover:text-foreground disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

/** A titled block of the Short view. */
export function PanelSection({
  title,
  count,
  actions,
  children,
}: PanelSectionProps) {
  return (
    <section
      aria-label={title}
      className="border-b border-[#222226] py-3.5 last:border-b-0"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
          {title}
          {count ? (
            <span className="text-xs font-normal tabular-nums text-[#6a6a72]">
              {count}
            </span>
          ) : null}
        </h2>
        {actions ? (
          <div className="ml-auto flex items-center gap-3">{actions}</div>
        ) : null}
      </div>
      <CompactTaskLines>{children}</CompactTaskLines>
    </section>
  );
}

/** Lines without dividers, as the Short view shows them. */
export function CompactTaskLines({ children }: { children: ReactNode }) {
  return (
    <CompactLinesContext.Provider value>
      <div className="flex flex-col">{children}</div>
    </CompactLinesContext.Provider>
  );
}

/** Names a new line. Enter adds it and stays for the next one. */
export function TaskDraftLine({
  label,
  placeholder,
  value,
  onChange,
  onAdd,
}: TaskDraftLineProps) {
  const compact = useContext(CompactLinesContext);
  return (
    <form
      className={cn(
        "flex items-center gap-2.5",
        compact ? "min-h-8" : "min-h-[46px] px-4",
      )}
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onAdd(value.trim());
      }}
    >
      <PlusSquareIcon size={14} className="shrink-0 text-muted-foreground" />
      <input
        autoFocus
        aria-label={label}
        placeholder={placeholder}
        value={value}
        className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[#5b5b62]"
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          if (!value.trim()) onChange(null);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          onChange(null);
        }}
      />
    </form>
  );
}

/** One line of a list: `lead`, the title that opens it, details, remove. */
export function TaskLine({
  lead,
  title,
  detail,
  done = false,
  href,
  onOpen,
  removeLabel,
  onRemove,
  children,
}: TaskLineProps) {
  const compact = useContext(CompactLinesContext);
  const titleClassName = cn(
    "min-w-0 flex-1 truncate text-left",
    compact ? "text-[13px]" : "text-[13.5px]",
    done && "text-muted-foreground line-through",
  );
  return (
    <div
      className={cn(
        "group relative flex items-center gap-2.5",
        compact
          ? "-mx-2 min-h-8 rounded-[6px] px-2 hover:bg-[#202023]"
          : "min-h-[46px] border-t border-[#222226] px-4 first:border-t-0 hover:bg-[#1c1c20]",
      )}
    >
      <span className="flex shrink-0 items-center gap-2.5 text-muted-foreground">
        {lead}
      </span>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className={cn(titleClassName, "hover:underline")}
        >
          {title}
        </a>
      ) : onOpen ? (
        <button
          type="button"
          className={cn(titleClassName, "self-stretch")}
          onClick={onOpen}
        >
          {title}
        </button>
      ) : (
        <span className={titleClassName}>{title}</span>
      )}
      {detail ? (
        <span className="max-w-[45%] shrink-0 truncate text-xs tabular-nums text-[#6f6f76]">
          {detail}
        </span>
      ) : null}
      {children}
      {onRemove ? (
        <button
          type="button"
          aria-label={removeLabel}
          title={removeLabel}
          className={cn(
            "size-6 shrink-0 items-center justify-center rounded text-[#6f6f76] hover:text-foreground",
            compact
              ? "sr-only focus-visible:not-sr-only focus-visible:flex group-hover:not-sr-only group-hover:flex"
              : "flex opacity-0 focus-visible:opacity-100 group-hover:opacity-100",
          )}
          onClick={onRemove}
        >
          <CloseIcon size={12} />
        </button>
      ) : null}
    </div>
  );
}

/** How the line's item relates to the task, such as "Is blocked by". */
export function TaskLineRelation({
  blocking,
  children,
}: {
  blocking: boolean;
  children: ReactNode;
}) {
  const compact = useContext(CompactLinesContext);
  return (
    <span
      className={cn(
        compact
          ? "rounded-[6px] bg-white/5 px-[7px] py-px text-[11px]"
          : "w-[82px] text-xs",
        blocking && "text-[#f0a0a0]",
        blocking && compact && "bg-[#3a1f22]",
      )}
    >
      {children}
    </span>
  );
}

/** Icon of an activity line; on its own tile in the Short view. */
export function TaskLineIcon({ children }: { children: ReactNode }) {
  const compact = useContext(CompactLinesContext);
  if (!compact) return children;
  return (
    <span className="grid size-[22px] place-items-center rounded-[7px] border border-[#26262b] bg-white/[0.04] [&_svg]:size-3">
      {children}
    </span>
  );
}

export function TaskLineNote({ children }: { children: ReactNode }) {
  const compact = useContext(CompactLinesContext);
  return (
    <p
      className={cn(
        "text-[#6f6f76]",
        compact
          ? "text-[12.5px]"
          : "flex min-h-[46px] items-center border-t border-[#222226] px-4 text-[13px] first:border-t-0",
      )}
    >
      {children}
    </p>
  );
}

export function TaskMeter({ label, value, percent, color }: TaskMeterProps) {
  return (
    <div>
      <p className="mb-2 flex justify-between text-[12.5px] text-muted-foreground">
        {label}
        <span className="font-medium tabular-nums text-foreground">
          {value}
        </span>
      </p>
      <div className="h-1 overflow-hidden rounded-sm bg-[#262629]">
        <div
          className="h-full w-[var(--meter-width)] rounded-sm bg-[var(--meter-color)] transition-[width] duration-slow ease-out-soft"
          style={
            {
              "--meter-width": `${Math.min(Math.max(percent, 0), 100)}%`,
              "--meter-color": color,
            } as CSSProperties
          }
        />
      </div>
    </div>
  );
}

export const CompactLinesContext = createContext(false);

export const highlightedCardClassName = "highlighted-card";

interface CollapsibleCardProps {
  title: string;
  count: number;
  badge?: ReactNode;
  aside?: ReactNode;
  open: boolean;
  onToggle: () => void;
  titleProps?: HTMLAttributes<HTMLButtonElement>;
  children: ReactNode;
}

interface TaskCardProps {
  title?: string;
  /** Names the card when its title is part of `header`. */
  label?: string;
  header?: ReactNode;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

export interface TaskTab<TabId extends string = string> {
  id: TabId;
  count?: number;
  /** Set on a tab that cannot be opened; shown as its tooltip. */
  disabledReason?: string;
}

interface TaskTabsProps {
  label: string;
  tabs: readonly TaskTab[];
  active: string;
  onChange: (id: string) => void;
  /** Actions of the open tab. */
  children?: ReactNode;
}

interface TaskLineProps {
  lead: ReactNode;
  title: string;
  detail?: ReactNode;
  done?: boolean;
  href?: string;
  onOpen?: () => void;
  removeLabel?: string;
  onRemove?: () => void;
  children?: ReactNode;
}

interface TaskDraftLineProps {
  label: string;
  placeholder: string;
  value: string;
  /** Null closes the line. */
  onChange: (value: string | null) => void;
  onAdd: (value: string) => void;
}

interface TaskMeterProps {
  label: string;
  value: string;
  percent: number;
  color: string;
}

interface PanelSectionProps {
  title: string;
  count?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}
