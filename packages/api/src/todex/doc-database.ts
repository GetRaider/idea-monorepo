import { z } from "zod";

export const DocDatabasePropertyTypeSchema = z.enum([
  "title",
  "text",
  "number",
  "select",
  "multi_select",
  "date",
  "checkbox",
]);

export const DocDatabaseCellValueSchema = z.union([
  z.string().max(10000),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(200)).max(100),
  z.null(),
]);

export const DocDatabasePropertySchema = z.object({
  id: z.string(),
  databaseId: z.string(),
  name: z.string(),
  type: DocDatabasePropertyTypeSchema,
  options: z.array(z.string()),
  position: z.number().int(),
});

// A database row is a doc. cells holds its property values plus its title under the title property id.
export const DocDatabaseDocSchema = z.object({
  id: z.string(),
  databaseId: z.string(),
  title: z.string(),
  cells: z.record(z.string(), DocDatabaseCellValueSchema),
  position: z.number().int(),
  updatedAt: z.string(),
});

export const DocDatabaseSortSchema = z.object({
  propertyId: z.string(),
  direction: z.enum(["asc", "desc"]),
});

export const DocDatabaseFilterSchema = z.object({
  propertyId: z.string(),
  operator: z.enum([
    "contains", "equals", "not_equals", "is_empty", "not_empty",
    "greater_than", "less_than",
  ]),
  value: DocDatabaseCellValueSchema.optional(),
});

export const DocDatabaseViewSchema = z.object({
  id: z.string(),
  databaseId: z.string(),
  name: z.string(),
  kind: z.literal("table"),
  sorts: z.array(DocDatabaseSortSchema),
  filters: z.array(DocDatabaseFilterSchema),
});

export const DocDatabaseSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  spaceId: z.string(),
  hostDocId: z.string(),
  name: z.string(),
  properties: z.array(DocDatabasePropertySchema),
  docs: z.array(DocDatabaseDocSchema),
  view: DocDatabaseViewSchema,
});

export const CreateDocDatabaseSchema = z.object({
  hostDocId: z.string().min(1),
  name: z.string().trim().min(1).max(200).default("Untitled database"),
}).strict();

export const RenameDocDatabaseSchema = z.object({
  name: z.string().trim().min(1).max(200),
}).strict();

export const CreateDocDatabasePropertySchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: DocDatabasePropertyTypeSchema.exclude(["title"]),
  options: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
}).strict();

export const UpdateDocDatabasePropertySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  type: DocDatabasePropertyTypeSchema.exclude(["title"]).optional(),
  options: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export const DocDatabasePropertyValuesSchema = z.record(
  z.string().min(1),
  DocDatabaseCellValueSchema,
);

export const UpdateDocDatabaseViewSchema = z.object({
  sorts: z.array(DocDatabaseSortSchema).max(8).optional(),
  filters: z.array(DocDatabaseFilterSchema).max(20).optional(),
}).strict();

export type DocDatabasePropertyType = z.infer<typeof DocDatabasePropertyTypeSchema>;
export type DocDatabaseCellValue = z.infer<typeof DocDatabaseCellValueSchema>;
export type DocDatabaseProperty = z.infer<typeof DocDatabasePropertySchema>;
export type DocDatabaseDoc = z.infer<typeof DocDatabaseDocSchema>;
export type DocDatabaseView = z.infer<typeof DocDatabaseViewSchema>;
export type DocDatabase = z.infer<typeof DocDatabaseSchema>;
export type CreateDocDatabase = z.infer<typeof CreateDocDatabaseSchema>;
export type RenameDocDatabase = z.infer<typeof RenameDocDatabaseSchema>;
export type CreateDocDatabaseProperty = z.infer<typeof CreateDocDatabasePropertySchema>;
export type UpdateDocDatabaseProperty = z.infer<typeof UpdateDocDatabasePropertySchema>;
export type DocDatabasePropertyValues = z.infer<typeof DocDatabasePropertyValuesSchema>;
export type UpdateDocDatabaseView = z.infer<typeof UpdateDocDatabaseViewSchema>;

