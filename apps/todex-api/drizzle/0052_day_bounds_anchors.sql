ALTER TABLE "day_bounds" ADD COLUMN "start_anchor_event_id" text;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD COLUMN "end_anchor_event_id" text;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_start_anchor_event_id_calendar_events_id_fk" FOREIGN KEY ("start_anchor_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "day_bounds" ADD CONSTRAINT "day_bounds_end_anchor_event_id_calendar_events_id_fk" FOREIGN KEY ("end_anchor_event_id") REFERENCES "public"."calendar_events"("id") ON DELETE set null ON UPDATE no action;
