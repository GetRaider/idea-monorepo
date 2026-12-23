import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

import { IsoDateTimeSchema } from "./iso.ts";
import { DEFAULT_SPACE_COLOR, SpaceColorSchema } from "./space-colors.ts";
import { TaskWeekdaySchema, TimeZoneSchema } from "./recurrence.ts";

export const COUNTER_TARGET_MAX = 999;

export const COUNTER_SKIP_REASON_MAX_LENGTH = TEXT_LIMITS.shortText;

export const COUNTER_DAY_INTERVAL_MAX = 99;

/** Monday first, the order a schedule is stored and shown in. */
export const COUNTER_WEEKDAYS = [
  { code: "MO", label: "Mon" },
  { code: "TU", label: "Tue" },
  { code: "WE", label: "Wed" },
  { code: "TH", label: "Thu" },
  { code: "FR", label: "Fri" },
  { code: "SA", label: "Sat" },
  { code: "SU", label: "Sun" },
] as const;

export const CounterScheduleSchema = z.discriminatedUnion("frequency", [
  z
    .object({
      frequency: z.literal("daily"),
      interval: z.number().int().min(1).max(COUNTER_DAY_INTERVAL_MAX),
    })
    .strict(),
  z
    .object({
      frequency: z.literal("weekly"),
      interval: z.number().int().min(1).max(2),
      weekdays: z
        .array(TaskWeekdaySchema)
        .min(1)
        .max(7)
        .refine((days) => new Set(days).size === days.length, {
          message: "Duplicate weekday",
        }),
    })
    .strict(),
  z
    .object({
      frequency: z.literal("monthly"),
      /** Shorter months use their last day. */
      monthDay: z.number().int().min(1).max(31),
    })
    .strict(),
]);

export const CounterStatusSchema = z.enum(["active", "archived"]);

export const CounterDayOutcomeSchema = z.enum(["met", "excused", "failed"]);

const occurrenceStatusSchema = z.enum(["completed", "skipped", "failed"]);

const localDateSchema = z.iso.date();

const nameSchema = z.string().trim().min(1).max(TEXT_LIMITS.name);

const targetSchema = z.number().int().min(1).max(COUNTER_TARGET_MAX);

const idSchema = z.string().min(1);

const spaceIdsSchema = z
  .array(idSchema)
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "Duplicate space",
  });

const sectionNameSchema = z.string().trim().min(1).max(TEXT_LIMITS.sectionName);

const ruleShape = {
  schedule: CounterScheduleSchema,
  /** Completions wanted on each scheduled day. */
  target: targetSchema,
};

export const CounterOccurrenceSchema = z.object({
  id: z.string(),
  date: localDateSchema,
  status: occurrenceStatusSchema,
  source: z.enum(["manual", "task", "system"]),
  skipReason: z.string().nullable(),
  taskId: z.string().nullable(),
  taskSummary: z.string().nullable(),
  deletable: z.boolean(),
  createdAt: IsoDateTimeSchema,
});

export const CounterDaySchema = z.object({
  date: localDateSchema,
  /** The Counter is scheduled on this day, or the day has history. */
  tracked: z.boolean(),
  loggable: z.boolean(),
  fill: z.enum(["empty", "partial", "filled"]),
  capacity: z.number().int().positive(),
  completed: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  canComplete: z.boolean(),
  occurrences: z.array(CounterOccurrenceSchema),
});

export const CounterSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The Counters page section it sits in. */
  sectionId: z.string().nullable(),
  color: SpaceColorSchema,
  /** Spaces whose Task completions may count. */
  spaceIds: z.array(z.string()),
  /** Every Task completed in a linked space counts, not only picked ones. */
  countsAnyTask: z.boolean(),
  /** Counters are listed from the lowest position up. */
  position: z.number(),
  ...ruleShape,
  timeZone: z.string(),
  showInToday: z.boolean(),
  status: CounterStatusSchema,
  today: localDateSchema,
  progress: z.object({
    /** Null when the Counter is not scheduled today or is archived. */
    today: z
      .object({
        completed: z.number().int().nonnegative(),
        target: z.number().int().positive(),
      })
      .nullable(),
    /** The next scheduled day after today; null when archived. */
    nextDate: localDateSchema.nullable(),
  }),
  pendingChange: z
    .object({ ...ruleShape, effectiveDate: localDateSchema })
    .nullable(),
  stats: z.object({
    totalDays: z.number().int().nonnegative(),
    streak: z.number().int().nonnegative(),
    /** Never below the current streak. */
    bestStreak: z.number().int().nonnegative(),
  }),
  week: z.array(CounterDaySchema).length(7),
});

export const CounterLinkSchema = z.object({
  id: z.string(),
  kind: z.enum(["task", "series"]),
  taskId: z.string().nullable(),
  seriesId: z.string().nullable(),
  title: z.string(),
  taskKey: z.string().nullable(),
  /** The linked space the picked Task is in. */
  spaceId: z.string(),
});

export const CounterDetailSchema = CounterSchema.extend({
  links: z.array(CounterLinkSchema),
  history: z.array(CounterOccurrenceSchema),
  /** Every day of the asked month. */
  month: z.array(CounterDaySchema),
});

export const CounterDateSchema = localDateSchema;

