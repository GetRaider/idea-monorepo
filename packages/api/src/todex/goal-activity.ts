import { z } from "zod";

import { IsoDateTimeSchema } from "./iso.ts";
import { TEXT_LIMITS } from "./limits.ts";

const EntrySchema = z.object({
  id: z.string(),
  createdAt: IsoDateTimeSchema,
});

export const GoalCommentSchema = EntrySchema.extend({
  kind: z.literal("comment"),
  text: z.string(),
});

const GoalCreatedSchema = EntrySchema.extend({ kind: z.literal("created") });

/**
 * `status` holds goal statuses, `deadline` dates (YYYY-MM-DD) and `when` a period such as
 * "2027" or "Q1 2027". Null is none.
 */
const GoalChangeSchema = EntrySchema.extend({
  kind: z.enum(["status", "deadline", "when"]),
  from: z.string().nullable(),
  to: z.string().nullable(),
});

export const GoalActivitySchema = z.discriminatedUnion("kind", [
  GoalCommentSchema,
  GoalCreatedSchema,
  GoalChangeSchema,
]);

export const CreateGoalCommentBodySchema = z
  .object({ text: z.string().trim().min(1).max(TEXT_LIMITS.longText) })
  .strict();

/** "Q1 2027", "2027", or null for a goal in Backlog. */
export function goalPeriodName(
  year: number | null,
  quarter: number | null,
): string | null {
  if (year === null) return null;
  return quarter === null ? String(year) : `Q${quarter} ${year}`;
}

export type GoalComment = z.infer<typeof GoalCommentSchema>;
export type GoalChange = z.infer<typeof GoalChangeSchema>;
export type GoalActivity = z.infer<typeof GoalActivitySchema>;
export type CreateGoalCommentBody = z.infer<typeof CreateGoalCommentBodySchema>;
