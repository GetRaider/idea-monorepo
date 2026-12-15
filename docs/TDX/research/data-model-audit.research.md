# Todex — Data model audit

| Field   | Value                                                                |
| ------- | -------------------------------------------------------------------- |
| Status  | Review                                                               |
| Scope   | TDX                                                                  |
| Created | 2026-12-01                                                           |
| Reads   | `apps/todex-api/src/db`, `apps/todex-api/drizzle`, `@repo/api/todex` |

Goal of this audit: decide what has to change before the schemas are treated as final,
and what is already safe to build on.

## 0. Verdict

The domain model is in better shape than the repo's own documentation suggests. Storage
(`apps/todex-api/src/db/schema.ts`) and the wire contracts (`packages/api/src/todex/*`) agree
on columns — I replayed every migration's DDL against the Drizzle schema and found **no column
or table drift**. Constraints are used seriously (partial unique indexes, `check` constraints
on relation origin, counter skip reasons, task-reference targets), which is well above average.

What is not final yet falls into five groups:

| #   | Theme                                             | Severity | Where                           |
| --- | ------------------------------------------------- | -------- | ------------------------------- |
| 1   | Drizzle snapshot history is broken                | Blocker  | `drizzle/meta`                  |
| 2   | All timestamps are `timestamp` without time zone  | Blocker  | every table                     |
| 3   | Task ↔ goal link is a lossy M:N projection        | High     | `doc_tasks`, `tasks.service.ts` |
| 4   | One-workspace-per-user is welded into the schema  | High     | `workspace_members`             |
| 5   | Ordering, enums, versioning, limits are per-table | Medium   | cross-cutting                   |

Plus: `docs/TDX/data-model.md` describes a product that no longer exists. If "final" means
"documented and frozen", that file is the first thing to rewrite.

**§13 covers the rebase onto calendar autoscale** — whether that schema is good enough, and the
three bugs the rebase introduced that the database tests caught.

**§12 records what has since been applied** — items 6–30 are in the code; items 1–5 are open
product decisions.

**§11 is the combined list** — your five questions answered, then everything in this document
and on your list merged into one ordered sequence of 30 items.

**Field-level review:** §7–§10 go table by table and field by field. The answer to "are all
fields appropriately done?" is no — there are three latent bugs (§7.1), a handful of missing
columns that reporting will need (§7.2), and a long tail of naming and unit inconsistencies.

**Note on migrations.** There is no production database, so migration history is not a
constraint. Everything below assumes the plan is: change `schema.ts` freely, then
`rm -rf drizzle/` and regenerate one `0000_init`, recreating the local Docker database. §1.1
stays only to record why the current history cannot be extended.

---

## 1. Blockers

### 1.1 Drizzle snapshots are missing for 12 of 45 migrations

`drizzle/meta/_journal.json` lists 45 entries (`0000`–`0044`), but `drizzle/meta/` only holds
snapshots up to `0033`. Missing: `0031_web_research`, and everything from
`0034_space_color_session_space` through `0044_counters_preference` — i.e. every migration that
built series/complexity, knowledge databases and the whole Counters feature.

Consequences, today:

- `pnpm db:generate` diffs `schema.ts` against `0033_snapshot.json`. The next generated migration
  will try to re-create ~15 tables and ~30 columns that already exist. Running it against a live
  database fails; running it against a fresh one produces a second, conflicting history.
- There is no machine-checkable record of the schema as of any migration after `0033`, so
  "is the schema what we think it is?" can only be answered by reading SQL by hand (which is what
  this audit did).

Fix (one of):

- **Preferred — squash.** With no production data yet, delete `drizzle/` and regenerate a single
  `0000_init` from `schema.ts`, then keep using `db:generate` only. Cheapest and makes the schema
  self-describing again.
- **If data must survive.** Rebuild `0034`–`0044` snapshots by replaying migrations into an empty
  database and introspecting (`drizzle-kit pull`) into a hand-fixed `0044_snapshot.json`.

Either way, adopt the rule: migrations are **generated**, never hand-written. Six migrations have
names that no longer match their contents (`0033_breezy_changeling` is a real feature change;
`0035_task_view_layout` actually adds recurring series, complexity, owners, schedule slots,
lifecycle locks and task references) — a symptom of the same drift.

### 1.2 Every timestamp is `timestamp` without time zone

Every column in `schema.ts` and `auth-schema.ts` uses `timestamp("…")`, which maps to Postgres
`timestamp without time zone`. node-postgres converts in both directions using the **Node
process's local timezone**, so stored instants are only correct as long as every process that
touches the database (API, workers, migrations, test runners, your laptop) runs in the same
offset. A deploy to a non-UTC host, or a DST transition in a local dev box, silently shifts
stored times — and Todex is a scheduling product: `task_schedule_slots`, `calendar_events.start`,
`execution_session_tasks.intervals`, `recurring_series.anchor` are the core of the product.

Fix: `timestamp({ withTimezone: true })` everywhere, one migration
(`ALTER … TYPE timestamptz USING … AT TIME ZONE 'UTC'`), plus `TZ=UTC` pinned in the API and
worker environments. Keep the `date` columns (`counters.anchor_date`, `closed_through`,
`counter_days.local_date`, `counter_occurrences.local_date`) as `date` — those are correctly
modelled as local calendar days with an explicit `counters.time_zone`.

Do this **before** there is data worth keeping. It is the single change that gets most expensive
with time.

---

## 2. Model-level findings

### 2.1 Task ↔ goal: contract promises one, storage allows many (High)

`Task.goalId` is a single nullable id (`packages/api/src/todex/task.ts`), but storage is the M:N
join `doc_tasks` (`schema.ts:625`). Two different writers maintain it with different scopes:

- `tasks.service.ts:834` — set a task's goal: `delete from doc_tasks where task_id = …`, then insert.
- `docs.service.ts:529` — set a goal's `linkedTaskIds`: `delete from doc_tasks where doc_id = …`, then insert many.

