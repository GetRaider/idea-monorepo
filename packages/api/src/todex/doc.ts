import { z } from "zod";

import { TEXT_LIMITS } from "./limits.ts";

import { AcceptanceCriteriaSchema, taskStatusSchema } from "./task.ts";
import { DocType, GoalStatus, TaskPriority } from "./enums.ts";
import { EMPTY_PROSE_DOC, ProseDocSchema } from "./prose.ts";
import { IsoDateTimeSchema } from "./iso.ts";
import { DocDatabasePropertyValuesSchema } from "./doc-database.ts";

const TitleSchema = z.string().trim().min(1).max(TEXT_LIMITS.name);

const GoalStatusSchema = z.enum([
  GoalStatus.TODO,
  GoalStatus.ACTIVE,
  GoalStatus.PAUSED,
  GoalStatus.WONT_DO,
  GoalStatus.DONE,
]);

const GoalPrioritySchema = z.enum([
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
]);

const GoalDeadlineSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const GoalYearSchema = z.number().int().min(2000).max(2100);

const GoalQuarterSchema = z.number().int().min(1).max(4);

export const GOAL_TASK_LIMIT = 100;

const LinkedTaskIdsSchema = z
  .array(z.string().trim().min(1).max(128))
  .max(GOAL_TASK_LIMIT)
  .superRefine((taskIds, context) => {
    const seen = new Set<string>();
    for (const [index, taskId] of taskIds.entries()) {
      if (seen.has(taskId)) {
        context.addIssue({
          code: "custom",
          message: "Duplicate linked task",
          path: [index],
        });
      }
      seen.add(taskId);
    }
  });

export const CommonDocBodySchema = z
  .object({
    content: ProseDocSchema,
  })
  .strict();

export const GoalDocBodySchema = z
  .object({
    why: ProseDocSchema,
    successCriteria: AcceptanceCriteriaSchema,
    preconditions: AcceptanceCriteriaSchema,
    status: GoalStatusSchema,
    priority: GoalPrioritySchema,
    deadline: GoalDeadlineSchema.nullable(),
    /** When the goal is planned for; null keeps it in Backlog. */
    year: GoalYearSchema.nullable(),
    /** Null without a year. */
    quarter: GoalQuarterSchema.nullable(),
  })
  .strict();

export const UpdateCommonDocBodySchema = z
  .object({
    content: ProseDocSchema.optional(),
  })
  .strict();

export const UpdateGoalDocBodySchema = z
  .object({
    why: ProseDocSchema.optional(),
    successCriteria: AcceptanceCriteriaSchema.optional(),
    preconditions: AcceptanceCriteriaSchema.optional(),
    status: GoalStatusSchema.optional(),
    priority: GoalPrioritySchema.optional(),
    deadline: GoalDeadlineSchema.nullable().optional(),
    year: GoalYearSchema.nullable().optional(),
    quarter: GoalQuarterSchema.nullable().optional(),
  })
  .strict();

export const DocResearchSchema = z.object({
  name: z.string().trim().min(1).max(TEXT_LIMITS.name),
  url: z.string().trim().url().max(TEXT_LIMITS.url),
});

const DocSummaryFields = {
  id: z.string(),
  workspaceId: z.string(),
  spaceId: z.string(),
  folderId: z.string().nullable(),
  databaseId: z.string().nullable(),
  properties: DocDatabasePropertyValuesSchema,
  docKey: z.string(),
  title: z.string(),
  research: DocResearchSchema.nullable(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
};

export const DocSummarySchema = z.object({
  ...DocSummaryFields,
  type: z.enum([DocType.COMMON, DocType.GOAL]),
  goalStatus: GoalStatusSchema.nullable(),
  goalPriority: GoalPrioritySchema.nullable(),
  goalDeadline: GoalDeadlineSchema.nullable(),
  goalYear: GoalYearSchema.nullable(),
  goalQuarter: GoalQuarterSchema.nullable(),
  /** Linked tasks of a goal. */
  goalTasks: z
    .object({
      total: z.number().int().nonnegative(),
      done: z.number().int().nonnegative(),
    })
    .nullable(),
  progressPercent: z.number().int().min(0).max(100).nullable(),
  /** True when the doc hosts at least one database. */
  hostsDatabase: z.boolean(),
  /** Tasks that have the doc as a reference or mention it. */
  usedInTasks: z.number().int().nonnegative(),
});

/** A task that uses a doc. */
export const DocTaskSchema = z.object({
  id: z.string(),
  taskKey: z.string(),
  summary: z.string(),
  status: taskStatusSchema,
  spaceId: z.string(),
});

export const CommonDocSchema = z.object({
  ...DocSummaryFields,
  type: z.literal(DocType.COMMON),
  body: CommonDocBodySchema,
});

export const GoalDocSchema = z.object({
  ...DocSummaryFields,
  type: z.literal(DocType.GOAL),
  body: GoalDocBodySchema,
  linkedTaskIds: z.array(z.string()),
});

export const DocSchema = z.discriminatedUnion("type", [
  CommonDocSchema,
  GoalDocSchema,
]);

export const ListDocsQuerySchema = z.object({
  type: z.enum([DocType.COMMON, DocType.GOAL]).optional(),
  spaceId: z.string().min(1).optional(),
  folderId: z.string().min(1).optional(),
  databaseId: z.string().min(1).optional(),
});

export const CreateDocBodySchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal(DocType.COMMON),
      title: TitleSchema,
      /** Omitted: the doc lands in Inbox. */
      spaceId: z.string().min(1).optional(),
      folderId: z.string().min(1).nullable().optional(),
      body: CommonDocBodySchema.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal(DocType.GOAL),
      title: TitleSchema,
      spaceId: z.string().min(1),
      folderId: z.string().min(1).nullable().optional(),
      body: GoalDocBodySchema.optional(),
      linkedTaskIds: LinkedTaskIdsSchema.optional(),
    })
    .strict(),
]);

