# Redesign 2 — Knowledge and Templates: Tech Spec

PRD: none (the user asked for specs and implementation of all remaining Redesign 2 areas on 2026-12-22, without a separate approval of each draft) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html), referenced by function and CSS class; the later definition wins | System Design: none, because no service, boundary or datastore is added.
Status: done

## Scope

### Scope In

- **All docs**, for all Spaces and for one Space: a List view and a Tree view with Name, Used in, Updated.
- **Doc page:** title, Space, folder and date line, the tasks a doc is used in, details.
- **Templates:** five built-in ones and your own; inserted with headings and lists in every rich editor, used to start a doc.
- Templates and "@" in event descriptions.

### Scope Out

- Database tables inside docs, and the editor's own blocks: [knowledge-database-tables.spec.md](knowledge-database-tables.spec.md), [knowledge-editor-v2.spec.md](knowledge-editor-v2.spec.md).
- Folders in Inbox, decided against in [knowledge-v2.spec.md](knowledge-v2.spec.md).
- "Created by" on the doc page. A doc does not store who made it, and a workspace has one member.
- Sharing templates between workspaces.

### Feature-level acceptance

- At 1440 and 1024px the pages match v9 `vAllKnowledge`, `vKnowledge`, `kTreeHead`, `kTreeRows`, `vDoc` and `tplMenu`, except for Scope Out.
- Existing behavior stays: autosave, rename, move by menu and by drag, delete with a warning, "Open in a new tab", folder pages, research link, database docs.

## Approach

**One component shows docs, in two views.** All docs, a Space and a folder use the same card and rows, so they cannot drift apart. The chosen view and the closed branches are kept per browser, as Knowledge does today.

**Everything starts open; closed branches are remembered**, as in v9. Today the opposite is stored, so old saved state is dropped. A closed Space stays in its place in the order.

**Inbox is not shown here.** Decided later: Knowledge lists, picks and moves to Spaces only, and its doc count leaves Inbox out. A doc that lands in Inbox (made by an agent without a Space) is found by search and can be moved from its page.

**The Space page of Knowledge is the "Knowledge" tab of the Space.** `/knowledge/space/:id` redirects there, so saved tabs and links keep working. The "last Space" preference has no reader and is deleted, and so is the unused search state.

**"Used in" counts tasks**, not mentions: a task counts once when it has the doc as a reference or mentions it in the description. The API computes it, because the web never holds all relations.

**A template is prose, inserted as editor nodes** with `insertContent`, so undo is one step and autosave sees an ordinary edit.

- Rejected: templates as docs with a flag. Every list, search, agent tool and index would have to exclude them.

**Built-in templates are code, your own are rows.** Editing a built-in one makes an own copy that replaces it; deleting one hides it for the workspace (`workspaces.hidden_templates`). This avoids seeding and migrating content in each workspace.

**Event descriptions stay plain text.** They go to Google Calendar and are read back, and Todex adds its own block to them. A template is inserted as text ("- item", "[ ] item"), as v9 `tplText` does for text fields. "@" inserts the title with a link.

- Rejected: HTML descriptions. The Google round trip parses text, and the API takes at most 20,000 characters.

## Changes by area

- `packages/api/src/todex`: `doc.ts`; new `doc-template.ts` (schemas, built-in templates, `templateText`).
- `apps/todex-api`: `modules/docs` (`usedIn`, `GET :id/tasks`); new `modules/doc-templates`; table `doc_templates` (in the initial migration).
- `apps/todex-web/src/app/knowledge`: new `knowledge-list.tsx`, `knowledge-views.tsx`, `doc-side.tsx`, `templates/template-menu.tsx`, `templates/[templateId]/page.tsx`; `page.tsx`, `knowledge-tree.ts`, `knowledge-tree-view.tsx`, `knowledge-tree-prefs.ts`, `docs-header.tsx`, `docs-provider.tsx`, `doc-editor.tsx`, `templates/page.tsx`.
- `apps/todex-web/src/app/planning`: `space-knowledge.tsx`; `task-description-editor.tsx` (templates in the slash menu and an `EditorTemplateButton`).
- `apps/todex-web/src/app/calendar/calendar-event-fields.tsx`.

## Contracts

```ts
// DocSummary gains; 0 for goals
usedInTasks: number;

// GET /v1/docs/:id/tasks -> DocTask[]   open tasks first, then by key; 404/403 as GET /v1/docs/:id
DocTask = { id: string; taskKey: string; summary: string; status: TaskStatus; spaceId: string };
```

```ts
DocTemplate = {
  id: string; workspaceId: string;
  spaceId: string | null; // "Made in <Space>"; null when the Space is gone or none was given
  name: string;           // 1..200
  description: string;    // 0..500
  content: ProseDoc;      // mentions and database blocks are removed on save
  createdAt: string; updatedAt: string;
};
// GET    /v1/doc-templates        -> DocTemplate[]   by name
// POST   /v1/doc-templates        { name, description?, content?, spaceId? } -> DocTemplate
// PATCH  /v1/doc-templates/:id    { name?, description?, content? }          -> DocTemplate
// DELETE /v1/doc-templates/:id    -> { ok }

export const BUILT_IN_TEMPLATES: { id: string; name: string; description: string; content: ProseDoc }[];
// ids: "case-study" | "research-note" | "meeting-notes" | "weekly-review" | "project-brief"
export function templateText(content: ProseDoc): string;
```