So a task can legitimately end up linked to two goal docs (link it from each goal's side), and
the read path papers over it by picking the lexicographically smallest `doc_id`
(`tasks.service.ts:754`). Worse, the task-side write deletes _all_ of a task's `doc_tasks` rows
regardless of doc type, so it silently unlinks the task from every other goal.

Decide one of:

- **One goal per task (matches the contract).** Add `tasks.goal_id text references docs(id) on delete set null`,
  drop `doc_tasks`, and reject `linkedTaskIds` entries that already belong to another goal. Also
  removes a join from every task list query.
- **Many goals per task.** Change the contract to `goalIds: string[]`, scope the task-side delete
  to goal docs only, and add `unique(task_id, doc_id)` semantics you actually want.

I would take the first: nothing in the UI or PRDs asks for several goals per task, and it makes
the invariant structural instead of conventional.

### 2.2 `workspace_members` hard-codes one workspace per user (High)

`uniqueIndex("workspace_members_user_id_unique").on(table.userId)` (`schema.ts:154`) enforces the
v0 rule "one membership per user" at the schema level, while `workspace_members` otherwise models
M:N with roles, and `../system-design/shared-workspace-hierarchy.system-design.md` points at multi-member workspaces.

If single-tenant-per-user is the final answer, say so and simplify: drop `workspace_members.role`
and the composite index, and make `workspaces.id` reachable from the user row. If it is not the
final answer, drop the single-column unique index now (the composite
`workspace_members_workspace_user_unique` is the real constraint) and make the workspace guard
take the workspace from the request instead of from the user's sole membership
(`src/guards/workspace.guard.ts`).

Leaving it as-is is the one option that costs later: every service built on "the user's one
workspace" has to be revisited.

### 2.3 Rule duplication: `tasks.recurrence` vs `recurring_series.rule` (Medium)

The same `TaskRecurrence` is stored twice: on the seed task (`tasks.recurrence`, written from the
request at `tasks.service.ts:166`) and as the authoritative series rule
(`recurring_series.rule` + `rule_version` + `rule_effective_at`, written at
`recurrence.service.ts:580`). Nothing keeps them equal; `recurring_series` has versioning and
`tasks.recurrence` does not.

Pick the series row as the only source of truth, and either drop `tasks.recurrence` or keep it
explicitly as an input-echo with a comment saying it is not read for scheduling. The wire
`Task.recurrence` can be served from the series.

### 2.4 Execution intervals are jsonb, and the reporting is in TypeScript (Medium)

`execution_session_tasks.intervals jsonb` holds an array of `{startedAt, endedAt}`. Because of
that:

- Time-per-task is recomputed in TS in two places (`tasks.service.ts:790`,
  `execution.service.ts` — `actualTimeByTask` exists twice with the same logic).
- `ExecutionActivity` (daily totals, averages, longest session, active days) cannot be aggregated
  or indexed in SQL; it has to load rows and fold them in the app.
- A crash mid-session leaves an open interval that only app code knows how to close
  (`closeOpenIntervals`).

For a final model, promote it: `execution_intervals(id, session_task_id, started_at, ended_at)`
with an index on `(started_at)` and a partial unique on "at most one open interval per session
task". `execution_sessions.duration` then becomes a cache of a value SQL can produce, which is
fine as long as the invariant is written down.

### 2.5 Goal state is buried inside `docs.body` jsonb (Medium)

`docs.body` is a jsonb discriminated union (`CommonDocBody | GoalDocBody`) with no DB-level check.
Goal `status` and `deadline` live inside it, so `mapDocSummary` parses the whole body to produce
list fields (`mappers.ts`), and the database cannot filter, sort or index goals by status or
deadline — the one query a Planning page will want.

Fix: add `goal_status` and `goal_deadline` columns (nullable, non-null only when `type = 'goal'`,
enforced with a `check`), keep the rest of the body in jsonb. Optional: a `check` that
`type = 'goal'` ⇒ `body ? 'why'`.

Related: `docs.plain_text` is jsonb `{content?, why?}`. If full-text search is planned (there is a
`content-index` queue), plain text wants to be `text` plus a `tsvector` with a GIN index, not jsonb.

### 2.6 Three overlapping link mechanisms (Medium)

- `doc_tasks` — goal ↔ task (see 2.1)
- `task_references` — task → doc | conversation | url, with a good `check` on target exclusivity
- `entity_relations` — the generic graph (task/doc/epic/event/space/doc_folder), `references`
  from mentions, `related_to`/`depends_on` explicit, with checks on origin and ordering

`entity_relations` has no foreign keys (it cannot, being polymorphic), so rows outlive their
endpoints unless every delete path cleans up. Before freezing, write down which mechanism owns
what, and either add deletion hooks for every entity type in `entity_relations` or a GC pass plus
a read-side filter that drops dangling edges. I would fold `doc_tasks` into either a
`tasks.goal_id` column (2.1) or `entity_relations`, leaving exactly two mechanisms: typed
references on a task, and the generic graph.

### 2.7 Counters: `pending_change` has no effective date (Medium)

`counters.pending_change jsonb` stores a `CounterRule` (`{schedule, target}`), but the wire type
is `{schedule, target, effectiveDate}` and the API fills `effectiveDate` with _today + 1_ at read
time (`counter-view.ts:123`), and applies it the same way (`counter-view.ts:157`). So the promise
"your change starts tomorrow" is recomputed on every read. If the closing job misses days
(`closed_through` lags), the change applies on a day other than the one the user was shown.

Fix: store `pending_change_effective_date date` alongside the rule and apply strictly on that
date. Cheap now; it is a data-loss-shaped bug later (a user's history gets recomputed under a rule
they did not expect on that day).

### 2.8 Epics are the least finished entity (Low–Medium)

`epics` carries `space_id` + `section_id`, `name` unique per space (case-insensitive),
`description`, `status`, `priority`, timestamps — and nothing else. Specifically:

- It reuses `task_status` (`todo | in_progress | done | cancelled`) for epic state.
- It has no stable key, while tasks get `T-n` and docs get `D-n`.
- `target_date` and `owner_user_id` were dropped in `0026_epics_on_spaces` and never came back.
- The unique name per space makes "Q1 Launch" impossible to reuse in two sections of one space.

If epics stay a thin grouping above tasks, that is fine — but say so, and the `status` reuse should
become its own enum so the two can diverge. If epics are meant to be plannable (dates, owner,
progress target), add those columns before the model is called final.

### 2.9 Smaller items

| Item                                                                                                                                                                     | Recommendation                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `Workspace` wire type exposes `taskSeq` (an internal counter) and omits `docSeq`                                                                                         | Drop `taskSeq` from the wire type                              |
| `tasks.estimation` is `NOT NULL` with `check > 0` — no "unestimated" state, including for subtasks                                                                       | Confirm as a product decision, or make nullable                |
| `spaces.color` / `counters.color` are `text` with a default, typed `SpaceColor` only in TS; `mapSpace` silently coerces invalid values via `.catch(DEFAULT_SPACE_COLOR)` | `check` against `SPACE_COLORS`, or a `pgEnum`                  |
| `calendar_events` carries both `recurrence` (TaskRecurrence) and `raw_rrule` (Google), with task-style recurrence reused for events                                      | Document which wins on conflict                                |
| `calendar_events.task_scope`, `participants`, `tasks.overridden_fields`, `task_execution_results.artifact_urls` are jsonb string arrays with no integrity                | Fine, but note them as denormalized by choice                  |
| `counter_days` is a materialized aggregate of `counter_occurrences` with `closed_through` as watermark                                                                   | Document the invariant + a rebuild path                        |
| `recurrence.service.ts:600` writes `taskSeq` as an absolute value computed in TS, instead of `+1`                                                                        | Use `sql\`task_seq + 1\``returning, like`tasks.service.ts:137` |

---

## 3. Cross-cutting consistency (pick a rule, apply everywhere)

These are the ones that make a schema feel final or not. Each is cheap now and annoying later.

**Ordering.** Three strategies coexist: fractional `doublePrecision` (`spaces`, `space_folders`,
`counters`, `counter_sections`), plain `integer` non-unique (`tasks`, `execution_queue`,
`execution_session_tasks`), and `integer` with a **unique** index per parent (`space_sections`,
`space_progress_stages`, `knowledge_database_properties`, `knowledge_database_rows`). The last is
the problem: unique integer positions make a reorder or a swap impossible in one statement without
deferred constraints, so every reorder becomes a multi-pass shuffle. Standardize on fractional
`doublePrecision`, non-unique, and reuse `SPACE_POSITION_GAP` / `positionForDrop` from
`packages/api/src/todex/space-order.ts` for every orderable entity.

**Enums.** Some string domains are `pgEnum` (task status/priority, relation kind, counter status),
some are `text` with a `check` (`task_references.kind`, knowledge property type, view kind), and
some are `text` typed only in TypeScript with no DB guard: `jobs.mode`, `jobs.web_search_capability`,
`agent_runs.provider`, `conversation_messages.role`, `agent_tool_executions.status`, the two color
columns. Rule worth adopting: a closed set gets a `pgEnum` if it is a domain concept, a `check` if
it is infrastructure, and never bare `text`.

**`workspaceId` on domain rows.** `../data-model.md` states the rule "domain rows carry
`workspaceId`", but many do not: `space_sections`, `space_progress_stages`, `epics`, `doc_tasks`,
`knowledge_database_*`, `series_template_versions`, `series_exceptions`, `task_lifecycle_locks`,
`execution_session_tasks`, `counter_spaces`, `counter_links`, `counter_occurrences`,
`counter_days`, `agent_runs`, `conversation_messages`, `agent_tool_executions`, `agent_chunks`.
They are reachable through a parent, which is a perfectly good design — but then the written rule
is wrong, and every tenancy check needs a join. Restate the rule as "aggregate roots carry
`workspaceId`; children are scoped through their root" and list the roots. (Adding the column
everywhere is the alternative; it buys simpler guards at the cost of redundancy to keep in sync.)

**Optimistic concurrency.** `tasks.version` is required on every update, `knowledge_database_rows.version`
uses `expectedVersion`, and `docs`, `epics`, `counters`, `calendar_events` have none — so the
TipTap doc editor, the most concurrent surface in the product, is last-write-wins. Decide per
entity and write it down; at minimum give `docs` a version.

**Length limits.** Zod caps most inputs (names 80–200, outcome 500, descriptions 4000–20000), but
`CreateTaskBody.summary` and `description` are unbounded, and no `text` column has a DB-level
limit. Add `max()` to the task summary/description schemas, and consider `check (length(col) <= n)`
on the user-writable text columns so a bad client cannot store a megabyte.

---

## 4. Indexes to add

Derived from the query shapes in the services, not from guesses:

| Table                 | Index                              | Why                                                                                               |
| --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------- |
| `tasks`               | `(workspace_id, space_id, status)` | The main list query (`tasks.service.ts:706`) only has `unique(workspace_id, task_key)` to lean on |
| `tasks`               | `(parent_task_id)`                 | Self-FK with `on delete cascade` and subtask lookups; Postgres does not index FKs                 |
| `tasks`               | `(workspace_id, due_date)`         | Due-date views                                                                                    |
| `tasks`               | `(owner_id)`                       | FK with `on delete restrict` — unindexed restrict checks scan                                     |
| `calendar_events`     | `(workspace_id, start)`            | Range queries without a space filter cannot use `(workspace_id, space_id, start)`                 |
| `task_references`     | `(workspace_id)`                   | Workspace-scoped reads/cleanup                                                                    |
| `execution_intervals` | `(started_at)` — once 2.4 is done  | Activity reports                                                                                  |

---

## 5. What is already right (do not churn it)

