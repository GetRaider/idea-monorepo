"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Checkbox, SpinnerRing } from "@repo/ui";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  USER_PREFERENCES_KEY,
  useUserPreferences,
} from "./use-calendar-enabled";

export function AiSettings() {
  const queryClient = useQueryClient();
  const preferences = useUserPreferences();
  const update = useMutation({
    mutationFn: (aiEnabled: boolean) =>
      todexClient.preferences.update({ aiEnabled }),
    onSuccess: (data) => {
      queryClient.setQueryData(USER_PREFERENCES_KEY, data);
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not update AI",
      ),
  });
  const checked = preferences.data?.aiEnabled === true;
  const saving = update.isPending;
  const preferencesLoading = preferences.isPending;

  return (
    <section className="mt-6 max-w-lg rounded-xl border border-border p-4">
      <h2 className="text-sm font-medium">AI</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The in-app agent stays hidden until you turn it on. MCP access stays
        available.
      </p>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <Checkbox
          checked={checked}
          disabled={preferencesLoading || saving}
          aria-busy={saving || undefined}
          onCheckedChange={(value) => update.mutate(value === true)}
        />
        Enable Todex AI
        {saving ? (
          <SpinnerRing className="size-4 border-2" aria-hidden />
        ) : null}
      </label>
    </section>
  );
}
