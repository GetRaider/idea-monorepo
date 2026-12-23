import { z } from "zod";

import { BUILT_IN_TEMPLATES } from "./doc-template.ts";
import { WorkspaceMemberRole } from "./enums.ts";
import { ImageDataUrlSchema } from "./images.ts";
import { IsoDateTimeSchema } from "./iso.ts";
import { TEXT_LIMITS } from "./limits.ts";

const BuiltInTemplateIdSchema = z
  .string()
  .refine((id) => BUILT_IN_TEMPLATES.some((template) => template.id === id), {
    message: "Unknown built-in template",
  });
const GoalYearSchema = z.number().int().min(2000).max(2100);

export const WorkspaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  logo: z.string().nullable(),
  /** Years shown on Goals even without a goal. */
  goalYears: z.array(GoalYearSchema),
  /** Built-in document templates the workspace edited or deleted. */
  hiddenTemplates: z.array(z.string()),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const WorkspaceMemberProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  image: z.string().nullable(),
});

export const WorkspaceMemberSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  userId: z.string(),
  role: z.enum([WorkspaceMemberRole.OWNER, WorkspaceMemberRole.MEMBER]),
  createdAt: IsoDateTimeSchema,
});

export const UpdateWorkspaceBodySchema = z
  .object({
    name: z.string().trim().min(1).max(TEXT_LIMITS.name),
    logo: ImageDataUrlSchema.nullable(),
    goalYears: z.array(GoalYearSchema).max(20),
    hiddenTemplates: z.array(BuiltInTemplateIdSchema).max(50),
  })
  .partial()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Send at least one field",
  });

export type UpdateWorkspaceBody = z.infer<typeof UpdateWorkspaceBodySchema>;
export type Workspace = z.infer<typeof WorkspaceSchema>;
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;
export type WorkspaceMemberProfile = z.infer<
  typeof WorkspaceMemberProfileSchema
>;
