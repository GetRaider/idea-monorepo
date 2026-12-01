import { z } from "zod";

import { IsoDateTimeSchema } from "./iso.ts";
import { TEXT_LIMITS } from "./limits.ts";

export const SpaceFolderSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  name: z.string(),
  emoji: z.string().nullable(),
  position: z.number().finite(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const CreateSpaceFolderBodySchema = z
  .object({
    name: z.string().min(1).max(TEXT_LIMITS.name),
    emoji: z.string().max(TEXT_LIMITS.emoji).nullable().optional(),
  })
  .strict();

export const UpdateSpaceFolderBodySchema = z
  .object({
    name: z.string().min(1).max(TEXT_LIMITS.name).optional(),
    emoji: z.string().max(TEXT_LIMITS.emoji).nullable().optional(),
    position: z.number().finite().optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "No changes",
  });

export type SpaceFolder = z.infer<typeof SpaceFolderSchema>;
export type CreateSpaceFolderBody = z.infer<typeof CreateSpaceFolderBodySchema>;
export type UpdateSpaceFolderBody = z.infer<typeof UpdateSpaceFolderBodySchema>;
