import {
  DEFAULT_SPACE_COLOR,
  DocType,
  GoalStatus,
  type GoalActivity,
  SPACE_COLORS,
  TEXT_LIMITS,
  RelationEntityType,
  RelationKind,
  RelationOrigin,
  type CalendarRsvpStatus,
  type CommonDocBody,
  type StoredGoalDocBody,
  type DocPlainText,
  type DocDatabaseCellValue,
  type DocDatabasePropertyType,
  type DocDatabaseView,
  type CounterRule,
  type CounterSchedule,
  type SpaceColor,
  type ExecutionInterval,
  ALLOCATION_TIERS,
  SPACE_ICONS,
  AUTOSCALE_MODES,
  type SeriesTemplate,
  type ProseDoc,
  type TaskRecurrence,
  DEFAULT_SLEEP_MIN_MINUTES,
  DEFAULT_TIME_FORMAT,
  AGENT_MODES,
  AGENT_TASK_TARGETS,
  COUNTER_SKIP_MODES,
  DEFAULT_USER_PREFERENCES,
  EVENT_AUTOSCALE_MODES,
  IMAGE_DATA_URL_MAX_LENGTH,
  SLEEP_MODES,
  START_PAGES,
  WEEK_STARTS,
  TIME_FORMATS,
  type UserPreferences,
} from "@repo/api/todex";
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";

import { users } from "./auth-schema";

/**
 * Every instant column in this schema is `timestamptz`. Postgres stores it as UTC and
 * node-postgres converts it back with the offset attached, so a row written by the API and a row
 * written by `psql` mean the same moment regardless of the process time zone.
 */
const instant = <Name extends string>(name: Name) =>
  timestamp(name, { withTimezone: true });

/**
 * A Space colour is one of a fixed list. `mappers.ts` used to rewrite an unknown value on read,
 * which hid bad writes; the database rejects them instead.
 */
const colorCheck = (column: AnyPgColumn) =>
  sql`${column} in (${sql.raw(SPACE_COLORS.map((color) => `'${color}'`).join(", "))})`;

/**
 * The twin of a Zod `max()`: the same number, from the same constant, enforced for writes that
 * never pass through the HTTP API. See `TEXT_LIMITS`.
 */
const maxLength = (column: AnyPgColumn, limit: number) =>
  sql`length(${column}) <= ${sql.raw(String(limit))}`;

/** 64 lowercase hex characters, so a hash column cannot hold the text it stands for. */
const sha256Check = (column: AnyPgColumn) => sql`${column} ~ '^[0-9a-f]{64}$'`;

/**
 * Written once, by the database, on insert. Defined as a single shared builder rather than a
 * factory: Drizzle clones it per table, and one inferred type instead of thirty keeps the
 * program's type-instantiation cost down.
 */
const createdAtColumn = instant("created_at").defaultNow().notNull();

/**
 * Maintained by the database on insert and by Drizzle on every `update()`, so a service that
 * forgets to set it cannot leave a stale value behind.
 */
const updatedAtColumn = instant("updated_at")
  .defaultNow()
  .$onUpdate(() => new Date())
  .notNull();

export const taskStatusEnum = pgEnum("task_status", [
  "todo",
  "in_progress",
  "done",
  "cancelled",
]);

export const taskPriorityEnum = pgEnum("task_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const docTypeEnum = pgEnum("doc_type", [DocType.COMMON, DocType.GOAL]);

export const goalStatusEnum = pgEnum("goal_status", [
  GoalStatus.TODO,
  GoalStatus.ACTIVE,
  GoalStatus.PAUSED,
  GoalStatus.WONT_DO,
  GoalStatus.DONE,
]);

export const relationEntityTypeEnum = pgEnum("relation_entity_type", [
  RelationEntityType.TASK,
  RelationEntityType.DOC,
  RelationEntityType.EPIC,
  RelationEntityType.EVENT,
  RelationEntityType.SPACE,
  RelationEntityType.DOC_FOLDER,
]);

export const relationKindEnum = pgEnum("relation_kind", [
  RelationKind.REFERENCES,
  RelationKind.RELATED_TO,
  RelationKind.DEPENDS_ON,
]);

export const relationOriginEnum = pgEnum("relation_origin", [
  RelationOrigin.MENTION,
  RelationOrigin.EXPLICIT,
]);

export const workspaceMemberRoleEnum = pgEnum("workspace_member_role", [
  "owner",
  "member",
]);

export const taskComplexityEnum = pgEnum("task_complexity", [
  "low",
  "medium",
  "high",
]);

export const lifecycleActionEnum = pgEnum("task_lifecycle_action", [
  "done",
  "cancelled",
  "delete",
]);

export const seriesExceptionKindEnum = pgEnum("series_exception_kind", [
  "skipped",
  "deleted",
]);

export const spaceIconEnum = pgEnum("space_icon", SPACE_ICONS);

export const allocationTierEnum = pgEnum("allocation_tier", ALLOCATION_TIERS);

export const workspaces = pgTable(
  "workspaces",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    logo: text("logo"),
    goalYears: integer("goal_years").array().notNull().default([]),
    hiddenTemplates: text("hidden_templates").array().notNull().default([]),
    docSeq: integer("doc_seq").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    check("workspaces_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check(
      "workspaces_logo_length",
      maxLength(table.logo, IMAGE_DATA_URL_MAX_LENGTH),
    ),
  ],
);

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: workspaceMemberRoleEnum("role").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("workspace_members_user_id_unique").on(table.userId),
    uniqueIndex("workspace_members_workspace_user_unique").on(
      table.workspaceId,
      table.userId,
    ),
  ],
);

export const sleepModeEnum = pgEnum("sleep_mode", SLEEP_MODES);

export const userPreferences = pgTable("user_preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  calendarEnabled: boolean("calendar_enabled").notNull().default(true),
  countersEnabled: boolean("counters_enabled").notNull().default(true),
  aiEnabled: boolean("ai_enabled").notNull().default(false),
  sleepMode: sleepModeEnum("sleep_mode").notNull().default("derived"),
  sleepMinMinutes: integer("sleep_min_minutes")
    .notNull()
    .default(DEFAULT_SLEEP_MIN_MINUTES),
  /**
   * IANA zone name. The only place the user's own zone is stored: the API needs it to name a
   * local day and to label a record with a local time, and Counters and Calendar events keep
   * their own zone only because a single Counter or event may live in another one.
   */
  timeZone: text("time_zone").notNull().default("UTC"),
  timeFormat: text("time_format", { enum: TIME_FORMATS })
    .notNull()
    .default(DEFAULT_TIME_FORMAT),
  weekStart: text("week_start", { enum: WEEK_STARTS })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.weekStart),
  startPage: text("start_page", { enum: START_PAGES })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.startPage),
  notifyBlockStart: boolean("notify_block_start")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.notifyBlockStart),
  notifyCounters: boolean("notify_counters")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.notifyCounters),
  showBusy: boolean("show_busy")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.showBusy),
  eventMinutes: integer("event_minutes")
    .$type<UserPreferences["eventMinutes"]>()
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.eventMinutes),
  eventAutoscale: text("event_autoscale", { enum: EVENT_AUTOSCALE_MODES })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.eventAutoscale),
  countersOnOverview: boolean("counters_on_overview")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.countersOnOverview),
  counterSkip: text("counter_skip", { enum: COUNTER_SKIP_MODES })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.counterSkip),
  agentMode: text("agent_mode", { enum: AGENT_MODES })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.agentMode),
  agentAsksFirst: boolean("agent_asks_first")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.agentAsksFirst),
  agentWebSearch: boolean("agent_web_search")
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.agentWebSearch),
  agentTaskTarget: text("agent_task_target", { enum: AGENT_TASK_TARGETS })
    .notNull()
    .default(DEFAULT_USER_PREFERENCES.agentTaskTarget),
});

