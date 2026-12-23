"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { TimeFormat, UserPreferences } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { SegmentedControl } from "@components/segmented-control";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { SettingsRow } from "./settings.ui";
import {
  USER_PREFERENCES_KEY,
  useUserPreferences,
} from "./use-calendar-enabled";

/** Changes the account's time format; every time on screen follows at once. */
export function TimeFormatControl({ className }: TimeFormatControlProps) {
  const queryClient = useQueryClient();
  const preferences = useUserPreferences();
  const timeFormat = useTimeFormat();
  const update = useMutation({
    mutationFn: (next: TimeFormat) =>
      todexClient.preferences.update({ timeFormat: next }),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: USER_PREFERENCES_KEY });
      queryClient.setQueryData<UserPreferences>(
        USER_PREFERENCES_KEY,
        (current) => current && { ...current, timeFormat: next },
      );
      return { previous: timeFormat };
    },
    onSuccess: (data) => queryClient.setQueryData(USER_PREFERENCES_KEY, data),
    onError: (error, _next, context) => {
      queryClient.setQueryData<UserPreferences>(
        USER_PREFERENCES_KEY,
        (current) =>
          current && context
            ? { ...current, timeFormat: context.previous }
            : current,
      );
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not change the time format",
      );
    },
  });

  return (
    <SegmentedControl
      label="Time format"
      options={TIME_FORMAT_OPTIONS}
      value={timeFormat}
      disabled={!preferences.data || update.isPending}
      onChange={(next) => {
        if (next !== timeFormat) update.mutate(next);
      }}
      className={cn("whitespace-nowrap", className)}
    />
  );
}

export function TimeFormatRow() {
  return (
    <SettingsRow
      label="Time format"
      description="How times appear in Calendar, Overview and Execution."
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