const CounterWeekQuerySchema = z.object({
  /** Last day of the seven-day strip; today when omitted. */
  until: localDateSchema.optional(),
});

export const CounterDetailQuerySchema = CounterWeekQuerySchema.extend({
  /** YYYY-MM; the month today is in when omitted. */
  month: z
    .string()
    .regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
    .optional(),
});

export const ListCountersQuerySchema = CounterWeekQuerySchema.extend({
  status: CounterStatusSchema.default("active"),
});

export const CreateCounterBodySchema = z
  .object({
    name: nameSchema,
    ...ruleShape,
    timeZone: TimeZoneSchema,
    showInToday: z.boolean().default(true),
    sectionId: idSchema.nullable().default(null),
    color: SpaceColorSchema.default(DEFAULT_SPACE_COLOR),
    spaceIds: spaceIdsSchema.default([]),
  })
  .strict();

export const UpdateCounterBodySchema = z
  .object({
    name: nameSchema.optional(),
    schedule: CounterScheduleSchema.optional(),
    target: targetSchema.optional(),
    showInToday: z.boolean().optional(),
    sectionId: idSchema.nullable().optional(),
    color: SpaceColorSchema.optional(),
    /** The whole set; spaces left out are unlinked with their picked Tasks. */
    spaceIds: spaceIdsSchema.optional(),
    countsAnyTask: z.boolean().optional(),
    position: z.number().finite().optional(),
  })
  .strict();

export const CounterSectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number(),
});

export const CreateCounterSectionBodySchema = z
  .object({ name: sectionNameSchema })
  .strict();

export const UpdateCounterSectionBodySchema = z
  .object({
    name: sectionNameSchema.optional(),
    position: z.number().finite().optional(),
  })
  .strict();

export const SetCounterDayBodySchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("completed"), count: targetSchema }).strict(),
  z.object({ status: z.literal("failed") }).strict(),
  z
    .object({
      status: z.literal("skipped"),
      skipReason: z.string().trim().min(1).max(COUNTER_SKIP_REASON_MAX_LENGTH),
    })
    .strict(),
  z.object({ status: z.literal("empty") }).strict(),
]);

export const LinkCounterTaskBodySchema = z
  .object({ taskId: z.string().min(1) })
  .strict();

/** "Daily", "Weekdays", "Mon, Wed", "Every 2 weeks on Mon", "Monthly on day 5". */
export function formatCounterSchedule(schedule: CounterSchedule): string {
  if (schedule.frequency === "monthly") {
    return `Monthly on day ${schedule.monthDay}`;
  }
  if (schedule.frequency === "daily") {
    return schedule.interval === 1
      ? "Daily"
      : `Every ${schedule.interval} days`;
  }
  const chosen = COUNTER_WEEKDAYS.filter((day) =>
    schedule.weekdays.includes(day.code),
  );
  const days = weekdaysLabel(chosen.map((day) => day.label));
  if (schedule.interval === 1) return days;
  return `Every ${schedule.interval} weeks on ${chosen.length === 7 ? "every day" : days}`;
}

/** "Once a day · Mon, Wed", "3× a day · Daily". */
export function formatCounterRule(rule: CounterRule): string {
  const times = rule.target === 1 ? "Once a day" : `${rule.target}× a day`;
  return `${times} · ${formatCounterSchedule(rule.schedule)}`;
}

function weekdaysLabel(labels: string[]): string {
  if (labels.length === 7) return "Daily";
  if (labels.join() === "Mon,Tue,Wed,Thu,Fri") return "Weekdays";
  return labels.join(", ");
}

export type CounterSchedule = z.infer<typeof CounterScheduleSchema>;
export type CounterFrequency = CounterSchedule["frequency"];
export type CounterStatus = z.infer<typeof CounterStatusSchema>;
export type CounterDayOutcome = z.infer<typeof CounterDayOutcomeSchema>;
export type CounterOccurrence = z.infer<typeof CounterOccurrenceSchema>;
export type CounterOccurrenceStatus = CounterOccurrence["status"];
export type CounterOccurrenceSource = CounterOccurrence["source"];
export type CounterDay = z.infer<typeof CounterDaySchema>;
export type CounterFill = CounterDay["fill"];
export type Counter = z.infer<typeof CounterSchema>;
export type CounterPendingChange = NonNullable<Counter["pendingChange"]>;
export type CounterLink = z.infer<typeof CounterLinkSchema>;
export type CounterSection = z.infer<typeof CounterSectionSchema>;
export type CreateCounterSectionBody = z.infer<
  typeof CreateCounterSectionBodySchema
>;
export type UpdateCounterSectionBody = z.infer<
  typeof UpdateCounterSectionBodySchema
>;
export type CounterDetail = z.infer<typeof CounterDetailSchema>;
export type ListCountersQuery = z.infer<typeof ListCountersQuerySchema>;
export type CounterDetailQuery = z.infer<typeof CounterDetailQuerySchema>;
export type CreateCounterBody = z.infer<typeof CreateCounterBodySchema>;
export type UpdateCounterBody = z.infer<typeof UpdateCounterBodySchema>;
export type SetCounterDayBody = z.infer<typeof SetCounterDayBodySchema>;
export type LinkCounterTaskBody = z.infer<typeof LinkCounterTaskBodySchema>;

export interface CounterRule {
  schedule: CounterSchedule;
  target: number;
}
