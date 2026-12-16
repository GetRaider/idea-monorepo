CREATE TYPE "public"."habit_visibility" AS ENUM('private', 'public');--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "definition_visibility" "habit_visibility" DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "progress_visibility" "habit_visibility" DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "habits" ADD COLUMN "source_habit_id" text;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_source_habit_id_habits_id_fk" FOREIGN KEY ("source_habit_id") REFERENCES "public"."habits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_progress_visibility_check" CHECK ("habits"."definition_visibility" = 'public' or "habits"."progress_visibility" = 'private');