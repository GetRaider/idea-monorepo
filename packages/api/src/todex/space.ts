import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

import { SpaceSectionSchema } from "./section.ts";
import { IsoDateTimeSchema } from "./iso.ts";
import { SpaceProgressStageSchema } from "./progress-stage.ts";
import { SpaceColorSchema } from "./space-colors.ts";

export const SpaceSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  folderId: z.string().nullable(),
  isInbox: z.boolean(),
  name: z.string(),
  emoji: z.string().nullable(),
  color: SpaceColorSchema,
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
});

export const UpdateSpaceBodySchema = z.object({
  name: z.string().min(1).max(TEXT_LIMITS.name).optional(),
  folderId: z.string().nullable().optional(),
  emoji: z.string().max(TEXT_LIMITS.emoji).nullable().optional(),
  color: SpaceColorSchema.optional(),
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
