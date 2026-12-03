CREATE TYPE "public"."sleep_mode" AS ENUM('derived', 'blocks');--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "sleep_mode" "sleep_mode" DEFAULT 'derived' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "sleep_min_minutes" integer DEFAULT 480 NOT NULL;
