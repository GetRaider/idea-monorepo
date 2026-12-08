import { z } from "zod";

import { IsoDateTimeSchema } from "./iso.ts";

export const DocFolderSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  spaceId: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const ListDocFoldersQuerySchema = z.object({
  spaceId: z.string().min(1).optional(),
});

export const CreateDocFolderBodySchema = z
  .object({
    name: z.string().min(1),
    spaceId: z.string().min(1),
    parentId: z.string().min(1).nullable().optional(),
  })
  .strict();

/** Move = parentId and/or spaceId. Moving to another Space without a parent lands at its root. */
export const UpdateDocFolderBodySchema = z
  .object({
    name: z.string().min(1).optional(),
    parentId: z.string().min(1).nullable().optional(),
    spaceId: z.string().min(1).optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "No changes",
  });

/** What deleting a folder takes with it: its subfolders and every doc inside the subtree. */
export const DeleteDocFolderPreviewSchema = z.object({
  folders: z.number().int().nonnegative(),
  docs: z.number().int().nonnegative(),
});

export type DocFolder = z.infer<typeof DocFolderSchema>;
export type ListDocFoldersQuery = z.infer<typeof ListDocFoldersQuerySchema>;
export type CreateDocFolderBody = z.infer<typeof CreateDocFolderBodySchema>;
export type UpdateDocFolderBody = z.infer<typeof UpdateDocFolderBodySchema>;
export type DeleteDocFolderPreview = z.infer<
  typeof DeleteDocFolderPreviewSchema
>;
