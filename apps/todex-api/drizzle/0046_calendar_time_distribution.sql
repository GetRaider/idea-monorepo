CREATE TYPE "public"."allocation_tier" AS ENUM('foundation', 'p1', 'p2', 'p3');--> statement-breakpoint
ALTER TABLE "spaces" ADD COLUMN "allocation_tier" "allocation_tier";--> statement-breakpoint
CREATE TABLE "time_allocations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"space_id" text NOT NULL,
	"weekday" smallint NOT NULL,
	"minutes" integer NOT NULL,
	"min_minutes" integer NOT NULL,
	"max_minutes" integer NOT NULL,
	CONSTRAINT "time_allocations_weekday_range" CHECK ("time_allocations"."weekday" between 0 and 6),
	CONSTRAINT "time_allocations_floor_cap" CHECK (0 <= "time_allocations"."min_minutes" and "time_allocations"."min_minutes" <= "time_allocations"."minutes" and "time_allocations"."minutes" <= "time_allocations"."max_minutes" and "time_allocations"."max_minutes" <= 1440)
);
--> statement-breakpoint
CREATE TABLE "day_bounds" (
	"workspace_id" text NOT NULL,
	"weekday" smallint NOT NULL,
	"default_start_minute" integer NOT NULL,
	"default_end_minute" integer NOT NULL,
	CONSTRAINT "day_bounds_workspace_id_weekday_pk" PRIMARY KEY("workspace_id","weekday"),
	CONSTRAINT "day_bounds_weekday_range" CHECK ("day_bounds"."weekday" between 0 and 6),
	CONSTRAINT "day_bounds_order" CHECK (0 <= "day_bounds"."default_start_minute" and "day_bounds"."default_start_minute" < "day_bounds"."default_end_minute" and "day_bounds"."default_end_minute" <= 1800)
);
--> statement-breakpoint
ALTER TABLE "time_allocations" ADD CONSTRAINT "time_allocations_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_allocations" ADD CONSTRAINT "time_allocations_space_id_spaces_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."spaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "time_allocations_space_weekday_unique" ON "time_allocations" USING btree ("space_id","weekday");--> statement-breakpoint
CREATE INDEX "time_allocations_workspace_id_idx" ON "time_allocations" USING btree ("workspace_id");
