-- Knowledge v2: doc folders nest. Existing folders stay roots.
ALTER TABLE "doc_folders"
  ADD COLUMN "parent_id" text REFERENCES "doc_folders"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX "doc_folders_parent_id_idx" ON "doc_folders" ("parent_id");