- Storage and wire contracts agree; `mappers.ts` is the single conversion layer, as the PRD rule asks.
- Constraint use is genuinely good: `entity_relations` origin/kind/order checks, the
  `task_references` target-exclusivity check, `counter_occurrences` skip-reason check,
  `counter_links` `num_nonnulls(...) = 1`, partial uniques for one inbox per workspace / one open
  execution session per workspace / one default section per space / one series occurrence per key.
- `taskKey` / `docKey` allocation is a single `UPDATE … RETURNING` inside the insert transaction —
  correct under concurrency (`tasks.service.ts:137`, `docs.service.ts:130`).
- Counters' local-day modelling (`date` columns + explicit `time_zone` + `closed_through`
  watermark) is the right shape for a habit tracker, and `counter_links`'s deliberately
  FK-less `series_id` with its comment is a good call.
- Series are versioned properly (`rule_version`, `rule_effective_at`, `series_template_versions`,
  `series_exceptions`) — this is the most carefully designed part of the schema.

---

## 6. Suggested order of work

1. Squash or rebuild the Drizzle history; ban hand-written migrations (§1.1).
2. `timestamptz` everywhere + `TZ=UTC` (§1.2).
3. Decide task ↔ goal (§2.1) and workspace tenancy (§2.2) — both change service code, so do them
   while the data is small.
4. One migration for the consistency pass: positions → fractional, missing enums/checks, goal
   status/deadline columns, `pending_change_effective_date`, the index list in §4.
5. `execution_intervals` table and the dedup of `actualTimeByTask` (§2.4).
6. Rewrite `docs/TDX/data-model.md` against the real schema, and keep this audit as the record
   of what was decided and why.

---

## 7. Field-level review — the short list

Severity tags used in §8: **bug** = will produce wrong data or a failed write; **gap** = a
field or constraint that is missing and will be needed; **polish** = naming, units, consistency.

### 7.1 Three latent bugs in current field definitions

1. **`agent_memories` unique index on unbounded text.**
   `uniqueIndex("agent_memories_workspace_content_unique").on(workspaceId, content)` with
   `content text` and no length limit. A btree index entry is capped at ~2704 bytes, so a long
   memory makes the `INSERT` fail with "index row size … exceeds maximum". Same shape in
   `agent_tool_allows`: `unique(workspace_id, user_id, tool_name, arguments_json)` where
   `arguments_json` is arbitrary serialized tool arguments.
   Fix: index a digest instead — add `content_hash text` (sha256 hex, 64 chars) and make the
   unique index `(workspace_id, content_hash)`; same for `arguments_hash`. Or cap the column with
   `check (length(content) <= 2000)` if memories are meant to be short.

2. **`agent_chunks.embedding` has no vector index.**
   `vector("embedding", { dimensions: 768 })` with only `unique(document_id, position)`. Every
   similarity search is a sequential scan plus a full distance computation. Fix: add an HNSW index
   for the operator you actually query with, e.g.
   `CREATE INDEX ON agent_chunks USING hnsw (embedding vector_cosine_ops)`. Drizzle expresses this
   with `index().using("hnsw", table.embedding.op("vector_cosine_ops"))`.

3. **`createdAt` / `updatedAt` have no database defaults.**
   Every table uses `.$defaultFn(() => new Date())`, which is a _client-side_ default — the
   generated DDL is `"created_at" timestamp NOT NULL` with no `DEFAULT`. Any insert that does not
   go through Drizzle (a SQL fixture, a manual `psql` row, a future raw-SQL backfill) fails. And
   `updated_at` is maintained by hand in every service, so a forgotten `updatedAt:` leaves a stale
   value — there is no `$onUpdate`.
   Fix: `.defaultNow().notNull()` for `created_at`, and
   `.defaultNow().$onUpdate(() => new Date()).notNull()` for `updated_at`.

### 7.2 Missing columns that will be needed

| Table                      | Missing                               | Why                                                                                                                                                                                                                                                                          |
| -------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tasks`                    | `completed_at`, `cancelled_at`        | Nothing records _when_ a task reached `done`. "Tasks finished this week", velocity, and Counter backfills are impossible from the tasks table alone; only `updated_at` exists and any later edit destroys it. This is the single most valuable missing column in the schema. |
| `knowledge_database_rows`  | `created_at`                          | Rows have `updated_at` but no creation time, so "recently added" and default sort by age are unavailable                                                                                                                                                                     |
| `counters`                 | `archived_at`                         | `status = 'archived'` with no timestamp                                                                                                                                                                                                                                      |
| `counters`                 | `pending_change_effective_date`       | See §2.7 — the API invents "tomorrow" at read time                                                                                                                                                                                                                           |
| `user_preferences`         | `time_zone`                           | No IANA zone is stored for the user anywhere; `counters` and `calendar_events` each carry their own. Blocks a server-derived `execution_sessions.title` and every "local day" boundary (§11.1-4)                                                                             |
| `doc_folders`              | `position`                            | `space_folders` are orderable, doc folders are not; the UI will want the same drag ordering                                                                                                                                                                                  |
| `calendar_event_templates` | `position`                            | Templates render as a pick list with no stable order                                                                                                                                                                                                                         |
| `epics`                    | `epic_key`, `target_date`, `owner_id` | Tasks get `T-n`, docs get `D-n`, epics get nothing; `target_date`/`owner_user_id` were dropped in `0026` and never replaced (see §2.8)                                                                                                                                       |
| `execution_sessions`       | —                                     | ⚠ `duration` exists but no `space`-vs-task invariant: a session is pinned to one space (`space_id` restrict) while `execution_session_tasks` can hold tasks from any space                                                                                                   |

### 7.3 Wrong or ambiguous types

| Field                                                                                                                          | Now                 | Should be                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tasks.due_date`                                                                                                               | `timestamp`         | Decide: if a due date is a calendar day (as the UI shows it), make it `date`; keeping an instant guarantees off-by-one-day bugs across time zones              |
| `tasks.estimation`                                                                                                             | `integer`           | Rename `estimation_minutes` — the unit lives only in the PRD                                                                                                   |
| `execution_sessions.duration`                                                                                                  | `integer`           | Rename `duration_seconds` (the contract caps it at `60*60*24*14`, i.e. seconds)                                                                                |
| `spaces.color`, `counters.color`                                                                                               | `text` + default    | `pgEnum` or `check (… in SPACE_COLORS)`; today an invalid value is silently rewritten on read by `SpaceColorSchema.catch(DEFAULT_SPACE_COLOR)` in `mappers.ts` |
| `conversation_messages.role`                                                                                                   | `text`, no check    | `pgEnum('user','assistant','tool','system')`                                                                                                                   |
| `jobs.mode`, `jobs.web_search_capability`, `jobs.confirmation_decision`, `agent_runs.provider`, `agent_tool_executions.status` | `text` + `$type<…>` | `pgEnum` or `check` — the TypeScript type is not a constraint                                                                                                  |
| `calendar_events.start` / `end`                                                                                                | `start`, `end`      | Rename `start_at` / `end_at`: matches `task_schedule_slots`, and `end` is a reserved word that has to be quoted forever                                        |
| `recurring_series.generated_through`                                                                                           | `text`              | Correct (it is an occurrence key, not a time) — but rename `generated_through_key` and add the comment, because it reads like a timestamp                      |
| `tasks.overridden_fields`                                                                                                      | `jsonb string[]`    | Fine, but the strings are task field names with nothing validating them; a `check` against a known list, or a comment naming the list                          |

### 7.4 Unbounded text with no limit anywhere

These accept arbitrarily large values at both layers — no `max()` in Zod and no `check` in
Postgres:

- `tasks.summary` (`CreateTaskBodySchema.summary` is `z.string().min(1)` with no max) and
  `tasks.description` (sanitized HTML, unbounded)
- `spaces.emoji`, `space_folders.emoji` — `z.string().nullable()` with no max, so "emoji" can hold
  a megabyte of text; cap at ~16 chars (`knowledge_database_rows.icon` already caps at 16 in the
  contract, so copy that)
- `workspaces.name`, `docs.title`, `epics.description`, `counters.time_zone` — bounded in Zod
  (200 / 200 / 4000 / 100) but unbounded in the database, so only HTTP clients are constrained

Rule worth adopting: every user-writable text column gets a `check (length(col) <= n)` with the
same `n` as the Zod `max()`, and the number lives in `@repo/api/todex` as a shared constant.

### 7.5 Dangling references (polymorphic ids with no foreign key)

