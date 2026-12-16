import { z } from "zod";

export const DEFAULT_SLOT_LIMIT = 2;
export const MAX_CHECKPOINTS_PER_DAY = 12;
export const MIN_PASSWORD_LENGTH = 8;
export const CHALLENGE_MEMBER_LIMIT = 5;

export const LIFE_AREA_IDS = [
  "health",
  "fitness",
  "mind",
  "work",
  "home",
  "relationships",
  "learning",
  "other",
] as const;

export const LIFE_AREA_NAMES: Record<(typeof LIFE_AREA_IDS)[number], string> = {
  health: "Health",
  fitness: "Fitness",
  mind: "Mind",
  work: "Work",
  home: "Home",
  relationships: "Relationships",
  learning: "Learning",
  other: "Other",
};

export const LIFE_AREAS = LIFE_AREA_IDS.map((id) => ({
  id,
  name: LIFE_AREA_NAMES[id],
  slotLimit: DEFAULT_SLOT_LIMIT,
}));

export const HABIT_STATUSES = [
  "backlog",
  "establishing",
  "established",
] as const;

export const CHECK_IN_STATUSES = ["completed", "failed", "skipped"] as const;
export const HABIT_VISIBILITIES = ["private", "public"] as const;

export const SKIP_REASONS = [
  "sick",
  "travel",
  "day_off",
  "too_busy",
  "other",
] as const;

export const habitStatusSchema = z.enum(HABIT_STATUSES);
export const habitVisibilitySchema = z.enum(HABIT_VISIBILITIES);
export const checkInStatusSchema = z.enum(CHECK_IN_STATUSES);
export const skipReasonSchema = z.enum(SKIP_REASONS);
export const lifeAreaIdSchema = z.enum(LIFE_AREA_IDS);
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .refine(isRealIsoDate, "Expected a real calendar date");
export const timeZoneSchema = z
  .string()
  .min(1)
  .refine(isValidTimeZone, "Expected a valid IANA timezone");

const nameSchema = z.string().trim().min(1).max(80);
const whySchema = z.string().trim().min(1).max(500);
const triggerSchema = z.string().trim().min(1).max(200);
export const triggerTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time (HH:mm).");
const acceptanceCriteriaSchema = z.string().trim().min(1).max(500);
const checkpointsPerDaySchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_CHECKPOINTS_PER_DAY);
const checkpointLabelSchema = z.string().trim().min(1).max(40);
const weekdaysSchema = z
  .array(z.number().int().min(1).max(7))
  .min(1)
  .max(7)
  .transform((weekdays) => [...new Set(weekdays)].sort());
const noteSchema = z.preprocess((value) => {
  if (typeof value !== "string") return value;
  const trimmedValue = value.trim();
  return trimmedValue.length === 0 ? null : trimmedValue;
}, z.string().min(1).max(500).nullable());

const habitFieldsSchema = z
  .object({
    lifeAreaId: lifeAreaIdSchema,
    name: nameSchema,
    why: whySchema,
    trigger: triggerSchema,
    triggerTime: triggerTimeSchema.nullable().optional(),
    acceptanceCriteria: acceptanceCriteriaSchema,
    checkpointsPerDay: checkpointsPerDaySchema,
    checkpointLabels: z.array(checkpointLabelSchema).nullable(),
    weekdays: weekdaysSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.checkpointLabels &&
      value.checkpointLabels.length !== value.checkpointsPerDay
    ) {
      context.addIssue({
        code: "custom",
        path: ["checkpointLabels"],
        message: "Provide one label per checkpoint, or none.",
      });
    }
  });

export const requestContextSchema = z
  .object({
    timeZone: timeZoneSchema,
    date: isoDateSchema,
  })
  .strict();

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Expected an email address");
const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH).max(200);
const displayNameSchema = z.string().trim().min(1).max(80);

export const signUpSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    displayName: displayNameSchema,
  })
  .strict();

export const signInSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const currentUserSchema = z.object({
  id: z.string().uuid(),
  email: emailSchema,
  displayName: displayNameSchema,
});

export const createHabitSchema = habitFieldsSchema;