export const spaceFolders = pgTable(
  "space_folders",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    emoji: text("emoji"),
    position: doublePrecision("position").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("space_folders_workspace_id_idx").on(table.workspaceId),
    check("space_folders_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check(
      "space_folders_emoji_length",
      maxLength(table.emoji, TEXT_LIMITS.emoji),
    ),
  ],
);

export const spaces = pgTable(
  "spaces",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceFolderId: text("space_folder_id").references(() => spaceFolders.id, {
      onDelete: "set null",
    }),
    isInbox: boolean("is_inbox").notNull().default(false),
    name: text("name").notNull(),
    emoji: text("emoji"),
    color: text("color")
      .$type<SpaceColor>()
      .notNull()
      .default(DEFAULT_SPACE_COLOR),
    icon: spaceIconEnum("icon"),
    position: doublePrecision("position").notNull().default(0),
    /** Stable key prefix from the board name, assigned when the board is created. */
    taskKeyPrefix: text("task_key_prefix"),
    taskSeq: integer("task_seq").notNull().default(0),
    /** Calendar autoscale priority; null = no tier (cut as P3). */
    allocationTier: allocationTierEnum("allocation_tier"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("spaces_workspace_folder_idx").on(
      table.workspaceId,
      table.spaceFolderId,
    ),
    uniqueIndex("spaces_workspace_inbox_unique")
      .on(table.workspaceId)
      .where(sql`${table.isInbox} = true`),
    uniqueIndex("spaces_workspace_task_key_prefix_unique")
      .on(table.workspaceId, table.taskKeyPrefix)
      .where(sql`${table.taskKeyPrefix} is not null`),
    check("spaces_color_known", colorCheck(table.color)),
    check(
      "spaces_task_key_prefix_length",
      sql`${table.taskKeyPrefix} is null OR length(${table.taskKeyPrefix}) <= 16`,
    ),
    check("spaces_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check("spaces_emoji_length", maxLength(table.emoji, TEXT_LIMITS.emoji)),
  ],
);

/** Planned minutes per Space per weekday, with the floor and cap autoscale may scale it to. */
export const timeAllocations = pgTable(
  "time_allocations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    /** 0 = Sunday … 6 = Saturday. */
    weekday: smallint("weekday").notNull(),
    minutes: integer("minutes").notNull(),
    minMinutes: integer("min_minutes").notNull(),
    maxMinutes: integer("max_minutes").notNull(),
  },
  (table) => [
    uniqueIndex("time_allocations_space_weekday_unique").on(
      table.spaceId,
      table.weekday,
    ),
    index("time_allocations_workspace_id_idx").on(table.workspaceId),
    check(
      "time_allocations_weekday_range",
      sql`${table.weekday} between 0 and 6`,
    ),
    check(
      "time_allocations_floor_cap",
      sql`0 <= ${table.minMinutes} and ${table.minMinutes} <= ${table.minutes} and ${table.minutes} <= ${table.maxMinutes} and ${table.maxMinutes} <= 1440`,
    ),
  ],
);

/** Default day start and end per weekday, in minutes from local midnight. */
export const dayBounds = pgTable(
  "day_bounds",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    weekday: smallint("weekday").notNull(),
    defaultStartMinute: integer("default_start_minute").notNull(),
    /** May pass 1440 when the day ends after midnight. */
    defaultEndMinute: integer("default_end_minute").notNull(),
    /** Repeating events whose occurrence that day sets the start / end instead. */
    startAnchorEventId: text("start_anchor_event_id").references(
      () => calendarEvents.id,
      { onDelete: "set null" },
    ),
    endAnchorEventId: text("end_anchor_event_id").references(
      () => calendarEvents.id,
      { onDelete: "set null" },
    ),
    /** How much of the day goes to tasks; null = no limit of its own. */
    executionMinutes: integer("execution_minutes"),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.weekday] }),
    check(
      "day_bounds_execution_range",
      sql`${table.executionMinutes} between 1 and 1440`,
    ),
    check("day_bounds_weekday_range", sql`${table.weekday} between 0 and 6`),
    check(
      "day_bounds_order",
      sql`0 <= ${table.defaultStartMinute} and ${table.defaultStartMinute} < ${table.defaultEndMinute} and ${table.defaultEndMinute} <= 1800`,
    ),
  ],
);

/** Today's start and end when they differ from the weekday default; also holds the last apply. */
export const dayOverrides = pgTable(
  "day_overrides",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /** Local `YYYY-MM-DD`. */
    date: date("date", { mode: "string" }).notNull(),
    startMinute: integer("start_minute").notNull(),
    /** May pass 1440 when the day ends after midnight. */
    endMinute: integer("end_minute").notNull(),
    /**
     * Undo payload for the last apply on this date (Slice 6): the event rows as they were, and
     * the ids the apply created. Untyped on purpose — the shape is the row type of
     * `calendar_events`, which would make this column's type circular.
     */
    appliedDiff: jsonb("applied_diff"),
    appliedAt: instant("applied_at"),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.date] }),
    check(
      "day_overrides_applied_pair",
      sql`(${table.appliedDiff} is null) = (${table.appliedAt} is null)`,
    ),
    check(
      "day_overrides_order",
      sql`0 <= ${table.startMinute} and ${table.startMinute} < ${table.endMinute} and ${table.endMinute} <= 1800`,
    ),
  ],
);

export const docFolders = pgTable(
  "doc_folders",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): AnyPgColumn => docFolders.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    /** Drag order inside the space, like `space_folders.position`. */
    position: doublePrecision("position").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("doc_folders_space_id_idx").on(table.spaceId),
    index("doc_folders_parent_id_idx").on(table.parentId),
    check("doc_folders_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check(
      "doc_folders_parent_not_self",
      sql`${table.parentId} is null OR ${table.parentId} <> ${table.id}`,
    ),
  ],
);

export const spaceSections = pgTable(
  "space_sections",
  {
    id: text("id").primaryKey(),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("space_sections_space_position_unique").on(
      table.spaceId,
      table.position,
    ),
    uniqueIndex("space_sections_space_name_unique").on(
      table.spaceId,
      sql`lower(${table.name})`,
    ),
    uniqueIndex("space_sections_default_unique")
      .on(table.spaceId)
      .where(sql`${table.isDefault} = true`),
    check(
      "space_sections_name_length",
      maxLength(table.name, TEXT_LIMITS.shortName),
    ),
  ],
);