| Field                                         | Points at       | Risk                                                                                                                                    |
| --------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `entity_relations.source_id` / `target_id`    | any of 6 types  | Edges outlive deleted endpoints; nothing cleans them up                                                                                 |
| `agent_documents.source_id`                   | doc or task     | Deleting a doc or task leaves the document row plus all its chunks and embeddings                                                       |
| `calendar_events.task_scope` (jsonb)          | task ids        | Deleted tasks stay in the array; the PRD's own plan was a `CalendarEventTask` join table                                                |
| `calendar_event_templates.task_scope` (jsonb) | task ids        | Same                                                                                                                                    |
| `tasks.origin_series_id`                      | a series        | Deliberate (survives series deletion) but undocumented — `counter_links.series_id` has the comment, this one does not                   |
| `jobs.focal_id`                               | a task or a doc | `focal_type` is `text` with a hand-written `check`, and `focal_id` has no FK — delete the task and the job still points at it (§11.1-5) |

`task_references` already solves exactly this problem the right way: nullable typed FK columns
(`doc_id`, `conversation_id`, `url`) plus a `check` that exactly one is set. Reuse that pattern for
`agent_documents` (`doc_id` / `task_id` + check) and for `calendar_events`'s task scope (a join
table with real FKs). `entity_relations` genuinely cannot have FKs — so it needs an explicit
cleanup rule per entity delete path, plus a read-side filter, both written down.

---

## 8. Table-by-table notes

Tables not listed here had no findings beyond the cross-cutting rules in §3.

### Tenancy

- **`workspaces`** — `task_seq` / `doc_seq` are fine and allocated correctly; add `epic_seq` if
  epics get keys. `task_seq` should not be in the wire `Workspace` type (§2.9). `name` unbounded.
- **`workspace_members`** — the single-column unique on `user_id` is the tenancy decision in
  disguise (§2.2). No `updated_at`, which matters once roles can change.
- **`user_preferences`** — keyed by `user_id`, but `calendar_enabled` and `counters_enabled` gate
  _workspace_ features; with a shared workspace, two members disagree about whether Counters
  exist. Also: one boolean column per feature means a migration per feature. No timestamps.
  Decide whether this is user-level UI state (then keep it, add timestamps) or workspace feature
  flags (then move it to `workspaces`).
- **`google_calendar_integrations`** — per user, while `calendar_events` is per workspace and
  `unique(workspace_id, google_event_id)` is workspace-wide. Two members syncing the same Google
  calendar into one workspace will fight over the same rows.

### Spaces and structure

- **`spaces`** — the inbox partial unique is exactly right. `color` needs a constraint; `emoji`
  needs a length. No archive state, while Counters have one and tasks have `cancelled`.
- **`doc_folders`** — carries both `workspace_id` and `space_id`; `space_sections` carries only
  `space_id`. Pick one convention (§3). No `position`, no `emoji`, unlike `space_folders`.
- **`space_sections`, `space_progress_stages`** — `unique(space_id, position)` on an `integer`
  makes a swap or an insert-between impossible in one statement; reorder becomes a shuffle with a
  temporary value. Switch to fractional `doublePrecision` without the unique (§3). `on delete restrict`
  from `tasks.section_id` and `epics.section_id` means deleting a section with content fails —
  correct, but the reassign-then-delete flow has to exist in the UI.
- **`epics`** — the thinnest entity in the schema (§2.8). `unique lower(name)` per space blocks
  reusing a name in two sections. `status` borrows `task_status`, so epics inherit `cancelled`
  whether or not that is meaningful.

### Tasks

- **`tasks`** — the core table, and mostly right: enums, optimistic `version`, the estimation
  check, the two partial uniques on series occurrences. Open items: `completed_at` (§7.2),
  `due_date` type (§7.3), `estimation` naming, `position` as non-unique `integer` scoped by
  `(space, status)` while every other orderable entity uses fractional positions, no index on
  `parent_task_id` / `owner_id` / `(workspace_id, space_id, status)` (§4), `recurrence` duplicated
  against `recurring_series.rule` (§2.3), and `complexity` nullable while `priority` is
  `NOT NULL DEFAULT 'medium'` — two optional-ish fields modelled two different ways.
  `acceptance_criteria` as jsonb (max 30, ids deduped in Zod) is a reasonable trade; just know that
  "tasks with unfinished criteria" cannot be a cheap SQL query.
- **`task_schedule_slots`** — clean: workspace-scoped, `check (end_at > start_at)`, indexed for
  range queries. `retired_at` is the only soft-delete in the whole schema; either adopt that
  pattern more widely or document why slots are special. The max-10 rule lives only in Zod.
- **`task_lifecycle_locks`** — good idea, well constrained. Add an index on `expires_at` if a
  sweeper ever scans for stale locks.
- **`recurring_series` + `series_template_versions` + `series_exceptions`** — the best-modelled
  area: versioned rules, an effective-at, an explicit cursor, a CAS on `generated_through`. Only
  notes: `generated_through` naming (§7.3), no `workspace_id` on the two child tables, and the
  `TaskRecurrence.end.count` semantics are ambiguous — `expandRecurrenceStarts` counts occurrences
  _from the series start_, while `formatTaskRecurrence` renders the same number as "N times left".
  One of those is wrong; decide whether `count` is a total or a remainder and encode it in the name.

### Docs and knowledge

- **`docs`** — `body` jsonb holding two different shapes with no discriminating check; goal status
  and deadline unqueryable (§2.5); `plain_text` as a jsonb object rather than text + `tsvector`;
  no `version`, so the rich-text editor is last-write-wins (§3).
- **`knowledge_database_properties`** — `options jsonb string[]` means a select option is
  identified by its own text, and `knowledge_database_rows.cells` stores those strings. Renaming an
  option silently orphans every cell that used it. Model options as `{id, name}` and store ids in
  cells. Also: nothing enforces **exactly one** `type = 'title'` property per database, even though
  the contract excludes `title` from create/update — add
  a partial unique index on `database_id` where `type = 'title'`.
- **`knowledge_database_rows`** — `cells` is keyed by property id with no referential integrity, so
  deleting a property leaves dead keys in every row; needs a documented cleanup (or a trigger).
  `unique(database_id, position)` on `integer` is the worst place for that pattern, since rows are
  the thing users reorder most. Missing `created_at` (§7.2).
- **`knowledge_database_views`** — the contract exposes exactly one view per database
  (`KnowledgeDatabaseSchema.view`, singular) but the table has no `unique(database_id)`. Add the
  constraint, or make the contract a list now.

### Calendar

- **`calendar_events`** — `all_day` plus `start`/`end` instants plus `time_zone` is the classic
  three-way ambiguity; write down the invariant (all-day = local midnight to midnight in
  `time_zone`) or store all-day events as `date`. `recurrence` (Todex rules) and `raw_rrule`
  (Google) coexist with no stated precedence. `task_scope` and `participants` as jsonb arrays
  (§7.5). `cancelled boolean` where everything else uses a status enum. Needs
  `(workspace_id, start)` (§4).
- **`calendar_event_templates`** — `duration_minutes` is the one well-named unit in the schema.
  No ordering (§7.2).

### Execution

- **`execution_sessions`** — the open-session partial unique is right. `duration` naming (§7.3);
  the session's `space_id` vs its tasks' spaces is an unenforced invariant (§7.2).
- **`execution_session_tasks`** — `intervals jsonb` is the one I would change first in this area
  (§2.4): it blocks SQL aggregation, duplicates `actualTimeByTask` across two services, and has no
  "at most one open interval" guard. No `created_at`.
- **`execution_current`** — one row per workspace holding one task id, with no link to the open
  session, so "current task" can point at a task that is not in the session. Either add
  `session_id` with a composite FK to `execution_session_tasks`, or drop the table and store
  `focused_task_id` on `execution_sessions` (one fewer table, invariant becomes structural).
- **`execution_queue`** — overlaps `execution_session_tasks` (both are ordered task lists). Worth
  asking whether the queue is a pre-session staging list or the same thing by another name.
- **`task_execution_results`** — `user_id` references `users.id` with **no** `onDelete`, i.e. an
  implicit `no action`. Several tables do this (`conversations`, `jobs`, `agent_tool_allows`,
  `agent_memories`) while the rest are explicit `cascade`/`restrict`/`set null`. Make every FK's
  delete behavior explicit; implicit policies are how deletes start failing in production.

### Agent

- **`jobs`** — well constrained (idempotency unique, focal pair/type checks). The `text` +
  `$type<…>` columns need DB checks (§7.3).
- **`agent_runs`** — the per-run config snapshot (`max_iterations`, `max_duration_ms`,
  `max_tokens`) is a good pattern; `estimated_cost_micro_usd` is a well-named unit.
- **`conversation_messages`** — `role` should be an enum; `tool_calls` and `provider_items` are
  untyped `jsonb` with no `$type<…>` at all, so nothing describes their shape in either layer.
- **`agent_documents` / `agent_chunks`** — polymorphic source (§7.5) and the missing vector index
  (§7.1).
- **`agent_memories` / `agent_tool_allows`** — the unbounded-text unique indexes (§7.1).

### Counters

