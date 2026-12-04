CREATE TABLE "day_overrides" (
	"workspace_id" text NOT NULL,
	"date" date NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"applied_diff" jsonb,
	"applied_at" timestamp,
	CONSTRAINT "day_overrides_workspace_id_date_pk" PRIMARY KEY("workspace_id","date"),
	CONSTRAINT "day_overrides_order" CHECK (0 <= "day_overrides"."start_minute" and "day_overrides"."start_minute" < "day_overrides"."end_minute" and "day_overrides"."end_minute" <= 1800)
);
--> statement-breakpoint
ALTER TABLE "day_overrides" ADD CONSTRAINT "day_overrides_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;
