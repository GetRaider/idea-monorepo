"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  DEFAULT_USER_PREFERENCES,
  type UserPreferences,
} from "@repo/api/todex";

import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  USER_PREFERENCES_KEY,
  useUserPreferences,
} from "./use-calendar-enabled";

/** One preference of the account. A change shows at once and goes back when it can't be saved. */
export function usePreference<Key extends keyof UserPreferences>(key: Key) {
  const queryClient = useQueryClient();
  const preferences = useUserPreferences();
  const value = preferences.data?.[key] ?? DEFAULT_USER_PREFERENCES[key];
  const show = (next: UserPreferences[Key]) =>
    queryClient.setQueryData<UserPreferences>(
      USER_PREFERENCES_KEY,
      (current) => current && { ...current, [key]: next },
    );
  const update = useMutation({
    mutationFn: (next: UserPreferences[Key]) =>
      todexClient.preferences.update({ [key]: next }),
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: USER_PREFERENCES_KEY });
      show(next);
      return { previous: value };
    },
    onSuccess: (data) => show(data[key]),
    onError: (error, _next, context) => {
      if (context) show(context.previous);
      toast.error(
        error instanceof Error ? error.message : "Could not save the setting",
      );
    },
  });

  return {
    value,
    isDisabled: !preferences.data || update.isPending,
    change: (next: UserPreferences[Key]) => {
      if (next !== value) update.mutate(next);
    },
  };
}
