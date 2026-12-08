-- Knowledge v2: database rows become docs. Existing databases are dropped (PRD decision 8).
DROP TABLE "knowledge_database_rows";
--> statement-breakpoint
DELETE FROM "knowledge_databases";
--> statement-breakpoint
ALTER TABLE "knowledge_databases"
  ADD COLUMN "host_doc_id" text NOT NULL REFERENCES "docs"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX "knowledge_databases_host_doc_idx" ON "knowledge_databases" ("host_doc_id");
--> statement-breakpoint
ALTER TABLE "docs"
  ADD COLUMN "database_id" text REFERENCES "knowledge_databases"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "properties" jsonb NOT NULL DEFAULT '{}'::jsonb;
--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "position" integer NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX "docs_database_id_idx" ON "docs" ("database_id");
