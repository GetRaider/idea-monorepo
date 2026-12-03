import { z } from "zod";

/**
 * How calendar autoscale treats an event: Locked never moves or resizes,
 * Fixed length moves but never shrinks, Flexible moves and shrinks.
 */
export const AUTOSCALE_MODES = ["locked", "fixed_length", "flexible"] as const;
export const AutoscaleModeSchema = z.enum(AUTOSCALE_MODES);

const LocalDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Locks a series' occurrences on these local dates; one date = one occurrence. */
export const AutoscaleLockSchema = z.object({
  id: z.string(),
  eventId: z.string(),
  fromDate: LocalDateSchema,
  /** null = from `fromDate` on, with no end. */
  untilDate: LocalDateSchema.nullable(),
});

export const CreateAutoscaleLockBodySchema = z
  .object({
    fromDate: LocalDateSchema,
    untilDate: LocalDateSchema.nullable(),
  })
  .strict()
  .refine(
    (body) => body.untilDate === null || body.untilDate >= body.fromDate,
    {
      message: "The lock must end on or after its first day",
    },
  );

/**
 * The mode autoscale uses for one occurrence, first match wins: no Space,
 * organized by someone else, a lock on its date, the occurrence's own mode,
 * the series mode, then Flexible.
 */
export function resolveAutoscaleMode(input: {
  /** The occurrence's own row: an exception, a one-off event or the series master. */
  event: AutoscaleModeSource;
  /** The series master, when `event` is an exception or an occurrence of it. */
  master?: Pick<AutoscaleModeSource, "autoscaleMode"> | null;
  /** Local date of the occurrence, `YYYY-MM-DD`. */
  date: string;
  locks: Pick<AutoscaleLock, "fromDate" | "untilDate">[];
}): ResolvedAutoscaleMode {
  const { event, master, date, locks } = input;
  if (!event.spaceId) return { mode: "locked", reason: "no_space" };
  if (!event.organizerSelf) return { mode: "locked", reason: "organizer" };
  if (locks.some((lock) => lockCovers(lock, date))) {
    return { mode: "locked", reason: "lock" };
  }
  if (master && event.autoscaleMode) {
    return { mode: event.autoscaleMode, reason: "occurrence" };
  }
  const seriesMode = master ? master.autoscaleMode : event.autoscaleMode;
  if (seriesMode) return { mode: seriesMode, reason: "series" };
  return { mode: "flexible", reason: "default" };
}

export function lockCovers(
  lock: Pick<AutoscaleLock, "fromDate" | "untilDate">,
  date: string,
) {
  return (
    lock.fromDate <= date && (lock.untilDate === null || date <= lock.untilDate)
  );
}

export type AutoscaleMode = z.infer<typeof AutoscaleModeSchema>;
export type AutoscaleLock = z.infer<typeof AutoscaleLockSchema>;
export type CreateAutoscaleLockBody = z.infer<
  typeof CreateAutoscaleLockBodySchema
>;

export interface AutoscaleModeSource {
  spaceId: string | null;
  organizerSelf: boolean;
  /** null = inherit (the series mode for an exception, Flexible otherwise). */
  autoscaleMode: AutoscaleMode | null;
}

export interface ResolvedAutoscaleMode {
  mode: AutoscaleMode;
  reason:
    | "no_space"
    | "organizer"
    | "lock"
    | "occurrence"
    | "series"
    | "default";
}

const MinuteIntervalSchema = z.object({
  /** Minutes from local midnight of the previewed date. */
  start: z.number().int(),
  end: z.number().int(),
});

/** Rescale one local date; omitted bounds use the date's override or weekday default. */
const RescaleTargetSchema = z
  .object({
    date: LocalDateSchema,
    timeZone: z.string().trim().min(1).max(100),
  })
  .strict();

const RescaleBoundsShape = {
  startMinute: z.number().int().min(0).max(1439).optional(),
  endMinute: z.number().int().min(1).max(1800).optional(),
};

function withBoundsRules<T extends { startMinute?: number; endMinute?: number }>(
  schema: z.ZodType<T>,
) {
  return schema
    .refine((body) => (body.startMinute === undefined) === (body.endMinute === undefined), {
      message: "Send both startMinute and endMinute, or neither",
    })
    .refine(
      (body) =>
        body.startMinute === undefined ||
        body.endMinute === undefined ||
        body.endMinute > body.startMinute,
      { message: "Day end must be after day start" },
    );
}

export const RescaleRequestSchema = withBoundsRules(
  RescaleTargetSchema.extend(RescaleBoundsShape),
);

/** Apply runs the same rescale again and refuses it (409) when the plan no longer matches the preview. */
export const RescaleApplyRequestSchema = withBoundsRules(
  RescaleTargetSchema.extend({
    ...RescaleBoundsShape,
    planHash: z.string().regex(/^[0-9a-f]{64}$/),
  }),
);

/** Undo restores the rows the last apply on this date changed. */
export const RescaleUndoRequestSchema = RescaleTargetSchema;

export const RescaleChangeSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.enum(["moved", "resized"]),
    key: z.string(),
    from: MinuteIntervalSchema,
    to: MinuteIntervalSchema,
  }),
  z.object({
    kind: z.literal("split"),
    key: z.string(),
    from: MinuteIntervalSchema,
    to: z.array(MinuteIntervalSchema),
  }),
  z.object({
    kind: z.literal("dropped"),
    key: z.string(),
    from: MinuteIntervalSchema,
  }),
]);

export const RescaleBlockSchema = MinuteIntervalSchema.extend({
  /** Same key as the calendar grid's block for this occurrence. */
  key: z.string(),
  eventId: z.string(),
  seriesEventId: z.string().nullable(),
  originalStart: z.string().nullable(),
  title: z.string(),
  spaceId: z.string().nullable(),
  mode: AutoscaleModeSchema,
});

export const RescalePreviewSchema = z.object({
  date: LocalDateSchema,
  timeZone: z.string(),
  /** The instant the date starts; block minutes count from here. */
  dayStart: z.string(),
  window: MinuteIntervalSchema,
  /** Hash of the blocks, Spaces and bounds; apply refuses a stale one. */
  planHash: z.string(),
  blocks: z.array(RescaleBlockSchema),
  changes: z.array(RescaleChangeSchema),
  perSpace: z.array(
    z.object({
      spaceId: z.string(),
      allocated: z.number().int(),
      before: z.number().int(),
      after: z.number().int(),
    }),
  ),
  /** Set when the day can't fit; nothing can be applied. */
  deficit: z
    .object({
      minutes: z.number().int(),
      bySpace: z.array(z.object({ spaceId: z.string(), minutes: z.number().int() })),
    })
    .nullable(),
});

export type RescaleRequest = z.infer<typeof RescaleRequestSchema>;
export type RescaleApplyRequest = z.infer<typeof RescaleApplyRequestSchema>;
export type RescaleUndoRequest = z.infer<typeof RescaleUndoRequestSchema>;
export type RescaleChange = z.infer<typeof RescaleChangeSchema>;
export type RescaleBlock = z.infer<typeof RescaleBlockSchema>;
export type RescalePreview = z.infer<typeof RescalePreviewSchema>;
