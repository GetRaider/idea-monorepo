"use client";

import type { TimeFormat } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { SegmentedControl } from "@components/segmented-control";

import { SettingsRow } from "./settings.ui";
import { usePreference } from "./use-preference";

/** Changes the account's time format; every time on screen follows at once. */
export function TimeFormatControl({ className }: TimeFormatControlProps) {
  const { value, isDisabled, change } = usePreference("timeFormat");

  return (
    <SegmentedControl
      label="Time format"
      options={TIME_FORMAT_OPTIONS}
      value={value}
      disabled={isDisabled}
      onChange={change}
      className={cn("whitespace-nowrap", className)}
    />
  );
}

export function TimeFormatRow() {
  return (
    <SettingsRow
      label="Time format"
      description="How times appear in Calendar, Execution and popovers."
    >
      <TimeFormatControl />
    </SettingsRow>
  );
}

const TIME_FORMAT_OPTIONS: { value: TimeFormat; label: string }[] = [
  { value: "24h", label: "24-hour" },
  { value: "12h", label: "12-hour" },
];

interface TimeFormatControlProps {
  className?: string;
}
