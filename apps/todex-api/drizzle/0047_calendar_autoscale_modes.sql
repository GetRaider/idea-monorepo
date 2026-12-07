CREATE TYPE "public"."autoscale_mode" AS ENUM('locked', 'fixed_length', 'flexible');--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN "autoscale_mode" "autoscale_mode";--> statement-breakpoint
CREATE TABLE "autoscale_locks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"event_id" text NOT NULL,
	"from_date" date NOT NULL,
	"until_date" date,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "autoscale_locks_range" CHECK ("autoscale_locks"."until_date" is null or "autoscale_locks"."until_date" >= "autoscale_locks"."from_date")
);
--> statement-breakpoint
ALTER TABLE "autoscale_locks" ADD CONSTRAINT "autoscale_locks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "autoscale_locks" ADD CONSTRAINT "autoscale_locks_event_id_calendar_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."calendar_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "autoscale_locks_workspace_id_idx" ON "autoscale_locks" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "autoscale_locks_event_id_idx" ON "autoscale_locks" USING btree ("event_id");