export const UpdateDocBodySchema = z
  .object({
    title: TitleSchema.optional(),
    spaceId: z.string().min(1).optional(),
    folderId: z.string().min(1).nullable().optional(),
    body: z.unknown().optional(),
    linkedTaskIds: LinkedTaskIdsSchema.optional(),
    properties: DocDatabasePropertyValuesSchema.optional(),
    research: DocResearchSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "No changes",
  });

export function emptyCommonDocBody(): CommonDocBody {
  return { content: EMPTY_PROSE_DOC };
}

export function emptyGoalDocBody(): GoalDocBody {
  return {
    why: EMPTY_PROSE_DOC,
    successCriteria: [],
    preconditions: [],
    status: GoalStatus.TODO,
    priority: TaskPriority.MEDIUM,
    deadline: null,
    year: null,
    quarter: null,
  };
}

/** The year and quarter a due date (YYYY-MM-DD) falls in. */
export function goalPeriodOf(deadline: string): GoalPeriod {
  return {
    year: Number(deadline.slice(0, 4)),
    quarter: Math.ceil(Number(deadline.slice(5, 7)) / 3),
  };
}

/** What `docs.body` holds for a goal: its prose. Its state is stored in columns. */
export const StoredGoalDocBodySchema = GoalDocBodySchema.omit({
  status: true,
  priority: true,
  deadline: true,
  year: true,
  quarter: true,
});

/**
 * Builds the wire body of a goal from the two halves it is stored as: the prose in `docs.body`
 * and the state in the `docs.goal_*` columns.
 */
export function readGoalDocBody(
  value: unknown,
  state: Partial<
    Record<"year" | "quarter", number | null> & {
      status: GoalStatus | null;
      priority: TaskPriority | null;
      deadline: string | null;
    }
  > = {},
): GoalDocBody {
  const record =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const status = GoalStatusSchema.safeParse(state.status);
  const priority = GoalPrioritySchema.safeParse(state.priority);
  const deadline = GoalDeadlineSchema.safeParse(state.deadline);
  const year = GoalYearSchema.safeParse(state.year);
  const quarter = GoalQuarterSchema.safeParse(state.quarter);
  const parsed = GoalDocBodySchema.safeParse({
    why: record.why ?? EMPTY_PROSE_DOC,
    successCriteria: record.successCriteria ?? [],
    preconditions: record.preconditions ?? [],
    status: status.success ? status.data : GoalStatus.TODO,
    priority: priority.success ? priority.data : TaskPriority.MEDIUM,
    deadline: deadline.success ? deadline.data : null,
    year: year.success ? year.data : null,
    quarter: year.success && quarter.success ? quarter.data : null,
  });
  return parsed.success ? parsed.data : emptyGoalDocBody();
}

/** The prose half, for writing `docs.body`. */
export function storedGoalDocBody(body: GoalDocBody): StoredGoalDocBody {
  return {
    why: body.why,
    successCriteria: body.successCriteria,
    preconditions: body.preconditions,
  };
}

export type CommonDocBody = z.infer<typeof CommonDocBodySchema>;
export type GoalDocBody = z.infer<typeof GoalDocBodySchema>;
export type StoredGoalDocBody = z.infer<typeof StoredGoalDocBodySchema>;
export type DocBody = CommonDocBody | GoalDocBody;
export type UpdateCommonDocBody = z.infer<typeof UpdateCommonDocBodySchema>;
export type UpdateGoalDocBody = z.infer<typeof UpdateGoalDocBodySchema>;
export type DocResearch = z.infer<typeof DocResearchSchema>;
export type DocTask = z.infer<typeof DocTaskSchema>;
export type DocSummary = z.infer<typeof DocSummarySchema>;
export type CommonDoc = z.infer<typeof CommonDocSchema>;
export type GoalDoc = z.infer<typeof GoalDocSchema>;
export type Doc = z.infer<typeof DocSchema>;
export type ListDocsQuery = z.infer<typeof ListDocsQuerySchema>;
export type CreateDocBody = z.infer<typeof CreateDocBodySchema>;
export type UpdateDocBody = z.infer<typeof UpdateDocBodySchema>;

export interface GoalPeriod {
  year: number;
  quarter: number;
}

export interface DocPlainText {
  content?: string;
  why?: string;
}