export const spaceProgressStages = pgTable(
  "space_progress_stages",
  {
    id: text("id").primaryKey(),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("space_progress_stages_space_position_unique").on(
      table.spaceId,
      table.position,
    ),
    uniqueIndex("space_progress_stages_space_name_unique").on(
      table.spaceId,
      sql`lower(${table.name})`,
    ),
  ],
);

export const epics = pgTable(
  "epics",
  {
    id: text("id").primaryKey(),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    sectionId: text("section_id")
      .notNull()
      .references(() => spaceSections.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    status: taskStatusEnum("status").notNull().default("todo"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("epics_space_name_unique").on(
      table.spaceId,
      sql`lower(${table.name})`,
    ),
    index("epics_space_id_idx").on(table.spaceId),
    index("epics_section_id_idx").on(table.sectionId),
    check("epics_name_length", maxLength(table.name, TEXT_LIMITS.shortName)),
    check(
      "epics_description_length",
      maxLength(table.description, TEXT_LIMITS.longText),
    ),
  ],
);

export const recurringSeries = pgTable(
  "recurring_series",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    anchor: instant("anchor").notNull(),
    rule: jsonb("rule").$type<TaskRecurrence>().notNull(),
    ruleVersion: integer("rule_version").notNull(),
    stoppedAt: instant("stopped_at"),
    ruleEffectiveAt: instant("rule_effective_at").notNull(),
    cursorRuleVersion: integer("cursor_rule_version").notNull(),
    generatedThroughKey: text("generated_through_key"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("recurring_series_workspace_stopped_idx").on(
      table.workspaceId,
      table.stoppedAt,
    ),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    taskKey: text("task_key").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull().default(""),
    outcome: text("outcome").notNull().default(""),
    status: taskStatusEnum("status").notNull().default("todo"),
    /** Set when `status` becomes `done`, cleared when the Task is reopened. */
    completedAt: instant("completed_at"),
    /** Set when `status` becomes `cancelled`, cleared when the Task is reopened. */
    cancelledAt: instant("cancelled_at"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    complexity: taskComplexityEnum("complexity"),
    dueDate: instant("due_date"),
    estimationMinutes: integer("estimation_minutes").notNull(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    seriesId: text("series_id").references(() => recurringSeries.id, {
      onDelete: "restrict",
    }),
    occurrenceKey: text("occurrence_key"),
    occurrenceAnchor: instant("occurrence_anchor"),
    /**
     * The series this Task came from, kept with no foreign key on purpose: an occurrence outlives
     * the series it was generated from, so deleting the series must not delete its history.
     * `counter_links.series_id` is the same choice, made explicit there.
     */
    originSeriesId: text("origin_series_id"),
    overriddenFields: jsonb("overridden_fields")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    version: integer("version").notNull().default(1),
    acceptanceCriteria: jsonb("acceptance_criteria")
      .$type<TaskAcceptanceCriterion[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    /**
     * The rule as the client sent it, and the seed used when a series is started from this Task
     * (`recurrence.service.ts`). It is not read for scheduling: once a series exists,
     * `recurring_series.rule` with its `rule_version` is the only rule the materializer reads.
     */
    recurrence: jsonb("recurrence").$type<TaskRecurrence | null>(),
    sectionId: text("section_id")
      .notNull()
      .references(() => spaceSections.id, { onDelete: "restrict" }),
    progressStageId: text("progress_stage_id").references(
      () => spaceProgressStages.id,
      { onDelete: "set null" },
    ),
    epicId: text("epic_id").references(() => epics.id, {
      onDelete: "set null",
    }),
    parentTaskId: text("parent_task_id"),
    position: integer("position").notNull().default(0),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("tasks_workspace_task_key_unique").on(
      table.workspaceId,
      table.taskKey,
    ),
    index("tasks_section_id_idx").on(table.sectionId),
    index("tasks_epic_id_idx").on(table.epicId),
    index("tasks_progress_stage_id_idx").on(table.progressStageId),
    foreignKey({
      columns: [table.parentTaskId],
      foreignColumns: [table.id],
    }).onDelete("cascade"),
    check(
      "tasks_summary_length",
      maxLength(table.summary, TEXT_LIMITS.taskSummary),
    ),
    check(
      "tasks_outcome_length",
      maxLength(table.outcome, TEXT_LIMITS.shortText),
    ),
    check(
      "tasks_description_length",
      maxLength(table.description, TEXT_LIMITS.richText),
    ),
    check(
      "tasks_estimation_minutes_positive",
      sql`${table.estimationMinutes} > 0`,
    ),
    check(
      "tasks_completed_at_matches_status",
      sql`(${table.status} = 'done') = (${table.completedAt} is not null)`,
    ),
    check(
      "tasks_cancelled_at_matches_status",
      sql`(${table.status} = 'cancelled') = (${table.cancelledAt} is not null)`,
    ),
    index("tasks_workspace_space_status_idx").on(
      table.workspaceId,
      table.spaceId,
      table.status,
    ),
    index("tasks_workspace_due_date_idx").on(table.workspaceId, table.dueDate),
    index("tasks_parent_task_id_idx").on(table.parentTaskId),
    index("tasks_owner_id_idx").on(table.ownerId),
    index("tasks_workspace_completed_at_idx").on(
      table.workspaceId,
      table.completedAt,
    ),
    uniqueIndex("tasks_series_occurrence_key_unique")
      .on(table.seriesId, table.occurrenceKey)
      .where(sql`${table.seriesId} is not null`),
    uniqueIndex("tasks_series_occurrence_anchor_unique")
      .on(table.seriesId, table.occurrenceAnchor)
      .where(sql`${table.seriesId} is not null`),
  ],
);

export const taskScheduleSlots = pgTable(
  "task_schedule_slots",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    startAt: instant("start_at").notNull(),
    endAt: instant("end_at").notNull(),
    retiredAt: instant("retired_at"),
  },
  (table) => [
    index("task_schedule_slots_task_id_idx").on(table.taskId),
    index("task_schedule_slots_range_idx").on(
      table.workspaceId,
      table.startAt,
      table.endAt,
    ),
    check(
      "task_schedule_slots_end_after_start",
      sql`${table.endAt} > ${table.startAt}`,
    ),
  ],
);

export const taskLifecycleLocks = pgTable("task_lifecycle_locks", {
  taskId: text("task_id")
    .primaryKey()
    .references(() => tasks.id, { onDelete: "cascade" }),
  transitionId: text("transition_id").notNull(),
  action: lifecycleActionEnum("action").notNull(),
  expiresAt: instant("expires_at").notNull(),
});

export const seriesTemplateVersions = pgTable(
  "series_template_versions",
  {
    id: text("id").primaryKey(),
    seriesId: text("series_id")
      .notNull()
      .references(() => recurringSeries.id, { onDelete: "cascade" }),
    effectiveAt: instant("effective_at").notNull(),
    template: jsonb("template").$type<SeriesTemplate>().notNull(),
  },
  (table) => [
    uniqueIndex("series_template_versions_effective_unique").on(
      table.seriesId,
      table.effectiveAt,
    ),
  ],
);

export const seriesExceptions = pgTable(
  "series_exceptions",
  {
    id: text("id").primaryKey(),
    seriesId: text("series_id")
      .notNull()
      .references(() => recurringSeries.id, { onDelete: "cascade" }),
    occurrenceKey: text("occurrence_key").notNull(),
    kind: seriesExceptionKindEnum("kind").notNull(),
  },
  (table) => [
    uniqueIndex("series_exceptions_key_unique").on(
      table.seriesId,
      table.occurrenceKey,
    ),
  ],
);

export const docs = pgTable(
  "docs",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    folderId: text("folder_id").references(() => docFolders.id, {
      onDelete: "set null",
    }),
    /** Set for a database doc: it lives only inside that database, never in a folder. */
    databaseId: text("database_id").references(
      (): AnyPgColumn => docDatabases.id,
      { onDelete: "cascade" },
    ),
    properties: jsonb("properties")
      .$type<Record<string, DocDatabaseCellValue>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    position: integer("position").notNull().default(0),
    type: docTypeEnum("type").notNull(),
    docKey: text("doc_key").notNull(),
    title: text("title").notNull(),
    /**
     * The doc's prose. A goal's state is in the `goal_*` columns, not in here: the
     * Planning page filters and sorts on them.
     */
    body: jsonb("body").$type<CommonDocBody | StoredGoalDocBody>().notNull(),
    /** Goals only. */
    goalStatus: goalStatusEnum("goal_status"),
    /** Goals only. */
    goalPriority: taskPriorityEnum("goal_priority"),
    /** Goals only, and a day rather than an instant. */
    goalDeadline: date("goal_deadline", { mode: "string" }),
    /** Goals only: when it is planned for. No year means Backlog. */
    goalYear: integer("goal_year"),
    goalQuarter: integer("goal_quarter"),
    plainText: jsonb("plain_text").$type<DocPlainText>().notNull(),
    researchName: text("research_name"),
    researchUrl: text("research_url"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("docs_workspace_doc_key_unique").on(
      table.workspaceId,
      table.docKey,
    ),
    index("docs_workspace_id_idx").on(table.workspaceId),
    index("docs_space_id_idx").on(table.spaceId),
    index("docs_folder_id_idx").on(table.folderId),
    index("docs_database_id_idx").on(table.databaseId),
    check("docs_title_length", maxLength(table.title, TEXT_LIMITS.name)),
    check(
      "docs_goal_status_matches_type",
      sql`(${table.type} = 'goal') = (${table.goalStatus} is not null)`,
    ),
    check(
      "docs_goal_priority_matches_type",
      sql`(${table.type} = 'goal') = (${table.goalPriority} is not null)`,
    ),
    check(
      "docs_goal_deadline_requires_goal",
      sql`${table.goalDeadline} is null OR ${table.type} = 'goal'`,
    ),
    check(
      "docs_goal_period_requires_goal",
      sql`(${table.goalYear} is null AND ${table.goalQuarter} is null) OR ${table.type} = 'goal'`,
    ),
    check(
      "docs_goal_quarter_requires_year",
      sql`${table.goalQuarter} is null OR (${table.goalYear} is not null AND ${table.goalQuarter} between 1 and 4)`,
    ),
    check(
      "docs_database_doc_has_no_folder",
      sql`${table.databaseId} is null OR ${table.folderId} is null`,
    ),
    check(
      "docs_research_pair",
      sql`(${table.researchName} is null) = (${table.researchUrl} is null)`,
    ),
    check(
      "docs_research_name_length",
      maxLength(table.researchName, TEXT_LIMITS.name),
    ),
    check(
      "docs_research_url_length",
      maxLength(table.researchUrl, TEXT_LIMITS.url),
    ),
    index("docs_workspace_goal_status_idx").on(
      table.workspaceId,
      table.goalStatus,
    ),
  ],
);

export const docDatabases = pgTable(
  "doc_databases",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    hostDocId: text("host_doc_id")
      .notNull()
      .references((): AnyPgColumn => docs.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("doc_databases_workspace_idx").on(table.workspaceId),
    index("doc_databases_host_doc_idx").on(table.hostDocId),
    check("doc_databases_name_length", maxLength(table.name, TEXT_LIMITS.name)),
  ],
);

export const docDatabaseProperties = pgTable(
  "doc_database_properties",
  {
    id: text("id").primaryKey(),
    databaseId: text("database_id")
      .notNull()
      .references(() => docDatabases.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").$type<DocDatabasePropertyType>().notNull(),
    options: jsonb("options")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    position: integer("position").notNull(),
  },
  (table) => [
    index("doc_database_properties_database_idx").on(table.databaseId),
    uniqueIndex("doc_database_properties_position_unique").on(
      table.databaseId,
      table.position,
    ),
    check(
      "doc_database_properties_name_length",
      maxLength(table.name, TEXT_LIMITS.name),
    ),
    check(
      "doc_database_properties_type_check",
      sql`${table.type} IN ('title', 'text', 'number', 'select', 'multi_select', 'date', 'checkbox')`,
    ),
  ],
);

export const docDatabaseViews = pgTable(
  "doc_database_views",
  {
    id: text("id").primaryKey(),
    databaseId: text("database_id")
      .notNull()
      .references(() => docDatabases.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind")
      .$type<DocDatabaseView["kind"]>()
      .notNull()
      .default("table"),
    sorts: jsonb("sorts")
      .$type<DocDatabaseView["sorts"]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    filters: jsonb("filters")
      .$type<DocDatabaseView["filters"]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
  },
  (table) => [
    index("doc_database_views_database_idx").on(table.databaseId),
    check("doc_database_views_kind_check", sql`${table.kind} = 'table'`),
  ],
);

/**
 * Goal ↔ Task. One of the three link mechanisms, and the narrowest: this one, and only this one,
 * carries a Task's goal (`TasksService.writeTaskGoal` replaces every row for the Task).
 * `task_references` carries a Task's typed references to a doc, a conversation or a url;
 * `entity_relations` carries the generic graph. Nothing else belongs in here.
 */
export const docTasks = pgTable(
  "doc_tasks",
  {
    docId: text("doc_id")
      .notNull()
      .references(() => docs.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.docId, table.taskId] }),
    index("doc_tasks_task_id_idx").on(table.taskId),
  ],
);

/** A workspace's own doc templates; the built-in ones are code. */
export const docTemplates = pgTable(
  "doc_templates",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id").references(() => spaces.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    content: jsonb("content").$type<ProseDoc>().notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("doc_templates_workspace_idx").on(table.workspaceId),
    check("doc_templates_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check(
      "doc_templates_description_length",
      maxLength(table.description, TEXT_LIMITS.shortText),
    ),
  ],
);

/** Comments on a goal, and what changed in its status, deadline and period. */
export const goalActivity = pgTable(
  "goal_activity",
  {
    id: text("id").primaryKey(),
    goalId: text("goal_id")
      .notNull()
      .references(() => docs.id, { onDelete: "cascade" }),
    kind: text("kind")
      .$type<Exclude<GoalActivity["kind"], "created">>()
      .notNull(),
    text: text("text"),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    createdAt: createdAtColumn,
  },
  (table) => [
    index("goal_activity_goal_created_idx").on(table.goalId, table.createdAt),
    check(
      "goal_activity_text_length",
      maxLength(table.text, TEXT_LIMITS.longText),
    ),
    check(
      "goal_activity_comment_has_text",
      sql`(${table.kind} = 'comment') = (${table.text} is not null)`,
    ),
  ],
);

/**
 * The generic graph: mentions (`origin = 'mention'`) and explicit `related_to` / `depends_on`.
 *
 * It is polymorphic, so it can carry no foreign keys, and the invariant is upheld in code
 * instead: every delete path for an entity type in `relation_entity_type` calls
 * `RelationsService.deleteTouching` in the same transaction as the delete —
 * `tasks.service.ts`, `docs.service.ts`, `epics.service.ts`, `calendar-events.service.ts`,
 * `spaces.service.ts` and `doc-folders.service.ts`. A new entity type in the enum needs one too,
 * or its edges outlive it.
 */
export const entityRelations = pgTable(
  "entity_relations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    sourceType: relationEntityTypeEnum("source_type").notNull(),
    sourceId: text("source_id").notNull(),
    targetType: relationEntityTypeEnum("target_type").notNull(),
    targetId: text("target_id").notNull(),
    kind: relationKindEnum("kind").notNull(),
    origin: relationOriginEnum("origin").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("entity_relations_edge_unique").on(
      table.workspaceId,
      table.sourceType,
      table.sourceId,
      table.targetType,
      table.targetId,
      table.kind,
    ),
    index("entity_relations_target_idx").on(
      table.workspaceId,
      table.targetType,
      table.targetId,
    ),
    index("entity_relations_source_idx").on(
      table.workspaceId,
      table.sourceType,
      table.sourceId,
    ),
    check(
      "entity_relations_references_origin",
      sql`(${table.kind} = 'references') = (${table.origin} = 'mention')`,
    ),
    check(
      "entity_relations_explicit_origin",
      sql`(${table.kind} in ('related_to', 'depends_on')) = (${table.origin} = 'explicit')`,
    ),
    check(
      "entity_relations_related_order",
      sql`${table.kind} <> 'related_to' OR (${table.sourceType}, ${table.sourceId}) < (${table.targetType}, ${table.targetId})`,
    ),
  ],
);

export type WorkspaceRow = typeof workspaces.$inferSelect;
export type WorkspaceMemberRow = typeof workspaceMembers.$inferSelect;
export type SpaceFolderRow = typeof spaceFolders.$inferSelect;
export type DocFolderRow = typeof docFolders.$inferSelect;
export type SpaceRow = typeof spaces.$inferSelect;
export type EntityRelationRow = typeof entityRelations.$inferSelect;
export type SpaceSectionRow = typeof spaceSections.$inferSelect;
export type SpaceProgressStageRow = typeof spaceProgressStages.$inferSelect;
export type EpicRow = typeof epics.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export const autoscaleModeEnum = pgEnum("autoscale_mode", AUTOSCALE_MODES);

export const calendarRsvpStatusEnum = pgEnum("calendar_rsvp_status", [
  "yes",
  "no",
  "maybe",
]);

export const calendarEvents = pgTable(
  "calendar_events",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id").references(() => spaces.id, {
      onDelete: "set null",
    }),
    seriesEventId: text("series_event_id"),
    title: text("title").notNull(),
    startAt: instant("start_at").notNull(),
    endAt: instant("end_at").notNull(),
    allDay: boolean("all_day").notNull().default(false),
    timeZone: text("time_zone").notNull(),
    recurrence: jsonb("recurrence").$type<TaskRecurrence | null>(),
    rawRrule: text("raw_rrule"),
    description: text("description").notNull().default(""),

    participants: jsonb("participants")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    rsvpStatus: calendarRsvpStatusEnum("rsvp_status"),
    googleEventId: text("google_event_id"),
    googleEtag: text("google_etag"),
    googleUpdatedAt: instant("google_updated_at"),
    organizerSelf: boolean("organizer_self").notNull().default(true),
    originalStartAt: instant("original_start_at"),
    cancelled: boolean("cancelled").notNull().default(false),
    /** null = inherit: the series mode for an exception, Flexible otherwise. */
    autoscaleMode: autoscaleModeEnum("autoscale_mode"),
    /** Travel minutes around the event; they move with it and count toward no Space. */
    bufferBeforeMinutes: integer("buffer_before_minutes").notNull().default(0),
    bufferAfterMinutes: integer("buffer_after_minutes").notNull().default(0),
    /** The conference link, read from Google; Todex does not create one. */
    meetingUrl: text("meeting_url"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("calendar_events_workspace_space_start_at_idx").on(
      table.workspaceId,
      table.spaceId,
      table.startAt,
    ),
    index("calendar_events_workspace_start_at_idx").on(
      table.workspaceId,
      table.startAt,
    ),
    index("calendar_events_series_event_id_idx").on(table.seriesEventId),
    uniqueIndex("calendar_events_workspace_google_event_unique")
      .on(table.workspaceId, table.googleEventId)
      .where(sql`${table.googleEventId} is not null`),
    foreignKey({
      columns: [table.seriesEventId],
      foreignColumns: [table.id],
    }).onDelete("cascade"),
  ],
);

