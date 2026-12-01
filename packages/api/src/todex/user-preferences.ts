import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

export const UserPreferencesSchema = z.object({
  calendarEnabled: z.boolean(),
  countersEnabled: z.boolean(),
  /** IANA zone name. The API names local days and labels records with it. */
  timeZone: z.string().trim().min(1).max(TEXT_LIMITS.timeZone),
});

/** Only the settings sent are changed. */
export const UpdateUserPreferencesBodySchema =
  UserPreferencesSchema.partial().refine(
    (body) => Object.values(body).some((value) => value !== undefined),
    { message: "Send at least one preference" },
  );

export type UserPreferences = z.infer<typeof UserPreferencesSchema>;
export type UpdateUserPreferencesBody = z.infer<
  typeof UpdateUserPreferencesBodySchema
>;
