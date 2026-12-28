"use client";

import { useRef, useState, type ReactNode } from "react";
import { Input, Popover, PopoverTrigger, cn } from "@repo/ui";

import { Button, PopoverContent } from "@components/ui";
import { CalendarIcon, EstimateIcon } from "@components/icons";
import { formatMinuteOfDay, parseTimeOfDay } from "@lib/time-format";

import { useBesideCard } from "../calendar/beside-card";
import { DateSelect, dayFromInput } from "../calendar/date-select";
import { TimeField } from "../calendar/time-field";

const ESTIMATE_PRESETS = ["15m", "30m", "1h", "2h", "4h", "1d"] as const;

const ESTIMATE_TRIGGER: Record<EstimateAppearance, string> = {
  chip: "inline-flex items-center gap-1.5 rounded-full border border-border bg-transparent px-2.5 py-1 text-xs hover:text-foreground",
  plain:
    "inline-flex h-8 items-center bg-transparent text-sm hover:text-foreground",
  inline:
    "-mx-1.5 inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-[7px] px-1.5 text-xs tabular-nums text-muted-foreground hover:bg-[#1b1b1e] hover:text-foreground hover:ring-1 hover:ring-[#3a3a40]",
  outline:
    "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-white/[0.08] bg-white/[0.04] px-2 text-xs tabular-nums text-[#e6e6e9] hover:border-[#45454c] hover:text-white",
};

export function DatePicker({
  emptyLabel,
  value,
  onChange,
  appearance = "chip",
  label,
  triggerClassName,
  disabled,
  clearable,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const beside = useBesideCard<HTMLButtonElement>();
  const selected = dayFromInput(value);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => setOpen(disabled ? false : next)}
    >
      <PopoverTrigger asChild>
        <button
          ref={beside.triggerRef}
          type="button"
          disabled={disabled}
          className={cn(
            appearance === "chip"
              ? "inline-flex items-center gap-1.5 rounded-full border border-border bg-transparent px-2.5 py-1 text-xs hover:text-foreground"
              : "inline-flex h-8 items-center gap-2 bg-transparent text-sm hover:text-foreground",
            triggerClassName,
            value ? "text-foreground" : "text-muted-foreground",
            disabled && "opacity-40",
          )}
        >
          {appearance === "chip" ? <CalendarIcon size={12} /> : null}
          {label ?? (selected ? formatDay(selected) : emptyLabel)}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto"
        bodyClassName="p-0"
        align="start"
        {...(open ? beside.placement() : null)}
      >
        <DateSelect
          value={value}
          clearable={clearable}
          onChange={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function EstimatePicker({
  value,
  onChange,
  onCommit,
  onCloseAutoFocus,
  appearance = "chip",
  triggerClassName,
}: EstimatePickerProps) {
  const [open, setOpen] = useState(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  function apply(next: string) {
    valueRef.current = next;
    onChange(next);
    onCommit?.(next);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onCommit?.(valueRef.current);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={
            appearance === "inline" || appearance === "outline"
              ? `Estimate: ${value.trim() || "none"}`
              : undefined
          }
          className={cn(
            ESTIMATE_TRIGGER[appearance],
            triggerClassName,
            appearance !== "inline" &&
              appearance !== "outline" &&
              (value.trim() ? "text-foreground" : "text-muted-foreground"),
          )}
        >
          {appearance === "plain" ? null : <EstimateIcon size={12} />}
          {value.trim() || "Estimation"}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-56"
        bodyClassName="p-3"
        align="start"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="grid grid-cols-3 gap-1">
          {ESTIMATE_PRESETS.map((preset) => (
            <Button
              key={preset}
              type="button"
              variant="ghost"
              size="sm"
              className={cn(
                "h-8",
                value.trim() === preset && "bg-accent text-accent-foreground",
              )}
              onClick={() => apply(preset)}
            >
              {preset}
            </Button>
          ))}
        </div>
        <Input
          aria-label="Estimation"
          value={value}
          placeholder="1h 30m"
          className="mt-2 h-8"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              apply(valueRef.current);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function TimePicker({
  value,
  onChange,
  onFocus,
  onBlur,
  label,
}: TimePickerProps) {
  return (
    <span onFocus={onFocus} onBlur={onBlur}>
      <TimeField
        label={label}
        minutes={value ? parseTimeOfDay(value) : null}
        className="h-7 w-[58px] rounded-md bg-transparent text-center text-[13px] tabular-nums outline-none transition-colors hover:bg-[#202023] focus:bg-[#202023]"
        onChange={(minutes) => onChange(formatMinuteOfDay(minutes, "24h"))}
      />
    </span>
  );
}

function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

interface DatePickerProps {
  emptyLabel: string;
  value: string;
  onChange: (value: string) => void;
  appearance?: "chip" | "plain";
  label?: ReactNode;
  triggerClassName?: string;
  disabled?: boolean;
  clearable?: boolean;
}

interface TimePickerProps {
  /** `HH:MM`, or empty. */
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  label: string;
}

interface EstimatePickerProps {
  value: string;
  onChange: (value: string) => void;
  onCommit?: (value: string) => void;
  onCloseAutoFocus?: (event: Event) => void;
  appearance?: EstimateAppearance;
  triggerClassName?: string;
}

type EstimateAppearance = "chip" | "plain" | "inline" | "outline";