/** A one-off event a rescale split off another block; undo and repeat rescales find it here. */
export const autoscalePieces = pgTable(
  "autoscale_pieces",
  {
    eventId: text("event_id")
      .primaryKey()
      .references(() => calendarEvents.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    /**
     * The row the piece was cut from (series master or one-off). The foreign key drops this
     * bookkeeping row, not the piece itself, when the source goes away.
     */
    sourceEventId: text("source_event_id")
      .notNull()
      .references(() => calendarEvents.id, { onDelete: "cascade" }),
    /** Local `YYYY-MM-DD` of the rescaled day. */
    date: date("date", { mode: "string" }).notNull(),
  },
  (table) => [
    index("autoscale_pieces_workspace_date_idx").on(
      table.workspaceId,
      table.date,
    ),
    index("autoscale_pieces_source_event_id_idx").on(table.sourceEventId),
  ],
);

/** Locks a series' occurrences on a range of local dates (one date = one occurrence). */
export const autoscaleLocks = pgTable(
  "autoscale_locks",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    eventId: text("event_id")
      .notNull()
      .references(() => calendarEvents.id, { onDelete: "cascade" }),
    fromDate: date("from_date", { mode: "string" }).notNull(),
    /** null = open-ended. */
    untilDate: date("until_date", { mode: "string" }),
    createdAt: createdAtColumn,
  },
  (table) => [
    index("autoscale_locks_workspace_id_idx").on(table.workspaceId),
    index("autoscale_locks_event_id_idx").on(table.eventId),
    check(
      "autoscale_locks_range",
      sql`${table.untilDate} is null or ${table.untilDate} >= ${table.fromDate}`,
    ),
  ],
);
/**
 * Which Tasks an event is about. A join table rather than a jsonb array of ids, so a deleted Task
 * leaves no id behind and the detach-on-delete pass in `tasks.service.ts` is unnecessary.
 */