Newest area and generally the most carefully constrained (skip-reason check, `num_nonnulls` on
links, PK on `counter_spaces`, local dates as `date` with an explicit `time_zone`).

- **`counters`** — `target` has `check > 0` but no upper bound while the contract caps it at 999;
  add `check (target between 1 and 999)`. `time_zone` is unvalidated text in the DB (the contract
  checks IANA). `pending_change` needs its effective date (§2.7). `color` needs a constraint.
  `position doublePrecision NOT NULL DEFAULT 0` here but `NOT NULL` with no default in
  `counter_sections` — align them.
- **`counter_days`** — a materialized aggregate of `counter_occurrences` guarded by
  `counters.closed_through`. Fine, but it is the only derived-and-stored table in the schema, so
  it needs a written invariant and a rebuild command; otherwise a bug in closing is permanent.
  No `updated_at`.
- **`counter_occurrences`** — `unique(counter_id, task_id) where task_id is not null` is a neat
  way to say "a task counts once". `source = 'system'` rows are the auto-fails; worth a comment.

### Auth (`auth-schema.ts`)

Better Auth owns the shape, so leave the columns alone. Two notes: it is the reason every id is
`text` rather than `uuid` (domain tables follow suit for FK compatibility — a defensible choice
worth stating), and `sessions`/`accounts`/`oauth_*` are the one place where `timestamp` without
time zone is least harmful but should still be converted along with everything else (§1.2).

---

## 9. Wire contract (`@repo/api/todex`) field review

The contracts are in good shape — discriminated unions for docs, task references and counter day
status; `superRefine` for cross-field rules; shared `IsoDateTimeSchema`. Findings:

1. **`IsoDateTimeSchema` is not an ISO check.** It is
   `z.string().refine(v => !Number.isNaN(Date.parse(v)))`, and `Date.parse` accepts
   `"2026"`, `"December 1 2026"`, `"Mon Dec 01 2026"`. Every datetime on the wire — slots, due
   dates, event bounds, intervals — is validated by this. Use
   `z.string().datetime({ offset: true })` (Zod 4) and keep the name.
2. **Three ways to express a local date.** `z.iso.date()` in `counters.ts`,
   `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)` in `doc.ts` (`GoalDeadlineSchema`) and in
   `execution.ts` (`ExecutionActivityQuery`), plus `/^\d{2}:\d{2}$/` for times in `series.ts`.
   Add `LocalDateSchema` and `LocalTimeSchema` to `iso.ts` and use them everywhere.
3. **`KnowledgeRowSchema.updatedAt` is a bare `z.string()`** while every other timestamp uses
   `IsoDateTimeSchema`.
4. **Entity schemas mix stored and derived fields.** `TaskSchema` has `actualTime`, `conflicts`
   and `goalId` (all computed per request); `CounterSchema` has `today`, `progress`, `stats` and
   `week`. They are read models, not entities. Either split (`Task` + `TaskView`,
   `Counter` + `CounterView`) or name them `*View` — otherwise it is unclear what a client may send
   back, and `Counter` reads like a row when it is a dashboard.
5. **Strictness is inconsistent.** `UpdateTaskBodySchema`, `UpdateDocBodySchema`,
   `CreateCounterBodySchema`, the space-folder bodies and most counter bodies are `.strict()`;
   `CreateTaskBodySchema`, `CreateSpaceBodySchema`, `UpdateSpaceBodySchema`,
   `CreateEpicBodySchema`, `ListTasksQuerySchema` are not, so unknown keys are silently dropped.
   Make every request body `.strict()`.
6. **"At least one field" refinements are applied unevenly.** `UpdateSpaceFolderBody`,
   `UpdateDocBody`, `UpdateUserPreferencesBody`, `UpdateEpicBody` and
   `UpdateSpaceSectionBody` all have one; `UpdateTaskBodySchema`, `UpdateCounterBodySchema` and
   `UpdateCalendarEventBodySchema` do not — a body carrying only `version` is accepted as a no-op.
7. **Naming drift between layers.** `counter_occurrences.local_date` → wire `date`;
   `spaces.space_folder_id` → wire `folderId`; `tasks.estimation` (minutes) → wire `estimation`.
   `mappers.ts` absorbs all of it, which is the right place, but for a final model the names
   should match unless there is a reason.
8. **Two recurrence models.** `TaskRecurrenceSchema` is `{frequency: daily|weekly|monthly|yearly,
interval, weekdays?, timeZone, end}`; `CounterScheduleSchema` is a discriminated union with a
   `monthDay` for monthly and **no end**. Counters can express "monthly on the 14th" and tasks
   cannot; tasks can express "ends after 10 times" and counters cannot. If both are final, say why
   they differ; otherwise unify on one rule type with an optional `end`.
9. **Three rich-text representations.** Task `description` is sanitized **HTML**, `docs.body` is
   **ProseMirror JSON**, `knowledge_database_rows.content` is ProseMirror JSON — and mentions are
   therefore extracted twice, once from HTML (`html-mentions.ts`) and once from prose
   (`prose.ts`). Converging tasks onto ProseDoc would delete a whole parser and sanitizer.
10. **`DocPlainText` is a hand-written interface**, not a Zod schema, while it is stored in a
    jsonb column — the only persisted shape in the package without a validator.

---

## 10. Policy rules to adopt (so this does not drift again)

Write these into `../data-model.md` and treat a schema change that breaks one as a bug:

1. All instants are `timestamptz`; all calendar days are `date` + an explicit `time_zone` column.
2. Every table: `created_at` with a DB `defaultNow()`, `updated_at` with `$onUpdate` where rows mutate.
3. Closed value sets are `pgEnum` (domain) or `check` (infrastructure) — never bare `text`.
4. Ordering is fractional `doublePrecision`, non-unique, via `space-order.ts`.
5. Every user-writable text column has a `check (length …)` matching a shared Zod `max()` constant.
6. Every FK states `onDelete` explicitly.
7. Polymorphic links use the `task_references` pattern (nullable typed FKs + exclusivity check);
   only `entity_relations` is exempt, and it owns a documented cleanup rule.
8. Units are in the column name (`*_minutes`, `*_seconds`, `*_micro_usd`).
9. Aggregate roots carry `workspace_id`; children are scoped through their root (list the roots).
10. Derived values are either computed on read or stored with a written invariant and a rebuild
    path — never stored silently.

---

## 11. Combined decision list

Your five questions answered first (§11.1), then everything from this audit and from your list
merged into one ordered list (§11.2).

### 11.1 Your five questions

#### 1. `doc_type` — can templates replace it?

**No. Keep it.** They solve different problems and the names mislead.

`type` is not "which template was used". It is the **discriminator over two different body
shapes**, and the body is validated against the type:

- `CommonDocBodySchema` = `{ content: ProseDoc }`
- `GoalDocBodySchema` = `{ why, successCriteria, preconditions, status, deadline }`

A template is prose you start from. `status` and `deadline` are **queryable state**. Five places
read them as state, not as text:

| Place                                          | What it does                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `mappers.ts:149-163`                           | Projects `goalStatus`, `goalDeadline`, `progressPercent` onto every doc summary; `null` for non-goals |
| `tasks.service.ts:742-760`                     | Resolves a task's goal by joining `doc_tasks` to `docs` where `type = 'goal'`                         |
| `recurrence.service.ts:846`                    | Carries the goal link onto newly materialized occurrences, same `type = 'goal'` filter                |
| `spaces.service.ts:125-127`                    | Per-space counts split as goals vs docs                                                               |
| `planning/page.tsx`, `planning/goals/page.tsx` | List and create goals by `type`                                                                       |

If a goal became "a common doc created from the Goal template", then `status` and `deadline` live
inside ProseMirror JSON, and the Planning page can no longer filter active goals, sort by
deadline, or compute progress without parsing every document body.

So: `doc_type` stays, and the two features stack rather than compete —

- `type` says what a doc **is** (and therefore what structured fields it has),
- a future `template_id` says what its prose **started as**.

The Templates page is still a stub (`knowledge/templates/page.tsx` renders "not available yet"),
so nothing is blocked. The real improvement here is **§2.5**: lift `status` and `deadline` out of
`docs.body` into real columns. Once they are columns, `type` becomes an honest enum you can extend
(`goal`, `meeting_note`, `spec`, …) without each new kind hiding its state in jsonb.

#### 2. `execution_result_outcome` — what it is

It is **not** part of your execution timer. Two unrelated things are both called "execution":

|               | `execution_sessions` / `execution_session_tasks` | `task_execution_results`                                                  |
| ------------- | ------------------------------------------------ | ------------------------------------------------------------------------- |
| Who writes it | You, in the web app                              | An outside AI agent (Cursor), over MCP                                    |
| Written by    | `execution.service.ts`                           | `mcp/execution-results.service.ts` only                                   |
| What it holds | Clock: `started_at`, `ended_at`, `intervals`     | A report: `summary`, `outcome`, `artifact_urls`, `decisions`              |
| Read by       | Execution screens, calendar                      | `mcp/task-context.service.ts`, fed back as context on the next agent call |
| Web UI today  | Yes                                              | None                                                                      |

