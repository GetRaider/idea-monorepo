import { z } from "zod";

/** Minutes in a day; a day may end after midnight, up to 06:00 next morning. */
export const MINUTES_PER_DAY = 1440;
export const LATEST_DAY_END_MINUTE = 1800;
export const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;

/** Cut order: P3 first, then P2, then P1; P0 is never cut. */
export const ALLOCATION_TIERS = ["p0", "p1", "p2", "p3"] as const;
export const AllocationTierSchema = z.enum(ALLOCATION_TIERS);

/** 0 = Sunday … 6 = Saturday, the same order as `TASK_WEEKDAYS`. */
export const WeekdayIndexSchema = z.number().int().min(0).max(6);

const DayMinutesSchema = z.number().int().min(0).max(MINUTES_PER_DAY);

export const TimeAllocationSchema = z
  .object({
    weekday: WeekdayIndexSchema,
    minutes: DayMinutesSchema,
    minMinutes: DayMinutesSchema,
    maxMinutes: DayMinutesSchema,
  })
  .refine(
    (row) => row.minMinutes <= row.minutes && row.minutes <= row.maxMinutes,
    { message: "Floor ≤ allocation ≤ cap" },
  );

export const SpaceDistributionSchema = z.object({
  spaceId: z.string().min(1),
  tier: AllocationTierSchema.nullable(),
  /** Weekdays without a row have no allocation. */
  allocations: z
    .array(TimeAllocationSchema)
    .max(7)
    .refine(uniqueWeekdays, { message: "One allocation per weekday" }),
});

export const DayBoundsSchema = z
  .object({
    weekday: WeekdayIndexSchema,
    startMinute: z
      .number()
      .int()
      .min(0)
      .max(MINUTES_PER_DAY - 1),
    endMinute: z.number().int().min(1).max(LATEST_DAY_END_MINUTE),
    /** A repeating event whose occurrence that day sets the start (e.g. Wake Up); the fixed time is the fallback. */
    startAnchorEventId: z.string().min(1).nullable().optional(),
    /** A repeating event whose occurrence that night sets the end (e.g. Sleep). */
    endAnchorEventId: z.string().min(1).nullable().optional(),
    /** How much of the day goes to tasks; without it the capacity follows the allocations. */
    executionMinutes: z
      .number()
      .int()
      .min(1)
      .max(MINUTES_PER_DAY)
      .nullable()
      .optional(),
  })
  .refine((row) => row.endMinute > row.startMinute, {
    message: "Day end must be after day start",
  });

export const TimeDistributionSchema = z.object({
  spaces: z.array(SpaceDistributionSchema),
  /** Always all seven weekdays; unset ones read as the default day. */
  dayBounds: z.array(DayBoundsSchema).length(7),
});

/** Listed Spaces and weekdays are replaced; everything not listed stays as it is. */
export const UpdateTimeDistributionBodySchema = z.object({
  spaces: z
    .array(SpaceDistributionSchema)
    .refine(
      (spaces) =>
        new Set(spaces.map((space) => space.spaceId)).size === spaces.length,
      {
        message: "Each Space once",
      },
    ),
  dayBounds: z
    .array(DayBoundsSchema)
    .max(7)
    .refine(uniqueWeekdays, { message: "One day bound per weekday" }),
});

/** Start and end of one local date, in minutes from its midnight. */
export const UpdateDayOverrideBodySchema = z
  .object({
    startMinute: z
      .number()
      .int()
      .min(0)
      .max(MINUTES_PER_DAY - 1),
    endMinute: z.number().int().min(1).max(LATEST_DAY_END_MINUTE),
  })
  .strict()
  .refine((row) => row.endMinute > row.startMinute, {
    message: "Day end must be after day start",
  });

/** With a time zone, days anchored to events read that day's occurrence times. */
export const DayQuerySchema = z
  .object({ timeZone: z.string().trim().min(1).max(100).optional() })
  .strict();

export const DayForDateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  /** false = the weekday's default bounds. */
  overridden: z.boolean(),
});

/** The PRD default day: 08:30 → 00:00. */
export const DEFAULT_DAY_BOUNDS = {
  startMinute: 510,
  endMinute: 1440,
} as const;

function uniqueWeekdays(rows: { weekday: number }[]) {
  return new Set(rows.map((row) => row.weekday)).size === rows.length;
}

export type AllocationTier = z.infer<typeof AllocationTierSchema>;
export type TimeAllocation = z.infer<typeof TimeAllocationSchema>;
export type SpaceDistribution = z.infer<typeof SpaceDistributionSchema>;
export type DayBounds = z.infer<typeof DayBoundsSchema>;
export type TimeDistribution = z.infer<typeof TimeDistributionSchema>;
export type UpdateDayOverrideBody = z.infer<typeof UpdateDayOverrideBodySchema>;
export type DayForDate = z.infer<typeof DayForDateSchema>;
export type UpdateTimeDistributionBody = z.infer<
  typeof UpdateTimeDistributionBodySchema
>;
export type DayQuery = z.infer<typeof DayQuerySchema>;
