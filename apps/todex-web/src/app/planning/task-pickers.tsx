"use client";

import { useRef, useState, type ReactNode } from "react";
import { Calendar, Input, Popover, PopoverTrigger, cn } from "@repo/ui";

import { Button, PopoverContent } from "@components/ui";
import { CalendarIcon, EstimateIcon } from "@components/icons";

import { useBesideCard } from "../calendar/beside-card";

const ESTIMATE_PRESETS = ["15m", "30m", "1h", "2h", "4h", "1d"] as const;

const ESTIMATE_TRIGGER: Record<EstimateAppearance, string> = {
  chip: "inline-flex items-center gap-1.5 rounded-full border border-border bg-transparent px-2.5 py-1 text-xs hover:text-foreground",
  plain:
    "inline-flex h-8 items-center bg-transparent text-sm hover:text-foreground",
  inline:
    "inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-[7px] text-xs tabular-nums text-muted-foreground hover:bg-[#1b1b1e] hover:text-foreground hover:ring-1 hover:ring-[#3a3a40]",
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
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const beside = useBesideCard<HTMLButtonElement>();
  const selected = dateInputToDate(value);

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
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            onChange(date ? dateToDateInput(date) : "");
            setOpen(false);
          }}
        />
        {value ? (
          <div className="border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
          </div>
        ) : null}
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
  disabled,
  id,
  label,
}: TimePickerProps) {
  return (
    <Input
      type="time"
      id={id}
      step="60"
      aria-label={label}
      value={value}
      disabled={disabled}
      className="h-7 w-auto min-w-0 shrink-0 appearance-none rounded-md border-transparent bg-transparent px-0.5 shadow-none hover:bg-[#202023] text-center text-[13px] tabular-nums disabled:hidden [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none [&::-webkit-datetime-edit]:p-0 [&::-webkit-datetime-edit-fields-wrapper]:p-0"
      onFocus={onFocus}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function dateInputToDate(value: string): Date | undefined {
  if (!value) return undefined;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function dateToDateInput(date: Date): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
}

interface TimePickerProps {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  disabled?: boolean;
  id?: string;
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
