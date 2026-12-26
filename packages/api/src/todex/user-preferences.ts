import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

/** `derived`: sleep is the gap between a day's end and the next day's start. `blocks`: stored only; the engine ignores it in v1. */
export const SLEEP_MODES = ["derived", "blocks"] as const;
export const DEFAULT_SLEEP_MIN_MINUTES = 480;
export const TIME_FORMATS = ["24h", "12h"] as const;
export const DEFAULT_TIME_FORMAT: TimeFormat = "24h";

export const WEEK_STARTS = ["monday", "sunday"] as const;
export const START_PAGES = ["overview", "execution", "calendar"] as const;
export const EVENT_LENGTHS = [15, 30, 45, 60] as const;
export const EVENT_AUTOSCALE_MODES = ["flexible", "locked"] as const;
/** What a skipped day does to the average progress of a Counter. */
export const COUNTER_SKIP_MODES = ["neutral", "failed"] as const;
export const AGENT_MODES = ["execute", "ask"] as const;
/** `named`: the Space the agent picked. `inbox`: always the Inbox. */
export const AGENT_TASK_TARGETS = ["named", "inbox"] as const;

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
  weekStart: z.enum(WEEK_STARTS),
  startPage: z.enum(START_PAGES),
  /** Browser notifications, shown while Todex is open. */
  notifyBlockStart: z.boolean(),
  notifyCounters: z.boolean(),
  showBusy: z.boolean(),
  eventMinutes: z.union(EVENT_LENGTHS.map((minutes) => z.literal(minutes))),
  eventAutoscale: z.enum(EVENT_AUTOSCALE_MODES),
  countersOnOverview: z.boolean(),
  counterSkip: z.enum(COUNTER_SKIP_MODES),
  agentMode: z.enum(AGENT_MODES),
  agentAsksFirst: z.boolean(),
  agentWebSearch: z.boolean(),
  agentTaskTarget: z.enum(AGENT_TASK_TARGETS),
});

/** Only the settings sent are changed. */
export const UpdateUserPreferencesBodySchema =
  UserPreferencesSchema.partial().refine(
    (body) => Object.values(body).some((value) => value !== undefined),
    { message: "Send at least one preference" },
  );

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  calendarEnabled: true,
  countersEnabled: true,
  aiEnabled: false,
  sleepMode: "derived",
  sleepMinMinutes: DEFAULT_SLEEP_MIN_MINUTES,
  timeZone: "UTC",
  timeFormat: DEFAULT_TIME_FORMAT,
  weekStart: "monday",
  startPage: "overview",
  notifyBlockStart: false,
  notifyCounters: false,
  showBusy: true,
  eventMinutes: 30,
  eventAutoscale: "flexible",
  countersOnOverview: true,
  counterSkip: "neutral",
  agentMode: "execute",
  agentAsksFirst: true,
  agentWebSearch: false,
  agentTaskTarget: "named",
};

export type WeekStart = (typeof WEEK_STARTS)[number];
export type StartPage = (typeof START_PAGES)[number];
export type EventAutoscaleMode = (typeof EVENT_AUTOSCALE_MODES)[number];
export type CounterSkipMode = (typeof COUNTER_SKIP_MODES)[number];
export type AgentTaskTarget = (typeof AGENT_TASK_TARGETS)[number];
export type SleepMode = (typeof SLEEP_MODES)[number];
export type TimeFormat = (typeof TIME_FORMATS)[number];
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
export type UpdateUserPreferencesBody = z.infer<
  typeof UpdateUserPreferencesBodySchema
>;