export const calendarEventTasks = pgTable(
  "calendar_event_tasks",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => calendarEvents.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.taskId] }),
    index("calendar_event_tasks_task_id_idx").on(table.taskId),
  ],
);

export const calendarEventTemplates = pgTable("calendar_event_templates", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  spaceId: text("space_id").references(() => spaces.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  description: text("description").notNull().default(""),
  /** Order in the template picker. */
  position: doublePrecision("position").notNull().default(0),
  createdAt: createdAtColumn,
  updatedAt: updatedAtColumn,
});

/** The same join, for a template's Task scope. */
export const calendarEventTemplateTasks = pgTable(
  "calendar_event_template_tasks",
  {
    templateId: text("template_id")
      .notNull()
      .references(() => calendarEventTemplates.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.templateId, table.taskId] }),
    index("calendar_event_template_tasks_task_id_idx").on(table.taskId),
  ],
);

export const googleCalendarIntegrations = pgTable(
  "google_calendar_integrations",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    calendarId: text("calendar_id").notNull().default("primary"),
    syncToken: text("sync_token"),
    lastSyncAt: instant("last_sync_at"),
    lastError: text("last_error"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
);

export const executionExecutorTypeEnum = pgEnum("execution_executor_type", [
  "human",
  "ai",
]);

export const agentReportStatusEnum = pgEnum("agent_report_status", [
  "implemented",
  "blocked",
  "partial",
]);

export const executionSessions = pgTable(
  "execution_sessions",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "restrict" }),
    /** Always set: the API derives one from the space and the local start time. */
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    startedAt: instant("started_at").notNull(),
    endedAt: instant("ended_at"),
    durationSeconds: integer("duration_seconds"),
    executorType: executionExecutorTypeEnum("executor_type")
      .notNull()
      .default("human"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("execution_sessions_open_workspace_unique")
      .on(table.workspaceId)
      .where(sql`${table.endedAt} is null`),
    index("execution_sessions_workspace_started_idx").on(
      table.workspaceId,
      table.startedAt,
    ),
    index("execution_sessions_workspace_space_started_idx").on(
      table.workspaceId,
      table.spaceId,
      table.startedAt,
    ),
    check(
      "execution_sessions_title_length",
      maxLength(table.title, TEXT_LIMITS.name),
    ),
  ],
);

