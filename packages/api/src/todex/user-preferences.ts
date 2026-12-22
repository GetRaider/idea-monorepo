import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

/** `derived`: sleep is the gap between a day's end and the next day's start. `blocks`: stored only; the engine ignores it in v1. */
export const SLEEP_MODES = ["derived", "blocks"] as const;
export const DEFAULT_SLEEP_MIN_MINUTES = 480;
export const TIME_FORMATS = ["24h", "12h"] as const;
export const DEFAULT_TIME_FORMAT: TimeFormat = "24h";

export const UserPreferencesSchema = z.object({
  calendarEnabled: z.boolean(),
  countersEnabled: z.boolean(),
  /** In-app agent. External MCP access is independent of this flag. */
  aiEnabled: z.boolean(),
  sleepMode: z.enum(SLEEP_MODES),
  /** Warn when sleep would be shorter than this. */
  sleepMinMinutes: z.number().int().min(0).max(16 * 60),
  /** IANA zone name. The API names local days and labels records with it. */
  timeZone: z.string().trim().min(1).max(TEXT_LIMITS.timeZone),
  timeFormat: z.enum(TIME_FORMATS),
});

/** Only the settings sent are changed. */
export const UpdateUserPreferencesBodySchema =
  UserPreferencesSchema.partial().refine(
    (body) => Object.values(body).some((value) => value !== undefined),
    { message: "Send at least one preference" },
  );

export type SleepMode = (typeof SLEEP_MODES)[number];
export type TimeFormat = (typeof TIME_FORMATS)[number];
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
export type UpdateUserPreferencesBody = z.infer<
  typeof UpdateUserPreferencesBodySchema
>;