export const copyHabitSchema = z.object({ why: whySchema }).strict();

export const updateHabitVisibilitySchema = z
  .object({
    definitionVisibility: habitVisibilitySchema,
    progressVisibility: habitVisibilitySchema,
  })
  .strict()
  .refine(
    (visibility) =>
      visibility.definitionVisibility === "public" ||
      visibility.progressVisibility === "private",
    {
      path: ["progressVisibility"],
      message: "Publish the habit before sharing progress.",
    },
  );

export const updateHabitSchema = z
  .object({
    lifeAreaId: lifeAreaIdSchema.optional(),
    name: nameSchema.optional(),
    why: whySchema.optional(),
    trigger: triggerSchema.optional(),
    triggerTime: triggerTimeSchema.nullable().optional(),
    acceptanceCriteria: acceptanceCriteriaSchema.optional(),
    checkpointsPerDay: checkpointsPerDaySchema.optional(),
    checkpointLabels: z.array(checkpointLabelSchema).nullable().optional(),
    weekdays: weekdaysSchema.optional(),
    timeZone: timeZoneSchema,
    date: isoDateSchema,
  })
  .strict()
  .refine(
    (value) =>
      Object.keys(value).some((key) => key !== "timeZone" && key !== "date"),
    "At least one habit field is required",
  );

export const startEstablishingSchema = requestContextSchema;

const checkpointStatusSchema = z.enum(["open", ...CHECK_IN_STATUSES]);

export const putCheckInSchema = z
  .object({
    status: checkpointStatusSchema,
    skipReason: skipReasonSchema.nullable().optional().default(null),
    note: noteSchema.optional().default(null),
    timeZone: timeZoneSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.status === "skipped" && !value.skipReason) {
      context.addIssue({
        code: "custom",
        path: ["skipReason"],
        message: "Choose a reason to save a skip.",
      });
    }
    if (value.status !== "skipped" && value.skipReason) {
      context.addIssue({
        code: "custom",
        path: ["skipReason"],
        message: "A skip reason is only stored when the checkpoint is skipped.",
      });
    }
    if (value.status === "open" && value.note) {
      context.addIssue({
        code: "custom",
        path: ["note"],
        message: "An open checkpoint cannot have a note.",
      });
    }
  });

export const lifeAreaSchema = z.object({
  id: lifeAreaIdSchema,
  name: z.string(),
  slotLimit: z.number().int().positive(),
  slotsUsed: z.number().int().nonnegative(),
});

export const todayCheckpointSchema = z.object({
  index: z.number().int().nonnegative(),
  label: z.string().nullable(),
  status: checkpointStatusSchema,
  skipReason: skipReasonSchema.nullable(),
  note: z.string().nullable(),
});

export const windowCountsSchema = z.object({
  completed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
});

export const habitSchema = z.object({
  id: z.string().uuid(),
  lifeAreaId: lifeAreaIdSchema,
  name: nameSchema,
  why: z.string(),
  trigger: z.string(),
  triggerTime: triggerTimeSchema.nullable(),
  acceptanceCriteria: z.string(),
  checkpointsPerDay: checkpointsPerDaySchema,
  checkpointLabels: z.array(z.string()).nullable(),
  weekdays: z.array(z.number().int().min(1).max(7)),
  status: habitStatusSchema,
  establishingStartedAt: z.string().datetime().nullable(),
  establishedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  scheduledToday: z.boolean(),
  establishingDay: z.number().int().positive().nullable(),
  establishmentEligible: z.boolean(),
  definitionVisibility: habitVisibilitySchema,
  progressVisibility: habitVisibilitySchema,
  sourceHabitId: z.string().uuid().nullable(),
  challengeId: z.string().uuid().nullable(),
  completionRate: z.number().min(0).max(1).nullable(),
  windowCounts: windowCountsSchema,
  streak: z.number().int().nonnegative(),
  todayCheckpoints: z.array(todayCheckpointSchema),
});

export const sharedHabitDefinitionSchema = habitSchema.pick({
  name: true,
  lifeAreaId: true,
  trigger: true,
  triggerTime: true,
  acceptanceCriteria: true,
  checkpointsPerDay: true,
  checkpointLabels: true,
  weekdays: true,
});