export const executionSessionTasks = pgTable(
  "execution_session_tasks",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => executionSessions.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    active: boolean("active").notNull().default(true),
    intervals: jsonb("intervals")
      .$type<ExecutionInterval[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
  },
  (table) => [
    uniqueIndex("execution_session_tasks_session_task_unique").on(
      table.sessionId,
      table.taskId,
    ),
    index("execution_session_tasks_task_id_idx").on(table.taskId),
  ],
);

export const taskAgentReports = pgTable(
  "task_agent_reports",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    summary: text("summary").notNull(),
    status: agentReportStatusEnum("status").notNull(),
    artifactUrls: jsonb("artifact_urls")
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    decisions: text("decisions").notNull().default(""),
    createdAt: createdAtColumn,
  },
  (table) => [
    index("task_agent_reports_workspace_task_created_idx").on(
      table.workspaceId,
      table.taskId,
      table.createdAt,
    ),
  ],
);

export const executionCurrent = pgTable("execution_current", {
  workspaceId: text("workspace_id")
    .primaryKey()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  updatedAt: updatedAtColumn,
});

export const executionQueue = pgTable(
  "execution_queue",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("execution_queue_workspace_task_unique").on(
      table.workspaceId,
      table.taskId,
    ),
    index("execution_queue_workspace_position_idx").on(
      table.workspaceId,
      table.position,
    ),
  ],
);

export const agentSourceTypeEnum = pgEnum("agent_source_type", ["doc", "task"]);

export const agentJobStatusEnum = pgEnum("agent_job_status", [
  "pending",
  "running",
  "awaiting_confirmation",
  "completed",
  "failed",
]);

export const agentRunStatusEnum = pgEnum("agent_run_status", [
  "running",
  "completed",
  "failed",
]);

export const conversations = pgTable("conversations", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  title: text("title"),
  createdAt: createdAtColumn,
  updatedAt: updatedAtColumn,
});

export const taskReferences = pgTable(
  "task_references",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    docId: text("doc_id").references(() => docs.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id").references(() => conversations.id, {
      onDelete: "cascade",
    }),
    url: text("url"),
    title: text("title").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    index("task_references_task_id_idx").on(table.taskId),
    index("task_references_workspace_id_idx").on(table.workspaceId),
    check("task_references_url_length", maxLength(table.url, TEXT_LIMITS.url)),
    check(
      "task_references_title_length",
      maxLength(table.title, TEXT_LIMITS.name),
    ),
    check(
      "task_references_kind",
      sql`${table.kind} in ('doc', 'conversation', 'url')`,
    ),
    check(
      "task_references_target",
      sql`(
        (${table.kind} = 'doc' and ${table.docId} is not null and ${table.conversationId} is null and ${table.url} is null)
        or (${table.kind} = 'conversation' and ${table.conversationId} is not null and ${table.docId} is null and ${table.url} is null)
        or (${table.kind} = 'url' and ${table.url} is not null and ${table.docId} is null and ${table.conversationId} is null)
      )`,
    ),
  ],
);

export const agentModeEnum = pgEnum("agent_mode", ["execute", "ask"]);

export const webSearchCapabilityEnum = pgEnum("web_search_capability", [
  "native",
  "tool",
  "none",
]);

export const confirmationDecisionEnum = pgEnum("confirmation_decision", [
  "approved",
  "rejected",
]);

export const aiProviderEnum = pgEnum("ai_provider", ["ollama", "openai"]);

export const messageRoleEnum = pgEnum("message_role", [
  "user",
  "assistant",
  "tool",
]);

/** `reserved` and `rejected` are the web-search attempt states; the rest are outcomes. */
export const agentToolExecutionStatusEnum = pgEnum(
  "agent_tool_execution_status",
  ["reserved", "rejected", "completed", "failed"],
);

export const jobs = pgTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    userMessageId: text("user_message_id").notNull(),
    status: agentJobStatusEnum("status").notNull(),
    mode: agentModeEnum("mode").notNull().default("execute"),
    /**
     * What the message is about, so the agent has a subject. At most one is set; both null is a
     * general chat. Typed columns rather than a `focal_type` + `focal_id` pair, so a deleted
     * Task or doc cannot leave the job pointing at nothing.
     */
    focalTaskId: text("focal_task_id").references(() => tasks.id, {
      onDelete: "set null",
    }),
    focalDocId: text("focal_doc_id").references(() => docs.id, {
      onDelete: "set null",
    }),
    webResearch: boolean("web_research").notNull().default(false),
    webSearchCapability: webSearchCapabilityEnum("web_search_capability")
      .notNull()
      .default("none"),
    idempotencyKey: text("idempotency_key").notNull(),
    pendingToolCalls: jsonb("pending_tool_calls").$type<
      PendingToolCall[] | null
    >(),
    confirmationDecision: confirmationDecisionEnum("confirmation_decision"),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    startedAt: instant("started_at"),
    finishedAt: instant("finished_at"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    uniqueIndex("jobs_conversation_idempotency_unique").on(
      table.conversationId,
      table.idempotencyKey,
    ),
    check(
      "jobs_focal_one_target",
      sql`num_nonnulls(${table.focalTaskId}, ${table.focalDocId}) <= 1`,
    ),
    index("jobs_focal_task_id_idx").on(table.focalTaskId),
    index("jobs_focal_doc_id_idx").on(table.focalDocId),
  ],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    attempt: integer("attempt").notNull(),
    status: agentRunStatusEnum("status").notNull(),
    model: text("model").notNull(),
    provider: aiProviderEnum("provider").notNull().default("ollama"),
    webSearchCalls: integer("web_search_calls"),
    estimatedCostMicroUsd: integer("estimated_cost_micro_usd"),
    outcomeText: text("outcome_text"),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    iterationCount: integer("iteration_count").notNull().default(0),
    maxIterations: integer("max_iterations").notNull(),
    maxDurationMs: integer("max_duration_ms").notNull(),
    maxTokens: integer("max_tokens").notNull(),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    startedAt: instant("started_at")
      .$defaultFn(() => new Date())
      .notNull(),
    finishedAt: instant("finished_at"),
  },
  (table) => [
    uniqueIndex("agent_runs_job_attempt_unique").on(table.jobId, table.attempt),
  ],
);

