"use client";

import { useId } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SpinnerRing, Switch } from "@repo/ui";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import { SettingsRow } from "./settings.ui";
import {
  USER_PREFERENCES_KEY,
  useUserPreferences,
} from "./use-calendar-enabled";

/** A row that turns a part of Todex on or off for the account. */
export function PreferenceSwitch({
  preference,
  label,
  description,
}: PreferenceSwitchProps) {
  const id = useId();
  const queryClient = useQueryClient();
  const preferences = useUserPreferences();
  const update = useMutation({
    mutationFn: (enabled: boolean) =>
      todexClient.preferences.update({ [preference]: enabled }),
    onSuccess: (data) => queryClient.setQueryData(USER_PREFERENCES_KEY, data),
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : `Could not change "${label}"`,
      ),
  });

  return (
    <SettingsRow label={label} labelFor={id} description={description}>
      {update.isPending ? (
        <SpinnerRing className="size-4 border-2" aria-hidden />
      ) : null}
      <Switch
        id={id}
        checked={preferences.data?.[preference] === true}
        disabled={!preferences.data || update.isPending}
        aria-busy={update.isPending || undefined}
        onCheckedChange={(enabled) => update.mutate(enabled)}
      />
    </SettingsRow>
  );
}

interface PreferenceSwitchProps {
  preference: "calendarEnabled" | "countersEnabled" | "aiEnabled";
  label: string;
  description: string;
}
