"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Checkbox, SpinnerRing } from "@repo/ui";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { TimeFormatControl } from "./time-format-control";
import {
  USER_PREFERENCES_KEY,
  useUserPreferences,
} from "./use-calendar-enabled";

export function CalendarModuleSettings() {
  const queryClient = useQueryClient();
  const preferences = useUserPreferences();
  const update = useMutation({
    mutationFn: (calendarEnabled: boolean) =>
      todexClient.preferences.update({ calendarEnabled }),
    onSuccess: (data) => {
      queryClient.setQueryData(USER_PREFERENCES_KEY, data);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not update Calendar",
      ),
  });
  const checked = preferences.data?.calendarEnabled === true;
  const saving = update.isPending;
  const preferencesLoading = preferences.isPending;

  return (
    <section id="calendar" className="mt-6 max-w-lg rounded-xl border border-border p-4">
      <h2 className="text-sm font-medium">Calendar</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Shows Calendar in the sidebar and Planning.
      </p>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <Checkbox
          checked={checked}
          disabled={preferencesLoading || saving}
          aria-busy={saving || undefined}
          onCheckedChange={(value) => update.mutate(value === true)}
        />
        Show Calendar
        {saving ? (
          <SpinnerRing className="size-4 border-2" aria-hidden />
        ) : null}
      </label>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm">Time format</p>
          <p className="text-xs text-muted-foreground">
            How times appear in Calendar, Overview and Execution.
          </p>
        </div>
        <TimeFormatControl />
      </div>
    </section>
  );
}
