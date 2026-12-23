CREATE TABLE "goal_activity" (
	"id" text PRIMARY KEY NOT NULL,
	"goal_id" text NOT NULL,
	"kind" text NOT NULL,
	"text" text,
	"from_value" text,
	"to_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goal_activity_text_length" CHECK (length("goal_activity"."text") <= 4000),
	CONSTRAINT "goal_activity_comment_has_text" CHECK (("goal_activity"."kind" = 'comment') = ("goal_activity"."text" is not null))
);
--> statement-breakpoint
ALTER TABLE "goal_activity" ADD CONSTRAINT "goal_activity_goal_id_docs_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."docs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goal_activity_goal_created_idx" ON "goal_activity" USING btree ("goal_id","created_at");