```sql
CREATE TABLE "doc_templates" (
  "id" text PRIMARY KEY,
  "workspace_id" text NOT NULL REFERENCES "workspaces"("id") ON DELETE cascade,
  "space_id" text REFERENCES "spaces"("id") ON DELETE set null,
  "name" text NOT NULL, "description" text NOT NULL DEFAULT '', "content" jsonb NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(), "updated_at" timestamptz NOT NULL DEFAULT now());
```

## Risks & unknowns

- Task descriptions hold no tables, callouts or toggles. A template with those blocks loses them there; the text stays. Built-in templates use only headings, paragraphs, lists and checklists.
- The task description editor saves HTML and docs save JSON. Verified in code: both accept `insertContent` with nodes.
- Old "expanded folders" state in the browser is ignored, so every tree opens fully once.
- Not verified: how fast "Used in" is for a workspace with thousands of docs. It is two grouped queries with indexes on both sides.

## Slices

### Slice 1: All docs as a list and as a tree

- Scope: `usedInTasks`; List and Tree for all docs, a Space and a folder; view switch, New folder, New doc; closed branches; redirect of `/knowledge/space/:id`.
- Out of scope: doc page, templates.
- Depends on: none
- Read first: `apps/todex-web/src/app/knowledge/*` (page, tree, header, provider), `planning/space-knowledge.tsx`; `apps/todex-api/src/modules/docs/docs.service.ts` (`list`); v9 `vAllKnowledge`, `vKnowledge`, `kTreeHead`, `kTreeRows`, `.ktree`.
- Acceptance:
  - the tree shows Name, Used in, Updated; Spaces, then folders A to Z, then docs; a closed Space keeps its place and stays closed after a reload;
  - the list groups by Space, and by top folder inside a Space; Spaces without docs are in one card;
  - rename, move, delete, drag into a folder and "Open in a new tab" work in both views where they apply;
  - a doc used by one task through a reference and a mention shows "1 task".
- Tests: `knowledge-tree.test.ts`: `keeps a closed Space in place`, `groups docs by top folder`; `docs-used-in.db.test.ts`: `counts a task once`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 2: Doc page

- Scope: title in the page style, line with Space, folder, research and date, side column with "Used in" and Details, delete in the ⋯ menu.
- Out of scope: templates, editor blocks.
- Depends on: slice 1
- Read first: `doc-editor.tsx`, `doc-research.tsx`, `database-doc-properties.tsx`; v9 `vDoc`, `.dgrid`, `.dside`.
- Acceptance:
  - "Used in" lists the tasks with status and key; a click opens the task;
  - Space and Folder can be changed from Details;
  - below 1024px the side column goes under the text;
  - autosave, Enter from title to body, and database docs work as before.
- Tests: `docs-used-in.db.test.ts`: `lists the tasks of a doc`.
- Verify: as slice 1.
- Status: done

### Slice 3: Built-in templates in every rich editor

- Scope: `BUILT_IN_TEMPLATES`; Templates page with Use; a Templates group in the "/" menu; a Template button on the doc page, task, epic and goal description and session notes; "From template" in a Space.
- Out of scope: own templates, event descriptions.
- Depends on: slice 2
- Read first: `planning/task-description-editor.tsx`, its users, `templates/page.tsx`; v9 `TPLH`, `tplMenu`, `edMenu`.
- Acceptance:
  - a template is inserted at the cursor with its headings, lists and checklist, and one undo removes it;
  - into an empty editor it leaves no empty first line;
  - Use asks for a Space and opens a new doc named after the template with its content;
  - "Manage templates" opens the Templates page.
- Tests: `doc-template.test.ts`: `has valid built-in templates`.
- Verify: as slice 1.
- Status: done

### Slice 4: Your own templates

- Scope: table and endpoints; New template, edit page, Duplicate, Delete; "Save as template" in a doc's ⋯ menu; own templates in every menu of slice 3.
- Out of scope: sharing, template variables.
- Depends on: slice 3
- Read first: `modules/docs/docs.service.ts` (`projectBody`), `modules/doc-databases/*.module.ts` as a pattern; the files of slice 3.
- Acceptance:
  - an own template can be created, renamed, edited with autosave, used and deleted; a built-in one can be used, duplicated, replaced by an edited copy and hidden;
  - a template made from a doc shows "Made in <Space>" and holds no database blocks and no mentions;
  - templates of another workspace are not readable.
- Tests: `doc-templates.db.test.ts`: `keeps templates inside a workspace`, `removes mentions and databases`.
- Verify: as slice 1.
- Status: done

### Slice 5: Templates and "@" in event descriptions

- Scope: Template button and "@" menu for the description field of events.
- Out of scope: rich text in events.
- Depends on: slice 4
- Read first: `calendar/calendar-event-fields.tsx`, `planning/editor-mentions.ts`, `editor-mentions.ui.tsx`; `packages/api/src/todex/calendar-description.ts`; v9 `tplText`, `tplApply`.
- Acceptance:
  - a template is inserted at the cursor as text; an insert that would pass the 20,000 characters the API takes is refused with a message;
  - "@" finds tasks, docs and goals and inserts the title with a link;
  - a read-only event shows neither.
- Tests: `doc-template.test.ts`: `writes a template as text`.
- Verify: as slice 1.
- Status: done
