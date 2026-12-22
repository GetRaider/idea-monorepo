"use client";

import { DEFAULT_TIME_FORMAT, type TimeFormat } from "@repo/api/todex";

import { useUserPreferences } from "../app/settings/use-calendar-enabled";

/** The account's time format; 24-hour while preferences load. */
export function useTimeFormat(): TimeFormat {
  return useUserPreferences().data?.timeFormat ?? DEFAULT_TIME_FORMAT;
}
