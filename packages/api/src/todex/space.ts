import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

import { SpaceSectionSchema } from "./section.ts";
import { IsoDateTimeSchema } from "./iso.ts";
import { SpaceProgressStageSchema } from "./progress-stage.ts";
import { SpaceColorSchema } from "./space-colors.ts";
import { SpaceIconSchema } from "./space-icons.ts";

export const MAX_INITIAL_SECTIONS = 20;

export const SpaceSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  folderId: z.string().nullable(),
  isInbox: z.boolean(),
  name: z.string(),
  emoji: z.string().nullable(),
  color: SpaceColorSchema,
  /** null shows the board icon. */
  icon: SpaceIconSchema.nullable(),
  position: z.number().finite(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const ListSpacesQuerySchema = z.object({
  folderId: z.string().optional(),
});

export const CreateSpaceBodySchema = z.object({
  name: z.string().min(1).max(TEXT_LIMITS.name),
  folderId: z.string().nullable().optional(),
  emoji: z.string().max(TEXT_LIMITS.emoji).nullable().optional(),
  color: SpaceColorSchema.optional(),
  icon: SpaceIconSchema.nullable().optional(),
  /** The first one is the default section. Without it the Space starts with "General". */
  sections: z
    .array(z.string().trim().min(1).max(TEXT_LIMITS.name))
    .min(1)
    .max(MAX_INITIAL_SECTIONS)
    .refine(
      (names) =>
        new Set(names.map((name) => name.toLowerCase())).size === names.length,
      { message: "Each section once" },
    )
    .optional(),
});

export const UpdateSpaceBodySchema = z.object({
  name: z.string().min(1).max(TEXT_LIMITS.name).optional(),
  folderId: z.string().nullable().optional(),
  emoji: z.string().max(TEXT_LIMITS.emoji).nullable().optional(),
  color: SpaceColorSchema.optional(),
  icon: SpaceIconSchema.nullable().optional(),
  position: z.number().finite().optional(),
});

export const SpaceDetailSchema = SpaceSchema.extend({
  sections: z.array(SpaceSectionSchema),
  progressStages: z.array(SpaceProgressStageSchema),
});

export type Space = z.infer<typeof SpaceSchema>;
export type SpaceDetail = z.infer<typeof SpaceDetailSchema>;
export type ListSpacesQuery = z.infer<typeof ListSpacesQuerySchema>;
export type CreateSpaceBody = z.infer<typeof CreateSpaceBodySchema>;
export type UpdateSpaceBody = z.infer<typeof UpdateSpaceBodySchema>;
