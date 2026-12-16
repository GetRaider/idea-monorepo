import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import {
  CHECK_IN_STATUSES,
  DEFAULT_SLOT_LIMIT,
  HABIT_STATUSES,
  HABIT_VISIBILITIES,
  SKIP_REASONS,
  type SharedHabitDefinition,
} from "@repo/evolin-shared";

export const habitStatusEnum = pgEnum("habit_status", HABIT_STATUSES);
export const habitVisibilityEnum = pgEnum(
  "habit_visibility",
  HABIT_VISIBILITIES,
);
export const checkInStatusEnum = pgEnum("check_in_status", CHECK_IN_STATUSES);
export const skipReasonEnum = pgEnum("skip_reason", SKIP_REASONS);

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("users_email_key").on(table.email),
    check(
      "users_display_name_length_check",
      sql`char_length(${table.displayName}) between 1 and 80`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("sessions_token_hash_key").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
  ],
);

export const lifeAreas = pgTable("life_areas", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slotLimit: smallint("slot_limit").notNull().default(DEFAULT_SLOT_LIMIT),
});

export const challenges = pgTable("challenges", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id),
  definition: jsonb("definition").$type<SharedHabitDefinition>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const habits = pgTable(
  "habits",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    lifeAreaId: text("life_area_id")
      .notNull()
      .references(() => lifeAreas.id),
    name: text("name").notNull(),
    why: text("why").notNull(),
    trigger: text("trigger").notNull(),
    triggerTime: text("trigger_time"),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    checkpointsPerDay: smallint("checkpoints_per_day").notNull(),
    checkpointLabels: text("checkpoint_labels").array(),
    weekdays: smallint("weekdays").array().notNull(),
    status: habitStatusEnum("status").notNull().default("backlog"),
    definitionVisibility: habitVisibilityEnum("definition_visibility")
      .notNull()
      .default("private"),
    progressVisibility: habitVisibilityEnum("progress_visibility")
      .notNull()
      .default("private"),
    sourceHabitId: text("source_habit_id").references(
      (): AnyPgColumn => habits.id,
      { onDelete: "set null" },
    ),
    challengeId: text("challenge_id").references(() => challenges.id),
    establishingStartedAt: timestamp("establishing_started_at", {
      withTimezone: true,
      mode: "date",
    }),
    establishedAt: timestamp("established_at", {
      withTimezone: true,
      mode: "date",
    }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "habits_progress_visibility_check",
      sql`${table.definitionVisibility} = 'public' or ${table.progressVisibility} = 'private'`,
    ),
    check(
      "habits_name_length_check",
      sql`char_length(${table.name}) between 1 and 80`,
    ),
    check(
      "habits_why_length_check",
      sql`char_length(${table.why}) between 1 and 500`,
    ),
    check(
      "habits_trigger_length_check",
      sql`char_length(${table.trigger}) between 1 and 200`,
    ),
    check(
      "habits_trigger_time_check",
      sql`${table.triggerTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check(
      "habits_acceptance_criteria_length_check",
      sql`char_length(${table.acceptanceCriteria}) between 1 and 500`,
    ),
    check(
      "habits_checkpoints_per_day_check",
      sql`${table.checkpointsPerDay} between 1 and 12`,
    ),
    check(
      "habits_weekdays_check",
      sql`cardinality(${table.weekdays}) between 1 and 7 and ${table.weekdays} <@ array[1,2,3,4,5,6,7]::smallint[]`,
    ),
    check(
      "habits_checkpoint_labels_check",
      sql`${table.checkpointLabels} is null or cardinality(${table.checkpointLabels}) = ${table.checkpointsPerDay}`,
    ),
    index("habits_user_id_idx").on(table.userId),
    unique("habits_challenge_user_key").on(table.challengeId, table.userId),
    index("habits_status_life_area_idx").on(table.status, table.lifeAreaId),
  ],
);

export const checkIns = pgTable(
  "check_ins",
  {
    id: text("id").primaryKey(),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    checkInDate: date("check_in_date", { mode: "string" }).notNull(),
    checkpointIndex: smallint("checkpoint_index").notNull(),
    status: checkInStatusEnum("status").notNull(),
    skipReason: skipReasonEnum("skip_reason"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("check_ins_habit_date_index_key").on(
      table.habitId,
      table.checkInDate,
      table.checkpointIndex,
    ),
    check(
      "check_ins_index_check",
      sql`${table.checkpointIndex} between 0 and 11`,
    ),
    check(
      "check_ins_skip_reason_check",
      sql`(${table.status} = 'skipped' and ${table.skipReason} is not null) or (${table.status} <> 'skipped' and ${table.skipReason} is null)`,
    ),
    check(
      "check_ins_note_length_check",
      sql`${table.note} is null or char_length(${table.note}) between 1 and 500`,
    ),
    index("check_ins_habit_date_idx").on(table.habitId, table.checkInDate),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type LifeAreaRow = typeof lifeAreas.$inferSelect;
export type HabitRow = typeof habits.$inferSelect;
export type CheckInRow = typeof checkIns.$inferSelect;