`outcome` is how that agent's work on the task ended: `implemented` (done), `blocked` (could not
proceed), `partial` (some of it). `mcp-server-mvp.md:184` is explicit that it never joins to
`execution_sessions`.

The confusion is a **name collision three ways**, and it is worth fixing:

- `tasks.outcome` — free text, the result **you commit to before** executing
- `task_execution_results.outcome` — enum, how an agent's attempt **ended**
- "execution" — your focus timer, and also an agent's work

Rename: table → `task_agent_reports`, column → `status`, enum → `agent_report_status`. The word
"execution" then means exactly one thing in the schema.

#### 3. `knowledge_databases` → `doc_databases`

**Agreed, rename.** The page tree already uses `doc`: `docs`, `doc_folders`, `doc_tasks`. Only the
databases say `knowledge`, and they sit in the same tree, under the same `space_id`, with rows that
have a title, an icon, a cover and a ProseMirror body — they are doc-shaped.

There is a second reason that is stronger than consistency: **"knowledge" is already taken by the
retrieval layer.** `agent_documents`, `agent_chunks` and `agent_memories` are the embedding and
semantic-search side, and `../prd/mcp-server-mvp.prd.md` calls that "knowledge" throughout. Renaming frees the
word for exactly one meaning.

| Now                                                            | Rename to                                                            |
| -------------------------------------------------------------- | -------------------------------------------------------------------- |
| `knowledge_databases`                                          | `doc_databases`                                                      |
| `knowledge_database_properties`                                | `doc_database_properties`                                            |
| `knowledge_database_rows`                                      | `doc_database_rows`                                                  |
| `knowledge_database_views`                                     | `doc_database_views`                                                 |
| `KnowledgePropertyType`, `KnowledgeCellValue`, `KnowledgeView` | `DocDatabasePropertyType`, `DocDatabaseCellValue`, `DocDatabaseView` |

Not just the table names — the Nest module folder, the contract file
`packages/api/src/todex/knowledge-database.ts`, and the client methods move with them.

One question the rename raises and does not answer: a database row **is** a document, but it is not
a `docs` row — it has no `doc_key`, no `folder_id`, no `type`, its own `version` column, and its own
position ordering. Unifying them (rows become `docs` rows with a `database_id`) would give database
pages doc keys, mentions, search and the agent's retrieval for free. That is a bigger change than a
rename; I would do the rename now and keep the unification as an open question.

#### 4. `execution_sessions.title` should be `NOT NULL`

**Right that it is wrong, but one column has to come first.** Today nothing derives a title:
`execution.service.ts:174` inserts `title: null`, and the label you see is computed **in the
browser**, per render, by `executionSessionTitle()` (`execution-time.ts:181-195`):

```
explicit title → else → "<first task's space name> · <started_at, in the viewer's locale>"
```

To make the column `NOT NULL`, the API has to produce that string at create time — and it cannot
format a local date, because **nothing in the schema stores your time zone.** `counters.time_zone`
and `calendar_events.time_zone` each carry their own; there is no `workspaces.time_zone` and
`user_preferences` has only two booleans (`calendar_enabled`, `countersEnabled`).

So the order is:

1. Add `user_preferences.time_zone text not null` (IANA name). Needed anyway — see §7.2.
2. In `startSession`, derive `title` from the session's space name plus the start time in that zone.
3. Make `execution_sessions.title text not null`, and drop the client-side fallback branch in
   `executionSessionTitle()` — it keeps only the trim.

Two consequences, both of which I think you want: the title **freezes** at creation (renaming the
space later does not rewrite history), and it is the same string everywhere — API, exports, the
agent's context — instead of being re-derived per browser locale.

#### 5. `focal_type` — what it is, and what is wrong with it

`jobs.focal_type` + `jobs.focal_id` are "what is this agent job **about**" — the task or doc that
was open when you sent the message, so the agent has a subject. Both null is a general chat.

Three things are wrong with how it is stored:

1. **It is `text`, not an enum**, with `$type<"task" | "doc" | null>()` — a TypeScript type, which
   constrains nothing in the database. `entity_relations` does the same job properly with
   `relation_entity_type` as a `pgEnum`.
2. **The check constraint duplicates that enum.** `jobs_focal_type` is
   `focal_type is null OR focal_type in ('task','doc')` — a hand-written enum. A real enum makes it
   redundant.
3. **`focal_id` has no foreign key**, so it dangles: delete the task and the job still points at it.
   Missing from §7.5; it belongs there.

Fix, consistent with what the schema already does well: replace the pair with two nullable typed
FKs, as `counter_links` and `task_references` do —

```
focal_task_id text references tasks(id) on delete set null
focal_doc_id  text references docs(id)  on delete set null
check (num_nonnulls(focal_task_id, focal_doc_id) <= 1)
```

`focal_type` is then derived, not stored, and nothing can dangle. Keep `focal_type` as a `pgEnum`
only if you expect a third focal kind soon.

### 11.2 One ordered list

`You` = from your list. `Audit` = from this document. Ordered so nothing blocks anything after it.