export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    jobId: text("job_id").references(() => jobs.id, { onDelete: "set null" }),
    agentRunId: text("agent_run_id").references(() => agentRuns.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull(),
    role: messageRoleEnum("role").notNull(),
    content: text("content").notNull().default(""),
    toolCalls: jsonb("tool_calls"),
    toolCallId: text("tool_call_id"),
    citations: jsonb("citations").$type<MessageCitation[] | null>(),
    providerItems: jsonb("provider_items"),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("conversation_messages_position_unique").on(
      table.conversationId,
      table.position,
    ),
  ],
);

export const agentToolExecutions = pgTable(
  "agent_tool_executions",
  {
    id: text("id").primaryKey(),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    agentRunId: text("agent_run_id")
      .notNull()
      .references(() => agentRuns.id, { onDelete: "cascade" }),
    toolCallId: text("tool_call_id").notNull(),
    toolName: text("tool_name").notNull(),
    arguments: jsonb("arguments").notNull(),
    status: agentToolExecutionStatusEnum("status").notNull(),
    result: jsonb("result").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("agent_tool_executions_job_tool_call_unique").on(
      table.jobId,
      table.toolCallId,
    ),
  ],
);

export const agentDocuments = pgTable(
  "agent_documents",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    sourceType: agentSourceTypeEnum("source_type").notNull(),
    /**
     * The indexed source, as a typed pair rather than a polymorphic id: deleting the doc or Task
     * takes its chunks and embeddings with it instead of leaving them behind.
     */
    docId: text("doc_id").references(() => docs.id, { onDelete: "cascade" }),
    taskId: text("task_id").references(() => tasks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
  },
  (table) => [
    uniqueIndex("agent_documents_doc_unique")
      .on(table.workspaceId, table.docId)
      .where(sql`${table.docId} is not null`),
    uniqueIndex("agent_documents_task_unique")
      .on(table.workspaceId, table.taskId)
      .where(sql`${table.taskId} is not null`),
    check(
      "agent_documents_source_pair",
      sql`(${table.sourceType} = 'doc') = (${table.docId} is not null)
        and (${table.sourceType} = 'task') = (${table.taskId} is not null)`,
    ),
  ],
);

export const AGENT_CHUNK_EMBEDDING_DIMENSIONS = 768;

export const agentChunks = pgTable(
  "agent_chunks",
  {
    id: text("id").primaryKey(),
    documentId: text("document_id")
      .notNull()
      .references(() => agentDocuments.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", {
      dimensions: AGENT_CHUNK_EMBEDDING_DIMENSIONS,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("agent_chunks_document_position_unique").on(
      table.documentId,
      table.position,
    ),
    // Semantic retrieval is a cosine search; without this every query is a sequential scan.
    index("agent_chunks_embedding_hnsw_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops"),
    ),
  ],
);

export const agentToolAllows = pgTable(
  "agent_tool_allows",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    toolName: text("tool_name").notNull(),
    argumentsJson: text("arguments_json").notNull(),
    /** sha256 of `arguments_json`; tool arguments are unbounded, a btree entry is not. */
    argumentsHash: text("arguments_hash").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("agent_tool_allows_request_unique").on(
      table.workspaceId,
      table.userId,
      table.toolName,
      table.argumentsHash,
    ),
    check(
      "agent_tool_allows_arguments_hash_sha256",
      sha256Check(table.argumentsHash),
    ),
  ],
);

export const agentMemories = pgTable(
  "agent_memories",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    conversationId: text("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
    }),
    content: text("content").notNull(),
    /**
     * sha256 of `content`, written by the repository. A btree entry is capped at about 2704
     * bytes, so the uniqueness of a memory is enforced on the digest, not on the text.
     */
    contentHash: text("content_hash").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("agent_memories_workspace_content_hash_unique").on(
      table.workspaceId,
      table.contentHash,
    ),
    check("agent_memories_content_hash_sha256", sha256Check(table.contentHash)),
    check(
      "agent_memories_content_length",
      maxLength(table.content, TEXT_LIMITS.memory),
    ),
    index("agent_memories_workspace_created_idx").on(
      table.workspaceId,
      table.createdAt,
    ),
  ],
);

export const counterStatusEnum = pgEnum("counter_status", [
  "active",
  "archived",
]);

export const counterOccurrenceStatusEnum = pgEnum("counter_occurrence_status", [
  "completed",
  "skipped",
  "failed",
]);

export const counterOccurrenceSourceEnum = pgEnum("counter_occurrence_source", [
  "manual",
  "task",
  "system",
]);

export const counterDayOutcomeEnum = pgEnum("counter_day_outcome", [
  "met",
  "excused",
  "failed",
]);

export const counterSections = pgTable(
  "counter_sections",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    position: doublePrecision("position").notNull(),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("counter_sections_workspace_id_idx").on(table.workspaceId),
    check(
      "counter_sections_name_length",
      maxLength(table.name, TEXT_LIMITS.sectionName),
    ),
  ],
);