export const sharedProgressSchema = z.object({
  counts: windowCountsSchema,
  completionRate: z.number().min(0).max(1).nullable(),
});

export const marketplaceHabitSchema = sharedHabitDefinitionSchema.extend({
  id: z.string().uuid(),
  authorName: displayNameSchema,
  progress: sharedProgressSchema.nullable(),
});

export const createChallengeSchema = z
  .object({ habitId: z.string().uuid() })
  .strict();
export const joinChallengeSchema = z.object({ why: whySchema }).strict();

export const challengeSummarySchema = sharedHabitDefinitionSchema.extend({
  id: z.string().uuid(),
  authorName: displayNameSchema,
  memberCount: z.number().int().nonnegative(),
  myHabitId: z.string().uuid().nullable(),
});

export const challengeDetailSchema = challengeSummarySchema.extend({
  members: z
    .array(
      sharedProgressSchema.extend({
        displayName: displayNameSchema,
        isMe: z.boolean(),
      }),
    )
    .nullable(),
});

export const checkInSchema = z.object({
  id: z.string(),
  habitId: z.string().uuid(),
  date: isoDateSchema,
  checkpointIndex: z.number().int().nonnegative(),
  status: checkInStatusSchema,
  skipReason: skipReasonSchema.nullable(),
  note: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const errorEnvelopeSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional().default({}),
});

export const WEEK_CELL_STATES = [
  "off",
  "open",
  "completed",
  "failed",
  "skipped",
  "partial",
] as const;

export const weekCellStateSchema = z.enum(WEEK_CELL_STATES);

export const weekHabitSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  lifeAreaId: lifeAreaIdSchema,
  status: habitStatusSchema,
  streak: z.number().int().nonnegative(),
  checkpointsPerDay: checkpointsPerDaySchema,
  days: z.array(
    z.object({
      date: isoDateSchema,
      state: weekCellStateSchema,
    }),
  ),
});

export const weekResponseSchema = z.object({
  anchorDate: isoDateSchema,
  days: z.array(z.object({ date: isoDateSchema })),
  habits: z.array(weekHabitSchema),
});

function isRealIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  return (
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day
  );
}

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export type LifeAreaId = z.infer<typeof lifeAreaIdSchema>;
export type HabitStatus = z.infer<typeof habitStatusSchema>;
export type CopyHabitInput = z.infer<typeof copyHabitSchema>;
export type UpdateHabitVisibilityInput = z.infer<
  typeof updateHabitVisibilitySchema
>;
export type MarketplaceHabit = z.infer<typeof marketplaceHabitSchema>;
export type SharedHabitDefinition = z.infer<typeof sharedHabitDefinitionSchema>;
export type ChallengeSummary = z.infer<typeof challengeSummarySchema>;
export type ChallengeDetail = z.infer<typeof challengeDetailSchema>;
export type CheckInStatus = z.infer<typeof checkInStatusSchema>;
export type SkipReason = z.infer<typeof skipReasonSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type CurrentUser = z.infer<typeof currentUserSchema>;
export type CreateHabitInput = z.infer<typeof createHabitSchema>;
export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;
export type RequestContext = z.infer<typeof requestContextSchema>;
export type PutCheckInInput = z.infer<typeof putCheckInSchema>;
export type LifeArea = z.infer<typeof lifeAreaSchema>;
export type TodayCheckpoint = z.infer<typeof todayCheckpointSchema>;
export type Habit = z.infer<typeof habitSchema>;
export type CheckIn = z.infer<typeof checkInSchema>;
export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;
export type HabitListResponse = {
  lifeAreas: LifeArea[];
  habits: Habit[];
};
export type HabitMutationResponse = {
  habit: Habit;
  lifeAreas: LifeArea[];
};
export type HabitDetailResponse = {
  habit: Habit;
  lifeArea: LifeArea;
  checkIns: CheckIn[];
};
export type WeekCellState = z.infer<typeof weekCellStateSchema>;
export type WeekHabit = z.infer<typeof weekHabitSchema>;
export type WeekResponse = z.infer<typeof weekResponseSchema>;
