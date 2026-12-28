import { z } from "zod";

import { IsoDateTimeSchema } from "./iso.ts";

/** Newest first. */
export const TaskActivitySchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      startedAt: IsoDateTimeSchema,
      /** Time on this task only. */
      seconds: z.number().int().nonnegative(),
    }),
  ),
  agentReports: z.array(
    z.object({
      id: z.string(),
      summary: z.string(),
      outcome: z.enum(["implemented", "blocked", "partial"]),
      createdAt: IsoDateTimeSchema,
    }),
  ),
});

export type TaskActivity = z.infer<typeof TaskActivitySchema>;
