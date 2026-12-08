# Todex Knowledge v2: Tech Spec

PRD: [Todex Knowledge v2 — PRD](https://claude.ai/artifact/ESYuewxenR37FsZMe2g4g1) | UX Design: [Todex Knowledge redesign](https://claude.ai/artifact/EDeR6nqzFkRzEw458sHmRu) (boards: Knowledge home, Doc with a database, A database doc opened, Database controls) | System Design: none
Status: approved

## Approach

- **Folders become a tree.** `doc_folders.parentId` (self FK, `ON DELETE CASCADE`). Deleting a folder deletes its subtree and docs in one transaction, cleaning `entity_relations` for every deleted doc. Moving a folder to another Space rewrites `spaceId` on the whole subtree, its docs and their database docs.
- **Database rows are docs.** `docs.databaseId` (nullable FK, cascade) and `docs.properties` (jsonb `Record<propertyId, KnowledgeCellValue>`). A database doc has `folderId = null` and `databaseId` set. `knowledge_database_rows` is dropped. The Name column is `docs.title`, not a stored cell, so title and Name cannot drift.
- **A database belongs to its host doc.** `knowledge_databases.hostDocId` (FK to `docs`, cascade). Host doc delete → databases → their docs. Removing the `databaseView` node from the body does not delete the database.
- **One filter/sort implementation.** The current client-only logic (`apps/todex-web/src/app/knowledge/knowledge-database-view.ts`) moves to `@repo/api/todex` as a pure function used by the table and by `query_database`.
- **One Knowledge tool set.** A shared tool definition registered by both the agent tool registry and the MCP server, under the PRD names.

Rejected: keeping `knowledge_database_rows` synced to a doc per row (two sources of truth, the problem the PRD removes); storing database docs in a hidden folder (would leak into folder logic, tree counts and moves).

## Changes by area

- **DB / migration** (`apps/todex-api/src/db/schema.ts`, `drizzle/0055_knowledge_v2.sql`): `doc_folders.parent_id`; `docs.database_id`, `docs.properties`, `docs.position` (row order in a database); `knowledge_databases.host_doc_id` (`space_id` stays and mirrors the host doc's Space); drop `knowledge_database_rows`; delete all rows of `knowledge_databases` (cascades properties and views). Migrations here are hand-written SQL plus a `_journal.json` entry. `docs.folder_id` keeps working for existing docs; all existing folders become roots (`parent_id = null`).
- **Shared contracts** (`packages/api/src/todex/`): `doc-folder.ts` (`parentId`, move body), `doc.ts` (`databaseId`, `properties`, `path`), `knowledge-database.ts` (drop `KnowledgeRow`, page schemas; add row-doc and query schemas), new `knowledge-query.ts` (filter/sort function).
- **API** (`apps/todex-api/src/modules/`): `folders/doc-folders.*` (tree, move, cascade delete with counts; Inbox keeps refusing folders), `docs/docs.service.ts` (properties, database docs excluded from tree/list, title⇄Name, cascade), `knowledge-databases/*` (host doc, rows = docs, row endpoints removed), `mcp/mcp-tools.ts` + `agent/tools/*` (shared Knowledge tools), `docs.readIndexText` (database docs + host doc summary).
- **Web** (`apps/todex-web/src/app/knowledge/`): home tree + Space switcher, folder route, sidebar views, database block redesign, database properties on the doc page; remove `database/[databaseId]/row/[rowId]`, `knowledge-database-record-page.tsx`, `space/[spaceId]/folder/*`, `CreateKnowledgeDialog`; `app/planning/task-description-editor.tsx` (`/database` only outside database docs, no `window.prompt`).

## Contracts

```ts
// packages/api/src/todex/doc-folder.ts
DocFolder = { id, workspaceId, spaceId, parentId: string | null, name, createdAt, updatedAt }
CreateDocFolderBody = { name, spaceId, parentId?: string | null }
UpdateDocFolderBody = { name?: string; parentId?: string | null; spaceId?: string } // move = parentId and/or spaceId
DeleteDocFolderPreview = { folders: number; docs: number }   // GET /v1/doc-folders/:id/delete-preview

// packages/api/src/todex/doc.ts (additions)
DocSummary += { databaseId: string | null; properties: Record<string, KnowledgeCellValue> }
UpdateDocBody += { properties?: Record<string, KnowledgeCellValue> }       // database docs only
ListDocsQuery += { databaseId?: string }
// GET /v1/docs returns database docs too (search and @ mentions need them);
// the web hides them from the tree and Recent with isTreeDoc (apps/todex-web/src/app/knowledge/tree-doc.ts).

// packages/api/src/todex/knowledge-database.ts
KnowledgeDatabase = { id, workspaceId, spaceId, hostDocId, name, properties: KnowledgeProperty[], view: KnowledgeView, docs: KnowledgeDatabaseDoc[] }
KnowledgeDatabaseDoc = { id, databaseId, title, cells /* properties + title under the title property id */, position, updatedAt }
CreateKnowledgeDatabase = { hostDocId, name? }   // refused when the host is itself a database doc
POST   /v1/knowledge-databases/:id/docs      -> DocSummary          // "+ New doc"
DELETE /v1/knowledge-databases/:id           -> { ok: true }        // deletes its docs (slice 5, database menu)
PATCH  /v1/docs/:id { properties }           -> Doc                 // property values; the Name property is refused, use title

// packages/api/src/todex/knowledge-query.ts
applyKnowledgeView(docs, properties, view): DocSummary[]   // used by table and query_database
```

Agent and MCP tools (same names, same Zod schemas, writes go through the existing confirmation flow): `list_knowledge`, `get_document`, `query_database`, `search_knowledge`, `create_folder`, `move_folder`, `create_document`, `create_database_doc`, `update_document`, `update_document_properties`, `move_document`, `delete_document`. `create_document`/`update_document` keep `type: goal` support so Planning goals keep working. Property names are resolved case-insensitively; an unknown name returns an error listing the valid names.

## Risks & unknowns

- **Destructive migration.** Existing databases and their rows are dropped (PRD decision 8). Leftover `databaseView` nodes in doc bodies render as "Database removed". Worth an ADR.
- **Circular FKs** (`docs.database_id` ↔ `knowledge_databases.host_doc_id`). Verified Postgres handles cascade both ways; not yet verified that drizzle-kit generates them cleanly; may need a hand-edited migration.
- **Cascade delete vs relations.** DB cascades do not clean `entity_relations`; services must collect doc ids first and call `RelationsService.deleteTouching`. Verified in `DocsService.remove`.
- **Index jobs.** Every doc deleted by cascade must also be de-indexed (`scheduleIndex(..., true)`).
- **Autosave.** The doc editor's serialized autosave must not overwrite properties edited in the table; properties are a separate PATCH field, never sent with the body.
- Not verified: how `space_folders` (Space grouping) is used outside the Knowledge sidebar; slice 4 only removes the Knowledge entry point, not the table.

## Slices

### Slice 1: Database rows are docs

- Scope: migration (rows table dropped, old databases deleted, `docs.database_id/properties/position`, `knowledge_databases.host_doc_id`); `/database` creates a database owned by the current doc and is not offered inside a database doc; "+ New doc" creates a row doc; Name click opens `/knowledge/<docId>` with the normal editor; properties under the title, editable there; title ⇄ Name and properties ⇄ table sync; row delete deletes the doc, doc delete removes the row; host doc delete deletes databases and docs (relations and index cleaned); database docs excluded from tree lists and Recent but present in search and `@` mentions; breadcrumb Knowledge / … / host doc / database / doc; remove row page and side peek.
- Out of scope: new table visuals (slice 5), agent tools (slice 6), folder tree (slice 2).
- Depends on: none
- Acceptance:
  - Migration applies on a DB with existing databases: databases gone, folders and docs intact.
  - API tests: creating a database on a database doc is refused; host doc delete removes databases, their docs and relations; row delete removes the doc; `GET /v1/docs` without `databaseId` returns no database docs.
  - By hand: `/database` → "+ New doc" → Name opens `/knowledge/<docId>`; renaming in either place renames both; editing a property on the doc page shows in the table and the reverse.
- Verify: `pnpm --filter todex-api test`, `pnpm --filter todex-web test`, `pnpm verify:affected --build`
- Status: done

### Slice 2: Nested folder tree on Knowledge home

- Scope: `parentId` in API and contracts (migration `0056_doc_folder_tree.sql`); Inbox has no folders and shows its 10 most recently updated docs; home Space switcher (last used, Inbox first time, persisted); one tree list (Name, Updated; folders first, then docs, A–Z); chevron expand with state remembered per viewer; `/knowledge/folder/<id>` shows the tree from that folder with a breadcrumb; one "New" button (Doc / Folder) creating in the viewed folder; folder delete via Todex dialog naming counts, cascading docs, relations and index.
- Out of scope: move, drag, rename menu, search paths (slice 3); sidebar (slice 4).
- Depends on: none
- Acceptance:
  - A folder created on home appears immediately and after reload.
  - Folders nest 4+ levels; expand/collapse survives reload.
  - Deleting a folder with 2 subfolders and 5 docs names "2 folders and 5 docs" and removes them with their mentions and relations (API test).
- Verify: `pnpm --filter todex-api test`, `pnpm --filter todex-web test`, `pnpm verify:affected --e2e`
- Status: done

### Slice 3: Rename, move and search the tree

- Scope: row `⋯` on hover (Rename, Move to…, Delete); Move to… picker; drag onto a folder moves; moving a folder into itself or a descendant is refused (API and UI); moving a folder or doc to another Space lands at its root and takes subfolders, docs and database docs; tree search shows matching docs and folders with their path; host docs show a table icon.
- Out of scope: sidebar (slice 4).
- Depends on: 1, 2
- Acceptance:
  - API tests: cycle move refused with 400; cross-Space folder move updates `spaceId` on all descendants and database docs.
  - By hand: drag a doc onto a folder; search shows `Space / Folder / Doc` paths.
- Verify: `pnpm --filter todex-api test`, `pnpm --filter todex-web test`, `pnpm verify:affected --e2e`
- Status: done

### Slice 4: Module sidebar

- Scope: Views: Home, Inbox (opens Inbox docs, doc count), Recent (docs across Spaces by last update, no database docs), Templates; Spaces list (colour, doc count, Inbox excluded) opening that Space's tree; remove "Create space or folder" dialog; "New Space" at the bottom of the home Space switcher.
- Out of scope: changes to `space_folders` outside Knowledge.
- Depends on: 2
- Acceptance:
  - Sidebar shows Views and Spaces only; picking a Space there or on home shows its tree and survives reload.
  - Inbox count increases when a doc is created without a Space via the API.
- Verify: `pnpm --filter todex-web test`, `pnpm verify:affected --e2e`
- Status: done

### Slice 5: Database block redesign

- Scope: header (name, doc count, Sort/Filter/`⋯` fading until hover); filter and sort popovers applying as you pick, persisted; active pills with "Clear"; Name cell = icon + title, click opens; select/multi-select chips with search/create/pick popover, blank empty cells; column `⋯` (rename, type, options, sort, filter by, delete); row `⋯` inside last column (Open doc, Duplicate, Delete doc); "+ New doc" at the bottom; database `⋯` (rename, clear view, delete with doc count); Todex dialogs everywhere; "Image from URL" uses a Todex dialog; Backspace removal keeps the database (Undo restores).
- Out of scope: multiple views, column reorder/hide, multi-sort.
- Depends on: 1
- Acceptance:
  - Filter and sort apply without an Apply button and survive reload.
  - `rg "window\.(confirm|prompt)" apps/todex-web/src/app/knowledge apps/todex-web/src/app/planning/task-description-editor.tsx` returns nothing.
  - Unit tests for `applyKnowledgeView` in `@repo/api`.
- Verify: `pnpm --filter @repo/api test`, `pnpm --filter todex-web test`, `pnpm verify:affected --e2e`
- Status: done

### Slice 6: Agent, MCP and search

- Scope: shared Knowledge tool set (Contracts) registered for agent and MCP; `list_knowledge` (from any folder, chosen depth, with paths); `get_document` (path, properties by name, databases for host docs); `query_database` (property names, `applyKnowledgeView`, up to 200, optional text); write tools; docs created without a Space land in Inbox; index each database doc with path and `Name: value` properties; host doc index lists database names, counts and property names; agent context for mentioned docs includes path, properties, databases.
- Out of scope: Notion import.
- Depends on: 1, 2
- Acceptance:
  - MCP test: `query_database` for "Status is Active, newest first" returns the same docs in the same order as `applyKnowledgeView` with the same view.
  - `create_database_doc` with an unknown property returns an error listing valid names.
  - `get_document` on a database doc returns its properties; `search_knowledge` finds it by a property value.
- Verify: `pnpm --filter todex-api test`, `pnpm verify:affected --build`
- Status: done

## PRD deviations

- **Inbox folders.** The PRD gives Inbox its own tree. Decided (2026-12-08): Inbox has no folders, only docs, and the Inbox view lists its 10 most recently updated docs. `DocFoldersService.requireSpace` keeps refusing Inbox folders. PRD Folders requirement 1 needs "(Inbox included)" removed.