| #                                                        | Do                                                                                                                              | Source                     | Where                                                                               | Section |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------- | ------- |
| **Decide first — everything else depends on these**      |                                                                                                                                 |                            |                                                                                     |         |
| 1                                                        | One goal per task, or many? Contract says one, storage allows many                                                              | Audit                      | `doc_tasks`                                                                         | §2.1    |
| 2                                                        | One workspace per user, or many? A unique index currently welds it to one                                                       | Audit                      | `workspace_members`                                                                 | §2.2    |
| 3                                                        | Is a due date a **day** or an **instant**?                                                                                      | Audit                      | `tasks.due_date`                                                                    | §7.3    |
| 4                                                        | Are epics thin labels or plannable items with keys and dates?                                                                   | Audit                      | `epics`                                                                             | §2.8    |
| 5                                                        | Do database rows stay separate, or become `docs` rows?                                                                          | You (follow-on)            | `doc_database_rows`                                                                 | §11.1-3 |
| **Fix — bugs and wrong definitions**                     |                                                                                                                                 |                            |                                                                                     |         |
| 6                                                        | Unique index on unbounded text will fail the insert → index a hash                                                              | Audit                      | `agent_memories`, `agent_tool_allows`                                               | §7.1    |
| 7                                                        | No vector index → every semantic search is a sequential scan                                                                    | Audit                      | `agent_chunks.embedding`                                                            | §7.1    |
| 8                                                        | `created_at` / `updated_at` have no DB default and no `$onUpdate`                                                               | Audit                      | every table                                                                         | §7.1    |
| 9                                                        | `timestamp` → `timestamptz` everywhere                                                                                          | Audit                      | every table                                                                         | §1.2    |
| 10                                                       | Goal `status` / `deadline` out of jsonb into columns — this is what makes `doc_type` honest                                     | Audit (your #1 leads here) | `docs`                                                                              | §2.5    |
| 11                                                       | `focal_type` / `focal_id` → two nullable typed FKs + `num_nonnulls` check                                                       | You                        | `jobs`                                                                              | §11.1-5 |
| 12                                                       | `text` + `$type<>` → `pgEnum` or `check`                                                                                        | Audit                      | `jobs.mode`, `conversation_messages.role`, `agent_runs.provider`, `spaces.color`, … | §7.3    |
| 13                                                       | Polymorphic ids get typed FK pairs; `entity_relations` gets a written cleanup rule                                              | Audit                      | `agent_documents`, `calendar_events.task_scope`                                     | §7.5    |
| 14                                                       | `length()` checks on every user-writable text column, `n` shared from `@repo/api/todex`                                         | Audit                      | ~12 columns                                                                         | §7.4    |
| 15                                                       | `IsoDateTimeSchema` is `Date.parse` — accepts `"Mon Dec 1 2026"`; use `z.iso.datetime()`                                        | Audit                      | `packages/api/src/todex/iso.ts`                                                     | §9      |
| **Add**                                                  |                                                                                                                                 |                            |                                                                                     |         |
| 16                                                       | `user_preferences.time_zone` — blocks item 18, and §1.2 and the counters both need it                                           | You (via #4)               | `user_preferences`                                                                  | §11.1-4 |
| 17                                                       | `tasks.completed_at` + `cancelled_at` — the single most valuable missing column                                                 | Audit                      | `tasks`                                                                             | §7.2    |
| 18                                                       | Derive the session title in the API, then make the column `NOT NULL`                                                            | You                        | `execution_sessions.title`                                                          | §11.1-4 |
| 19                                                       | `counters.pending_change_effective_date` — "tomorrow" is invented at read time                                                  | Audit                      | `counters`                                                                          | §2.7    |
| 20                                                       | `created_at` on database rows, `archived_at` on counters, `position` on `doc_folders` and `calendar_event_templates`            | Audit                      | 4 tables                                                                            | §7.2    |
| 21                                                       | The indexes in §4                                                                                                               | Audit                      | 7 tables                                                                            | §4      |
| **Rename — do these in one pass, they touch many files** |                                                                                                                                 |                            |                                                                                     |         |
| 22                                                       | `knowledge_database*` → `doc_database*`, and the TS types with them                                                             | You                        | 4 tables, module, contract, client                                                  | §11.1-3 |
| 23                                                       | `task_execution_results` → `task_agent_reports`, `outcome` → `status`, enum → `agent_report_status`                             | You (via #2)               | 1 table, 1 enum                                                                     | §11.1-2 |
| 24                                                       | `tasks.estimation` → `estimation_minutes`, `execution_sessions.duration` → `duration_seconds`                                   | Audit                      | 2 columns                                                                           | §7.3    |
| 25                                                       | `calendar_events.start` / `end` → `start_at` / `end_at` (`end` is reserved, quoted forever)                                     | Audit                      | 1 table                                                                             | §7.3    |
| 26                                                       | `recurring_series.generated_through` → `generated_through_key` — it reads like a timestamp                                      | Audit                      | 1 column                                                                            | §7.3    |
| **Delete / collapse**                                    |                                                                                                                                 |                            |                                                                                     |         |
| 27                                                       | Nothing to delete outright. Collapse instead: `tasks.recurrence` vs `recurring_series.rule` is the same rule stored twice       | Audit                      | `tasks`, `recurring_series`                                                         | §2.3    |
| 28                                                       | Three overlapping link mechanisms (`doc_tasks`, `task_references`, `entity_relations`) — pick which owns what and write it down | Audit                      | 3 tables                                                                            | §2.6    |
| **Last**                                                 |                                                                                                                                 |                            |                                                                                     |         |
| 29                                                       | `rm -rf drizzle/`, regenerate `0000_init`, recreate the local database                                                          | Audit                      | `drizzle/`                                                                          | §0      |
| 30                                                       | Rewrite `../data-model.md` against the real schema, or delete it                                                                   | Audit                      | `docs/TDX`                                                                      | §0      |

Items 1–5 are yours to answer; I can do 6–30 without further decisions, in that order.

---

## 12. What was applied

Items 6–30 of §11.2 are in the code as of 2026-12-01. Items 1–5 are still open, because each is a
product decision. Everything below was verified by `tsc`, the unit suites, and by applying the
regenerated migration to a scratch database and running the database-backed suites against it.

### Done

| §11.2 | Change                                                                                                                                                                                                                                                                                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6     | `agent_memories.content_hash` and `agent_tool_allows.arguments_hash` (sha256, `check` on the shape); the unique indexes moved onto the digests                                                                                                                                                                                                                  |
| 7     | `hnsw (embedding vector_cosine_ops)` on `agent_chunks`                                                                                                                                                                                                                                                                                                          |
| 8     | `created_at` defaults to `now()`; `updated_at` defaults to `now()` and has `$onUpdate`. Both are single shared column builders, which also keeps the program's type-instantiation cost down                                                                                                                                                                     |
| 9     | Every instant column is `timestamptz`, in `schema.ts` and in `auth-schema.ts`                                                                                                                                                                                                                                                                                   |
| 10    | `docs.goal_status` (`goal_status` enum) and `docs.goal_deadline` (`date`) are columns; `docs.body` now holds only a goal's prose. Two checks tie the state to `type = 'goal'`, and `readGoalDocBody` composes the wire body from both halves                                                                                                                    |
| 11    | `jobs.focal_task_id` / `focal_doc_id` with real foreign keys and `num_nonnulls(...) <= 1`; `focal_type` is gone and `jobFocal()` derives the pair                                                                                                                                                                                                               |
| 12    | New enums: `agent_mode`, `web_search_capability`, `confirmation_decision`, `ai_provider`, `message_role`, `agent_tool_execution_status`. `spaces.color` and `counters.color` get a check against `SPACE_COLORS`, and `mapSpace` no longer rewrites an unknown colour on read                                                                                    |
| 13    | `agent_documents` indexes a typed `doc_id` / `task_id`; `calendar_events.task_scope` and `calendar_event_templates.task_scope` became `calendar_event_tasks` and `calendar_event_template_tasks`, which deleted the jsonb-containment detach pass in `tasks.service.ts`; deleting a doc folder now clears its `entity_relations` edges, which it did not before |
| 14    | `TEXT_LIMITS` in `@repo/api/todex` is the single source for 21 `length()` checks and the Zod `max()` beside each one                                                                                                                                                                                                                                            |
| 15    | `IsoDateTimeSchema` is `z.iso.datetime({ offset: true })` instead of `Date.parse`                                                                                                                                                                                                                                                                               |
| 16    | `user_preferences.time_zone`, exposed on the preferences contract                                                                                                                                                                                                                                                                                               |
| 17    | `tasks.completed_at` and `cancelled_at`, with checks tying them to `status` and `closureStamps()` as the one place that writes them                                                                                                                                                                                                                             |
| 18    | `execution_sessions.title` is `NOT NULL`; the API derives `"<space> · <local start>"` in the user's zone, and the browser-side fallback is gone                                                                                                                                                                                                                 |
| 19    | `counters.pending_change_effective_date`, read by the view and the closing loop instead of assuming tomorrow                                                                                                                                                                                                                                                    |
| 20    | `doc_database_rows.created_at`, `counters.archived_at`, `doc_folders.position`, `calendar_event_templates.position`                                                                                                                                                                                                                                             |
| 21    | The §4 indexes, plus `tasks(workspace_id, completed_at)`, `calendar_events(workspace_id, start_at)`, `jobs(focal_task_id)`, `jobs(focal_doc_id)`                                                                                                                                                                                                                |
| 22    | `knowledge_database*` → `doc_database*`, through the Nest module, the contract file, the client and the web components                                                                                                                                                                                                                                          |
| 23    | `task_execution_results` → `task_agent_reports`, `outcome` → `status`, enum → `agent_report_status`. The MCP tool is still `submit_execution_result` with an `outcome` field — that is a published contract, and the service maps it                                                                                                                            |
| 24    | `estimation` → `estimation_minutes`, `duration` → `duration_seconds` (columns and Drizzle properties; the wire keeps `estimation` and `duration`, which are product names)                                                                                                                                                                                      |
| 25    | `calendar_events.start` / `end` / `original_start` → `start_at` / `end_at` / `original_start_at`                                                                                                                                                                                                                                                                |
| 26    | `recurring_series.generated_through` → `generated_through_key`                                                                                                                                                                                                                                                                                                  |
| 27    | `tasks.recurrence` is kept, documented as the request echo and the seed for starting a series; `recurring_series.rule` is the only rule the materializer reads                                                                                                                                                                                                  |
| 28    | Ownership of the three link mechanisms is written on the tables themselves: `doc_tasks` carries the goal link only, `task_references` a task's typed references, `entity_relations` the generic graph plus its cleanup rule                                                                                                                                     |
| 29    | `drizzle/` squashed to one `0000_init.sql` with a fresh snapshot                                                                                                                                                                                                                                                                                                |
| 30    | `../data-model.md` rewritten against the live schema; `../schema-reference.md` updated and checked column-by-column against the new snapshot                                                                                                                                                                                                                          |

### Found while applying

- **`.set()` / `.values()` spreads hide renames.** A conditional spread
  (`...(body.start !== undefined ? { start: ... } : {})`) is not excess-property checked, so a
  renamed column fails silently instead of at compile time. Three of these were caught by reading
  rather than by `tsc`: the calendar update, `scalarPatch` in `recurrence.service.ts`, and the
  Google sync's `values`. Worth avoiding the pattern in write paths.
- **`oauth_applications.client_id` needed a table constraint, not a unique index.** Two tables
  carry a foreign key to it, and in a single init migration the constraint must exist before they
  are added — the old 45-migration history hid this by ordering.
- **`drizzle-kit` renders an interpolated value as `$1` in DDL.** A `check` whose number or list
  comes from TypeScript must use `sql.raw`, or the migration fails to apply.
- **The vector extension is not in the generated SQL.** `CREATE EXTENSION IF NOT EXISTS vector;`
  is prepended to `0000_init.sql` by hand and must be kept on any future squash.
- **Better Auth's `auth.api` inference is close to TypeScript's limit.** Wrapping the auth tables'
  timestamp columns in a non-generic helper was enough to make `auth.api.createApiKey` vanish from
  the type; the helper is generic over the column name for that reason.

### Not done, and why

- §11.2 items 1–5 are product decisions (goal cardinality, tenancy, due date as day or instant,
  epic scope, whether database rows become docs).
- §2.4, promoting `execution_session_tasks.intervals` to an `execution_intervals` table, was not
  on the list and is untouched.
- Three unit tests fail, all pre-existing and unrelated: two in `mcp-tools.test.ts` and one in
  `task-tool-handler.test.ts`, where the MCP tool schemas reject arguments the tests treat as
  optional. The same two failures appear in `mcp.e2e-spec.ts`.

---

## 13. Rebase onto calendar autoscale (2026-12-08)

This branch now sits on `main` at `68a12753`, which includes `d63415f0 feat(TDX): calendar
autoscale (#64)` — 285 files, 10 migrations, five new tables. Two things below: what the autoscale
data model looks like against the rules in §11/§12, and what the rebase changed.

### 13.1 Is the autoscale schema good enough?

**Mostly yes, and it is the most policy-conformant code in the repo so far.** It arrived with the
things this audit asked for: every closed value set is a `pgEnum` built from a shared constant
(`ALLOCATION_TIERS`, `AUTOSCALE_MODES`, `SLEEP_MODES`), units are in the column names
(`*_minutes`, `*_minute`), ranges are enforced by `check` rather than by comment
(`weekday between 0 and 6`, `0 <= min_minutes <= minutes <= max_minutes <= 1440`), composite
primary keys where the row has a natural key, and 13 database-backed test suites. The engine
(`autoscale/autoscale-engine.ts`) is a pure function over minutes with no I/O, which is why it can
be tested the way it is.

Five things were worth changing, and four are fixed on this branch:

| What                                                                                                                                                                                                                                                                                                                                                           | Verdict                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoscale_pieces.source_event_id` was `text` with no foreign key, while `event_id` next to it had one. A deleted source left a dangling id.                                                                                                                                                                                                                   | **Fixed:** a real FK with `on delete cascade`, which drops the bookkeeping row and leaves the piece event alone, plus an index on it.                     |
| `day_overrides.applied_diff` and `applied_at` could disagree — a diff with no time, or a time with no diff.                                                                                                                                                                                                                                                    | **Fixed:** `check ((applied_diff is null) = (applied_at is null))`.                                                                                       |
| `TIMESTAMP_COLUMNS` in `autoscale-apply.service.ts` is a hand-written list of the instant columns of `calendar_events`, used to revive dates out of the undo payload. Nothing tied it to the row type, so a renamed column would write an ISO string into a Date column at undo time — silently, since the array is indexed through `Record<string, unknown>`. | **Fixed:** `as const satisfies readonly (keyof EventRow)[]`. This branch renamed three of those columns, so the list was already wrong; now it cannot be. |
| The new tables used `$defaultFn` timestamps and `timestamp without time zone`.                                                                                                                                                                                                                                                                                 | **Fixed** by the same sweep as the rest of the schema.                                                                                                    |
| `copyableFields()` does not copy `meeting_url`, so a split piece or a new exception of a Google meeting loses its join link. `meeting_url` is pull-only (written at `google-calendar.service.ts:335` from the draft), so the link comes back on the next sync of the master but not for the piece.                                                             | **Left as is** — it is a display bug in autoscale, not the data model, and worth its own fix.                                                             |

Two more worth knowing about, neither fixed here:

- **`undo` does not lock what it restores.** `apply` selects the affected rows `for update`;
  `undo` reads `applied_diff` and writes the rows back with no lock, no version check and no
  comparison against `google_etag`. An edit (or a Google pull) between apply and undo is silently
  overwritten. The undo payload also carries every column, `google_etag` included, so restoring it
  can push a stale etag back.
- **`autoscale_locks` has no uniqueness.** Two rows can cover the same event and date; nothing
  reads them as a set, so this is harmless today, and a unique index would need a range type to be
  exact.

The engine itself I read line by line and did not find a correctness bug: cuts respect the floor
and then the allocation, `waterfill` keeps shares proportional and grid-aligned, `pieceLength`
avoids leaving a sub-15-minute orphan, and `isPinned` deliberately lets a block that started
before the day began count as missed rather than done. One note, not a bug: a Flexible block can be
cut to nothing and is then reported as `dropped` — worth being sure that is the intended wording in
the UI, because "dropped" is a stronger thing to do to an event than "resized".

### 13.2 What the rebase changed

Ten files conflicted. The interesting ones:

- **`auth-schema.ts`** was regenerated upstream by a newer Better Auth (nine OAuth/API-key tables,
  `oauth_applications` → `oauth_clients`, `defaultNow()` and `$onUpdate` already in place).
  Main's file is authoritative; the only edit kept on top is `timestamptz` on all 36 instant
  columns. The `client_id` unique constraint §12 added is now upstream's own doing.
- **`user_preferences`** gained `sleep_mode` and `sleep_min_minutes` upstream and `time_zone` here;
  all three are kept, and `time_zone` is still the only place the user's own zone lives.
- **`calendar_events`** is where the two branches met hardest: upstream added `autoscale_mode`,
  two buffer columns and `meeting_url`; this branch renamed `start`/`end`/`original_start` and
  moved `task_scope` out to `calendar_event_tasks`. Every new call site in
  `calendar-events.service.ts`, `google-calendar.service.ts`, `autoscale-apply.service.ts`,
  `day-overrides.service.ts` and `calendar-task-links.ts` was converted.
- The jsonb scans the new code had grown (`jsonb_array_length(task_scope) > 0` in two places,
  `task_scope @> '[id]'` in a third) became joins or `exists` on the join table, and
  `loadTaskLinks` now joins instead of scanning every event.

**Three bugs the rebase introduced and the database tests caught**, all of them the same shape as
the hazard §12 named:

1. `update()`'s `.set({ ...(body.start !== undefined ? { start: ... } : {}) })` kept the old key
   after the rename, so changing an event's time silently did nothing — and the linked task did not
   follow. A conditional spread is not excess-property checked, so `tsc` was clean.
2. The same in `autoscale-apply.service.ts`, where `times` is built once and spread into both an
   insert and an update.
3. `spreadScopeEdit` read the master's scope live, but it runs _after_ the update has already
   written the new scope, so `before` and `after` were equal and no exception was updated. It now
   takes the scope captured before the write.

None of the three would have been caught by typecheck or by the unit suites. They were caught by
`task-links.db.test.ts` and `autoscale-apply.db.test.ts`, which is a good argument for the
database tests that came with #64.

### 13.3 Verification after the rebase

- `tsc --noEmit` clean for `todex-api`; `eslint` clean; `@repo/api` builds.
- `todex-api`: 364 passing, 3 failing — the same three pre-existing MCP-schema failures as before
  the rebase. `todex-web`: 238 passing.
- All 13 database suites run against a scratch database created from the regenerated
  `0000_init.sql`, including the autoscale preview/apply/undo, Google pull, series split, guest
  updates, task mirroring and day overrides.
- `drizzle/` squashed again, now one `0000_init.sql` with 66 tables, applied with
  `drizzle-kit migrate` on an empty database.

---

## 14. Rebase onto knowledge v2 (2026-12-08)

`b0bcf848 feat(TDX): knowledge v2 (#67)` answers §11.2 item 5: **a database row is now a `docs`
row.** `knowledge_database_rows` is gone, `docs` gained `database_id`, `properties` and
`position`, `doc_databases` gained `host_doc_id`, and `doc_folders` gained `parent_id` for a
nested tree.

That settles the open question in upstream's favour, and it makes the §11.1-3 rename read better:
three tables remain (`doc_databases`, `doc_database_properties`, `doc_database_views`) and their
rows really are docs now.

**Resolution.** Upstream's content won wherever it rewrote behaviour: the doc index-text builder
(now `describe()`-based, with properties and database docs), the MCP knowledge tools moving out to
`KnowledgeToolHandler`, and the whole knowledge web tree. This branch contributed the renames,
`splitDocBody`, and the checks. Two merges were genuinely both sides:

- `doc-folders.service.remove` clears `entity_relations` for the deleted docs (upstream) **and**
  for the folder subtree itself (§13's fix — upstream still left folder edges behind).
- `docs.service` keeps upstream's `properties` write next to this branch's body split.

**Three checks added to the new schema**, in the same spirit as §12:

| Check                                 | Why                                                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `docs_database_doc_has_no_folder`     | upstream's own comment says a database doc "lives only inside that database, never in a folder"; nothing enforced it |
| `doc_folders_parent_not_self`         | the cheapest cycle to make in a self-referencing tree                                                                |
| `doc_database_properties_name_length` | the one new user-writable text column without a bound                                                                |

**Verification:** `tsc` clean, 378 API tests and 242 web tests pass (same three pre-existing
MCP-schema failures), all database suites green, `drizzle/` regenerated to one `0000_init.sql` and
applied to an empty database.

**Worth noting, not changed:** upstream dropped the old `unique(database_id, position)` that the
rows table had, so two database docs can now hold the same position inside one database.