export const counters = pgTable(
  "counters",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    sectionId: text("section_id").references(() => counterSections.id, {
      onDelete: "set null",
    }),
    /** Every Task completed in a linked space counts, not only picked ones. */
    countsAnyTask: boolean("counts_any_task").notNull().default(false),
    color: text("color")
      .$type<SpaceColor>()
      .notNull()
      .default(DEFAULT_SPACE_COLOR),
    name: text("name").notNull(),
    schedule: jsonb("schedule").$type<CounterSchedule>().notNull(),
    target: integer("target").notNull(),
    timeZone: text("time_zone").notNull(),
    anchorDate: date("anchor_date", { mode: "string" }).notNull(),
    showInToday: boolean("show_in_today").notNull().default(true),
    /** Order within the workspace; a space section shows its own in this order. */
    position: doublePrecision("position").notNull().default(0),
    status: counterStatusEnum("status").notNull().default("active"),
    closedThrough: date("closed_through", { mode: "string" }).notNull(),
    pendingChange: jsonb("pending_change").$type<CounterRule | null>(),
    /** The local date the pending change starts on; read instead of assuming "tomorrow". */
    pendingChangeEffectiveDate: date("pending_change_effective_date", {
      mode: "string",
    }),
    /** When `status` became `archived`, so history can say for how long. */
    archivedAt: instant("archived_at"),
    createdAt: createdAtColumn,
    updatedAt: updatedAtColumn,
  },
  (table) => [
    index("counters_workspace_status_idx").on(table.workspaceId, table.status),
    index("counters_section_id_idx").on(table.sectionId),
    check("counters_target_positive", sql`${table.target} > 0`),
    check("counters_color_known", colorCheck(table.color)),
    check("counters_name_length", maxLength(table.name, TEXT_LIMITS.name)),
    check(
      "counters_time_zone_length",
      maxLength(table.timeZone, TEXT_LIMITS.timeZone),
    ),
    check(
      "counters_pending_change_pair",
      sql`(${table.pendingChange} is null) = (${table.pendingChangeEffectiveDate} is null)`,
    ),
    check(
      "counters_archived_at_matches_status",
      sql`(${table.status} = 'archived') = (${table.archivedAt} is not null)`,
    ),
  ],
);

export const counterSpaces = pgTable(
  "counter_spaces",
  {
    counterId: text("counter_id")
      .notNull()
      .references(() => counters.id, { onDelete: "cascade" }),
    spaceId: text("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    createdAt: createdAtColumn,
  },
  (table) => [
    primaryKey({
      name: "counter_spaces_pk",
      columns: [table.counterId, table.spaceId],
    }),
    index("counter_spaces_space_id_idx").on(table.spaceId),
  ],
);

export const counterLinks = pgTable(
  "counter_links",
  {
    id: text("id").primaryKey(),
    counterId: text("counter_id")
      .notNull()
      .references(() => counters.id, { onDelete: "cascade" }),
    taskId: text("task_id").references(() => tasks.id, { onDelete: "cascade" }),
    // No foreign key: the link must keep working after the series is deleted.
    seriesId: text("series_id"),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("counter_links_counter_task_unique").on(
      table.counterId,
      table.taskId,
    ),
    uniqueIndex("counter_links_counter_series_unique").on(
      table.counterId,
      table.seriesId,
    ),
    index("counter_links_task_id_idx").on(table.taskId),
    index("counter_links_series_id_idx").on(table.seriesId),
    check(
      "counter_links_one_target",
      sql`num_nonnulls(${table.taskId}, ${table.seriesId}) = 1`,
    ),
  ],
);

export const counterOccurrences = pgTable(
  "counter_occurrences",
  {
    id: text("id").primaryKey(),
    counterId: text("counter_id")
      .notNull()
      .references(() => counters.id, { onDelete: "cascade" }),
    localDate: date("local_date", { mode: "string" }).notNull(),
    status: counterOccurrenceStatusEnum("status").notNull(),
    skipReason: text("skip_reason"),
    source: counterOccurrenceSourceEnum("source").notNull(),
    taskId: text("task_id").references(() => tasks.id, {
      onDelete: "set null",
    }),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("counter_occurrences_counter_task_unique")
      .on(table.counterId, table.taskId)
      .where(sql`${table.taskId} is not null`),
    index("counter_occurrences_counter_date_idx").on(
      table.counterId,
      table.localDate,
    ),
    index("counter_occurrences_task_id_idx").on(table.taskId),
    check(
      "counter_occurrences_skip_reason",
      sql`(${table.status} = 'skipped') = (${table.skipReason} is not null)`,
    ),
    check(
      "counter_occurrences_skip_reason_length",
      maxLength(table.skipReason, TEXT_LIMITS.shortText),
    ),
  ],
);

export const counterDays = pgTable(
  "counter_days",
  {
    id: text("id").primaryKey(),
    counterId: text("counter_id")
      .notNull()
      .references(() => counters.id, { onDelete: "cascade" }),
    localDate: date("local_date", { mode: "string" }).notNull(),
    /** False for days marked by choice, which never get a default fail. */
    required: boolean("required").notNull().default(true),
    target: integer("target").notNull(),
    completed: integer("completed").notNull(),
    skipped: integer("skipped").notNull(),
    failed: integer("failed").notNull(),
    outcome: counterDayOutcomeEnum("outcome").notNull(),
    createdAt: createdAtColumn,
  },
  (table) => [
    uniqueIndex("counter_days_counter_date_unique").on(
      table.counterId,
      table.localDate,
    ),
  ],
);

export type ConversationRow = typeof conversations.$inferSelect;
export type ConversationMessageRow = typeof conversationMessages.$inferSelect;
export type JobRow = typeof jobs.$inferSelect;
export type ConfirmationDecision =
  (typeof confirmationDecisionEnum.enumValues)[number];
export type AgentMode = (typeof agentModeEnum.enumValues)[number];

export interface PendingToolCall {
  id: string;
  name: string;
  arguments: unknown;
  sources?: MessageCitation[];
}

export type AiProvider = (typeof aiProviderEnum.enumValues)[number];
export type WebSearchCapability =
  (typeof webSearchCapabilityEnum.enumValues)[number];
export type MessageRole = (typeof messageRoleEnum.enumValues)[number];
export type AgentToolExecutionStatus =
  (typeof agentToolExecutionStatusEnum.enumValues)[number];

export interface MessageCitation {
  url: string;
  title: string;
  snippet?: string;
  publishedAt?: string;
  startIndex?: number;
  endIndex?: number;
}
export type AgentRunRow = typeof agentRuns.$inferSelect;
export type AgentToolExecutionRow = typeof agentToolExecutions.$inferSelect;
export type AgentMemoryRow = typeof agentMemories.$inferSelect;
export type AgentToolAllowRow = typeof agentToolAllows.$inferSelect;
export type AgentDocumentRow = typeof agentDocuments.$inferSelect;
export type AgentChunkRow = typeof agentChunks.$inferSelect;

export type CounterRow = typeof counters.$inferSelect;
export type CounterLinkRow = typeof counterLinks.$inferSelect;
export type CounterSectionRow = typeof counterSections.$inferSelect;
export type CounterOccurrenceRow = typeof counterOccurrences.$inferSelect;
export type CounterDayRow = typeof counterDays.$inferSelect;
export type DocRow = typeof docs.$inferSelect;
export type GoalActivityRow = typeof goalActivity.$inferSelect;
export type CalendarEventRow = typeof calendarEvents.$inferSelect;
export type CalendarEventTemplateRow =
  typeof calendarEventTemplates.$inferSelect;
export type GoogleCalendarIntegrationRow =
  typeof googleCalendarIntegrations.$inferSelect;
export type ExecutionSessionRow = typeof executionSessions.$inferSelect;
export type ExecutionSessionTaskRow = typeof executionSessionTasks.$inferSelect;
export type ExecutionQueueRow = typeof executionQueue.$inferSelect;
export type ExecutionCurrentRow = typeof executionCurrent.$inferSelect;

export type StoredCalendarRsvp = CalendarRsvpStatus;

interface TaskAcceptanceCriterion {
  id: string;
  text: string;
  done: boolean;
}
