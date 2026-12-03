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
