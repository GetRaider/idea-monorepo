ALTER TYPE "public"."goal_status" ADD VALUE 'todo' BEFORE 'active';--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "goal_year" integer;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "goal_quarter" integer;--> statement-breakpoint
UPDATE "docs" SET "goal_year" = extract(year from "goal_deadline"), "goal_quarter" = extract(quarter from "goal_deadline") WHERE "goal_deadline" is not null;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_goal_period_requires_goal" CHECK (("docs"."goal_year" is null AND "docs"."goal_quarter" is null) OR "docs"."type" = 'goal');--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_goal_quarter_requires_year" CHECK ("docs"."goal_quarter" is null OR ("docs"."goal_year" is not null AND "docs"."goal_quarter" between 1 and 4));