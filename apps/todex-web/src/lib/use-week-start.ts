"use client";

import { DEFAULT_USER_PREFERENCES, type WeekStart } from "@repo/api/todex";

import { useUserPreferences } from "../app/settings/use-calendar-enabled";

/** The day the account's week starts on; Monday while preferences load. */
export function useWeekStart(): WeekStart {
  return (
    useUserPreferences().data?.weekStart ?? DEFAULT_USER_PREFERENCES.weekStart
  );
}
