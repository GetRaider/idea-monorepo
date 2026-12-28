# Todex — Schema reference

| Field   | Value                                                      |
| ------- | ---------------------------------------------------------- |
| Status  | Generated from code                                        |
| Scope   | TDX                                                        |
| Created | 2026-12-01                                                 |
| Source  | `apps/todex-api/src/db/schema.ts`, `src/db/auth-schema.ts` |

Every column of every table, one per line, with what each one is for. Findings and
recommendations live in [data-model-audit.md](./research/data-model-audit.research.md) — this file is the
inventory.

**Conventions**

- `Null` — `no` means `NOT NULL`.
- `FK` — the referenced column and, in brackets, what happens to this row when it is deleted.
  `(unset)` means no `onDelete` was declared, so Postgres applies an implicit `no action`.
- All `id` columns are `text` primary keys filled with `randomUUID()` in the app.
- Every instant column is `timestamptz`. `created_at` defaults to `now()`; `updated_at` defaults
  to `now()` and is refreshed by Drizzle's `$onUpdate` on every `update()`.
- A `Default` of `app` means the value comes from `$defaultFn()` in Drizzle, not from the
  database.
- Text columns have a `check (length(col) <= n)` whose `n` comes from `TEXT_LIMITS` in
  `@repo/api/todex`, so the Zod `max()` and the database agree.

---

## Enums

| Enum                          | Values                                                     | Used for                                 |
| ----------------------------- | ---------------------------------------------------------- | ---------------------------------------- |
| `task_status`                 | todo, in_progress, done, cancelled                         | task and epic lifecycle                  |
| `task_priority`               | low, medium, high, critical                                | task and epic ordering by urgency        |
| `task_complexity`             | low, medium, high                                          | effort feel, separate from time estimate |
| `task_lifecycle_action`       | done, cancelled, delete                                    | which transition a lifecycle lock guards |
| `series_exception_kind`       | skipped, deleted                                           | why one occurrence is absent             |
| `doc_type`                    | common, goal                                               | which body shape a doc holds             |
| `relation_entity_type`        | task, doc, epic, event, space, doc_folder                  | endpoints of the relation graph          |
| `relation_kind`               | references, related_to, depends_on                         | meaning of an edge                       |
| `relation_origin`             | mention, explicit                                          | whether an edge was typed or inferred    |
| `workspace_member_role`       | owner, member                                              | permissions inside a workspace           |
| `calendar_rsvp_status`        | yes, no, maybe                                             | the user's answer to an invitation       |
| `execution_executor_type`     | human, ai                                                  | who ran a work session                   |
| `agent_report_status`         | implemented, blocked, partial                              | how a task's work ended                  |
| `goal_status`                 | todo, active, paused, wont_do, done                        | a goal's state, now a column on `docs`   |
| `allocation_tier`             | p0, p1, p2, p3                                             | how hard autoscale may cut a Space       |
| `autoscale_mode`              | locked, fixed_length, flexible                             | how far a block may be rescaled          |
| `sleep_mode`                  | derived, blocks                                            | how sleep is worked out for a day        |
| `agent_source_type`           | doc, task                                                  | what an indexed agent document came from |
| `agent_mode`                  | execute, ask                                               | whether an agent job may act             |
| `web_search_capability`       | native, tool, none                                         | how search was available to a run        |
| `confirmation_decision`       | approved, rejected                                         | your answer to a held tool call          |
| `ai_provider`                 | ollama, openai                                             | which provider ran an attempt            |
| `message_role`                | user, assistant, tool                                      | who a transcript line is from            |
| `agent_tool_execution_status` | reserved, rejected, completed, failed                      | a tool call's state                      |
| `agent_job_status`            | pending, running, awaiting_confirmation, completed, failed | agent request lifecycle                  |
| `agent_run_status`            | running, completed, failed                                 | a single attempt's lifecycle             |
| `counter_status`              | active, archived                                           | whether a counter still tracks           |
| `counter_occurrence_status`   | completed, skipped, failed                                 | how one logged slot resolved             |
| `counter_occurrence_source`   | manual, task, system                                       | who logged it: user, task sync, closing  |
| `counter_day_outcome`         | met, excused, failed                                       | the verdict for a closed day             |

---

# Tenancy

## `workspaces`

The tenant boundary: everything a user owns hangs off one workspace.

| Column       | Type        | Null | Default | FK  | Why it exists                                          |
| ------------ | ----------- | ---- | ------- | --- | ------------------------------------------------------ |
| `id`         | text        | no   | —       | —   | primary key; the tenant id carried by every domain row |
| `name`       | text        | no   | —       | —   | what the workspace is called in the UI                 |
| `task_seq`   | integer     | no   | `0`     | —   | counter that hands out human task keys `T-1`, `T-2`, … |
| `doc_seq`    | integer     | no   | `0`     | —   | same for doc keys `D-1`, `D-2`, …                      |
| `created_at` | timestamptz | no   | now()   | —   | when the workspace was created                         |
| `updated_at` | timestamptz | no   | now()   | —   | last change, bumped on every key allocation            |

Checks: `length(name)` · `parent_id is null or parent_id <> id` — a folder cannot be its own parent

## `workspace_members`

Who may enter a workspace and with what rights.

| Column         | Type                    | Null | Default | FK                        | Why it exists                                 |
| -------------- | ----------------------- | ---- | ------- | ------------------------- | --------------------------------------------- |
| `id`           | text                    | no   | —       | —                         | primary key                                   |
| `workspace_id` | text                    | no   | —       | `workspaces.id` (cascade) | which workspace the membership grants         |
| `user_id`      | text                    | no   | —       | `users.id` (cascade)      | which user holds it                           |
| `role`         | `workspace_member_role` | no   | —       | —                         | owner can manage the workspace, member cannot |
| `created_at`   | timestamptz             | no   | now()   | —                         | when access was granted                       |

Indexes: `unique(user_id)` — today's "one workspace per user" rule ·
`unique(workspace_id, user_id)` — no duplicate memberships

## `user_preferences`

Per-user switches for optional parts of the product.

| Column              | Type         | Null | Default     | FK                   | Why it exists                                                                                                         |
| ------------------- | ------------ | ---- | ----------- | -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `user_id`           | text         | no   | —           | `users.id` (cascade) | primary key; preferences belong to one user                                                                           |
| `calendar_enabled`  | boolean      | no   | `false`     | —                    | hides the Calendar area until the user opts in                                                                        |
| `counters_enabled`  | boolean      | no   | `false`     | —                    | hides Counters until the user opts in                                                                                 |
| `time_zone`         | text         | no   | `'UTC'`     | —                    | IANA zone: the only place the user's own zone is stored, and what the API names a local day and labels a session with |
| `sleep_mode`        | `sleep_mode` | no   | `'derived'` | —                    | whether sleep is the gap between day end and next day start, or its own blocks (stored only in v1)                    |
| `sleep_min_minutes` | integer      | no   | `480`       | —                    | warn when a rescaled day would leave less sleep than this                                                             |

---

# Structure

## `space_folders`

Top-level grouping in the sidebar: folders hold spaces.

| Column         | Type             | Null | Default | FK                        | Why it exists                                      |
| -------------- | ---------------- | ---- | ------- | ------------------------- | -------------------------------------------------- |
| `id`           | text             | no   | —       | —                         | primary key                                        |
| `workspace_id` | text             | no   | —       | `workspaces.id` (cascade) | tenant scope                                       |
| `name`         | text             | no   | —       | —                         | sidebar label                                      |
| `emoji`        | text             | yes  | —       | —                         | optional icon so folders are scannable             |
| `position`     | double precision | no   | `0`     | —                         | drag order; fractional so a drop needs one write   |
| `created_at`   | timestamptz      | no   | now()   | —                         | creation time, the tie-breaker for equal positions |
| `updated_at`   | timestamptz      | no   | now()   | —                         | last rename or move                                |

Indexes: `index(workspace_id)`, `index(host_doc_id)` — list a workspace's folders

## `spaces`

A space is one project or area of life: it owns tasks, docs and knowledge databases.

| Column            | Type              | Null | Default     | FK                            | Why it exists                                                                          |
| ----------------- | ----------------- | ---- | ----------- | ----------------------------- | -------------------------------------------------------------------------------------- |
| `id`              | text              | no   | —           | —                             | primary key                                                                            |
| `workspace_id`    | text              | no   | —           | `workspaces.id` (cascade)     | tenant scope                                                                           |
| `space_folder_id` | text              | yes  | —           | `space_folders.id` (set null) | which folder it sits in; null = top level, survives folder deletion                    |
| `is_inbox`        | boolean           | no   | `false`     | —                             | marks the one space that catches quick capture; cannot be deleted                      |
| `name`            | text              | no   | —           | —                             | sidebar label                                                                          |
| `emoji`           | text              | yes  | —           | —                             | optional icon                                                                          |
| `color`           | text              | no   | `'#B8A4D1'` | —                             | tints the space everywhere, including calendar slices; a check keeps it to the palette |
| `position`        | double precision  | no   | `0`         | —                             | drag order within its folder                                                           |
| `allocation_tier` | `allocation_tier` | yes  | —           | —                             | how hard calendar autoscale may cut this Space; null = cut as P3                       |
| `created_at`      | timestamptz       | no   | now()       | —                             | creation time                                                                          |
| `updated_at`      | timestamptz       | no   | now()       | —                             | last edit                                                                              |

Indexes: `index(workspace_id, space_folder_id)` — render the sidebar tree ·
`unique(workspace_id) where is_inbox = true` — exactly one inbox per workspace
Checks: `color` is one of the eight Space colours — an unknown value used to be rewritten on read ·
`length()` on `name` and `emoji`

## `doc_folders`

Folders for documents inside one space.

| Column         | Type             | Null | Default | FK                         | Why it exists                                               |
| -------------- | ---------------- | ---- | ------- | -------------------------- | ----------------------------------------------------------- |
| `id`           | text             | no   | —       | —                          | primary key                                                 |
| `workspace_id` | text             | no   | —       | `workspaces.id` (cascade)  | tenant scope without a join through the space               |
| `space_id`     | text             | no   | —       | `spaces.id` (cascade)      | the space whose docs it organizes                           |
| `parent_id`    | text             | yes  | —       | `doc_folders.id` (cascade) | the folder above it; null = top of the space's tree         |
| `name`         | text             | no   | —       | —                          | folder label                                                |
| `position`     | double precision | no   | `0`     | —                          | drag order inside the space, as `space_folders` already had |
| `created_at`   | timestamptz      | no   | now()   | —                          | creation time                                               |
| `updated_at`   | timestamptz      | no   | now()   | —                          | last rename                                                 |

Indexes: `index(space_id)` — list a space's doc folders · `index(parent_id)` — walk the tree
Checks: `length(name)`

## `space_sections`

Horizontal bands of a space's board — the user's own grouping of tasks and epics.

| Column       | Type        | Null | Default | FK                    | Why it exists                                       |
| ------------ | ----------- | ---- | ------- | --------------------- | --------------------------------------------------- |
| `id`         | text        | no   | —       | —                     | primary key                                         |
| `space_id`   | text        | no   | —       | `spaces.id` (cascade) | sections belong to one space                        |
| `name`       | text        | no   | —       | —                     | band heading                                        |
| `position`   | integer     | no   | `0`     | —                     | top-to-bottom order of the bands                    |
| `is_default` | boolean     | no   | `false` | —                     | where new tasks land when the user picks no section |
| `created_at` | timestamptz | no   | now()   | —                     | creation time                                       |
| `updated_at` | timestamptz | no   | now()   | —                     | last rename or reorder                              |

Indexes: `unique(space_id, position)` — no two bands share a slot ·
`unique(space_id, lower(name))` — no duplicate names, case-insensitive ·
`unique(space_id) where is_default = true` — exactly one default

## `space_progress_stages`

A space's own pipeline (Discovery → Product → Design → …) that tasks move through.

| Column       | Type        | Null | Default | FK                    | Why it exists                     |
| ------------ | ----------- | ---- | ------- | --------------------- | --------------------------------- |
| `id`         | text        | no   | —       | —                     | primary key                       |
| `space_id`   | text        | no   | —       | `spaces.id` (cascade) | each space defines its own stages |
| `name`       | text        | no   | —       | —                     | stage label                       |
| `position`   | integer     | no   | `0`     | —                     | pipeline order, left to right     |
| `created_at` | timestamptz | no   | now()   | —                     | creation time                     |
| `updated_at` | timestamptz | no   | now()   | —                     | last rename or reorder            |

Indexes: `unique(space_id, position)` · `unique(space_id, lower(name))`

## `epics`

A named chunk of work inside a space that groups tasks and reports their progress.

| Column        | Type            | Null | Default    | FK                             | Why it exists                                       |
| ------------- | --------------- | ---- | ---------- | ------------------------------ | --------------------------------------------------- |
| `id`          | text            | no   | —          | —                              | primary key                                         |
| `space_id`    | text            | no   | —          | `spaces.id` (cascade)          | epics live in one space                             |
| `section_id`  | text            | no   | —          | `space_sections.id` (restrict) | which board band shows it; restrict stops orphaning |
| `name`        | text            | no   | —          | —                              | epic title                                          |
| `description` | text            | no   | `''`       | —                              | what the epic covers                                |
| `status`      | `task_status`   | no   | `'todo'`   | —                              | rolled-up state shown on the card                   |
| `priority`    | `task_priority` | no   | `'medium'` | —                              | ordering against other epics                        |
| `created_at`  | timestamptz     | no   | now()      | —                              | creation time                                       |
| `updated_at`  | timestamptz     | no   | now()      | —                              | last edit                                           |

Indexes: `unique(space_id, lower(name))` — one epic per name in a space ·
`index(space_id)` · `index(section_id)`

---

# Tasks

## `tasks`

The core entity. One row is one unit of work, including generated occurrences of a repeat.

| Column                | Type                     | Null | Default    | FK                                    | Why it exists                                                                                                       |
| --------------------- | ------------------------ | ---- | ---------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `id`                  | text                     | no   | —          | —                                     | primary key                                                                                                         |
| `workspace_id`        | text                     | no   | —          | `workspaces.id` (cascade)             | tenant scope on every query and guard                                                                               |
| `space_id`            | text                     | no   | —          | `spaces.id` (cascade)                 | which space's board the task belongs to                                                                             |
| `task_key`            | text                     | no   | —          | —                                     | stable human id `T-n` for mentions, search and talking about a task                                                 |
| `summary`             | text                     | no   | —          | —                                     | the one-line title                                                                                                  |
| `description`         | text                     | no   | `''`       | —                                     | rich detail; sanitized HTML, carries mention markup                                                                 |
| `outcome`             | text                     | no   | `''`       | —                                     | the result you commit to before executing — "done means this"                                                       |
| `status`              | `task_status`            | no   | `'todo'`   | —                                     | lifecycle column that drives the board columns                                                                      |
| `completed_at`        | timestamptz              | yes  | —          | —                                     | when the task reached `done`; the only way to ask "what did I finish this week"                                     |
| `cancelled_at`        | timestamptz              | yes  | —          | —                                     | when it was cancelled, so a dropped task is not counted as finished                                                 |
| `priority`            | `task_priority`          | no   | `'medium'` | —                                     | what to pick up first                                                                                               |
| `complexity`          | `task_complexity`        | yes  | —          | —                                     | how hard it feels, independent of how long it takes; null = not judged                                              |
| `due_date`            | timestamptz              | yes  | —          | —                                     | external deadline, separate from when you plan to do it                                                             |
| `estimation_minutes`  | integer                  | no   | —          | —                                     | planned minutes; feeds scheduling and planned-vs-actual                                                             |
| `owner_id`            | text                     | no   | —          | `users.id` (restrict)                 | who is responsible; restrict keeps history intact                                                                   |
| `series_id`           | text                     | yes  | —          | `recurring_series.id` (restrict)      | set when the row was generated by a repeat; null for one-off tasks                                                  |
| `occurrence_key`      | text                     | yes  | —          | —                                     | `ruleVersion/local-time` identity of this occurrence, so it is generated once                                       |
| `occurrence_anchor`   | timestamptz              | yes  | —          | —                                     | the instant in the series this occurrence stands for                                                                |
| `origin_series_id`    | text                     | yes  | —          | —                                     | remembers the source series after it is deleted; deliberately no FK                                                 |
| `overridden_fields`   | jsonb `string[]`         | no   | `[]`       | —                                     | fields edited on this occurrence, so series updates do not overwrite them                                           |
| `version`             | integer                  | no   | `1`        | —                                     | optimistic lock: a stale client update is rejected                                                                  |
| `acceptance_criteria` | jsonb `{id,text,done}[]` | no   | `[]`       | —                                     | the checklist that defines completion, inline because it is always loaded with the task                             |
| `recurrence`          | jsonb `TaskRecurrence`   | yes  | —          | —                                     | the rule as entered, and the seed when a series is started from this task; scheduling reads `recurring_series.rule` |
| `section_id`          | text                     | no   | —          | `space_sections.id` (restrict)        | which board band the task sits in                                                                                   |
| `progress_stage_id`   | text                     | yes  | —          | `space_progress_stages.id` (set null) | where it is in the space's pipeline; null when stages are unused                                                    |
| `epic_id`             | text                     | yes  | —          | `epics.id` (set null)                 | the epic it rolls up into                                                                                           |
| `parent_task_id`      | text                     | yes  | —          | `tasks.id` (cascade)                  | subtask tree; deleting a parent removes its subtasks                                                                |
| `position`            | integer                  | no   | `0`        | —                                     | manual order inside a space and status                                                                              |
| `created_at`          | timestamptz              | no   | now()      | —                                     | creation time                                                                                                       |
| `updated_at`          | timestamptz              | no   | now()      | —                                     | last edit                                                                                                           |

Indexes: `unique(workspace_id, task_key)` — keys are unique per workspace ·
`index(section_id)`, `index(epic_id)`, `index(progress_stage_id)` — board and epic views ·
`index(workspace_id, space_id, status)` — the main list query ·
`index(workspace_id, due_date)` — due-date views ·
`index(workspace_id, completed_at)` — "finished this week" ·
`index(parent_task_id)` — subtask lookups, and the self-FK's cascade ·
`index(owner_id)` — the restrict check on a user delete ·
`unique(series_id, occurrence_key) where series_id is not null` and
`unique(series_id, occurrence_anchor) where series_id is not null` — make occurrence generation idempotent
Checks: `estimation_minutes > 0` — every task carries a real estimate ·
`(status = 'done') = (completed_at is not null)` and
`(status = 'cancelled') = (cancelled_at is not null)` — the timestamps cannot drift from the status ·
`length()` on `summary`, `outcome` and `description`

## `task_schedule_slots`

When you plan to work on a task. Separate rows so one task can occupy several blocks.

| Column         | Type        | Null | Default | FK                        | Why it exists                                                  |
| -------------- | ----------- | ---- | ------- | ------------------------- | -------------------------------------------------------------- |
| `id`           | text        | no   | —       | —                         | primary key; referenced by conflict reports                    |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | lets the calendar query a whole workspace's slots at once      |
| `task_id`      | text        | no   | —       | `tasks.id` (cascade)      | the task being scheduled                                       |
| `start_at`     | timestamptz | no   | —       | —                         | block start on the calendar                                    |
| `end_at`       | timestamptz | no   | —       | —                         | block end; with `start_at` it gives the planned duration       |
| `retired_at`   | timestamptz | yes  | —       | —                         | soft delete, so a past plan stays visible in planned-vs-actual |

Indexes: `index(task_id)` — a task's slots · `index(workspace_id, start_at, end_at)` — calendar range queries
Checks: `end_at > start_at` — no zero or negative blocks

## `task_lifecycle_locks`

A short-lived claim on a status transition, so a double click cannot run it twice.

| Column          | Type                    | Null | Default | FK                   | Why it exists                                                |
| --------------- | ----------------------- | ---- | ------- | -------------------- | ------------------------------------------------------------ |
| `task_id`       | text                    | no   | —       | `tasks.id` (cascade) | primary key: at most one transition in flight per task       |
| `transition_id` | text                    | no   | —       | —                    | the client's id for the transition, so a retry is recognized |
| `action`        | `task_lifecycle_action` | no   | —       | —                    | which transition is held: done, cancelled or delete          |
| `expires_at`    | timestamptz             | no   | —       | —                    | lets a crashed request's lock be ignored                     |

## `recurring_series`

The authoritative repeat: one row per repeating task, plus the cursor that materializes it.

| Column                  | Type                   | Null | Default | FK                        | Why it exists                                                                          |
| ----------------------- | ---------------------- | ---- | ------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `id`                    | text                   | no   | —       | —                         | primary key, referenced by every generated task                                        |
| `workspace_id`          | text                   | no   | —       | `workspaces.id` (cascade) | tenant scope for the materializer                                                      |
| `anchor`                | timestamptz            | no   | —       | —                         | the instant the series counts from                                                     |
| `rule`                  | jsonb `TaskRecurrence` | no   | —       | —                         | the current repeat rule                                                                |
| `rule_version`          | integer                | no   | —       | —                         | bumped on every rule edit; part of each occurrence key so old occurrences stay valid   |
| `stopped_at`            | timestamptz            | yes  | —       | —                         | when the user ended the repeat; null = still generating                                |
| `rule_effective_at`     | timestamptz            | no   | —       | —                         | from when the current rule applies, so past occurrences keep the old one               |
| `cursor_rule_version`   | integer                | no   | —       | —                         | the version the watermark belongs to; guards the compare-and-set                       |
| `generated_through_key` | text                   | yes  | —       | —                         | watermark: the occurrence key everything up to which already exists. A key, not a time |
| `created_at`            | timestamptz            | no   | now()   | —                         | creation time                                                                          |
| `updated_at`            | timestamptz            | no   | now()   | —                         | last rule change or materialization                                                    |

Indexes: `index(workspace_id, stopped_at)` — find live series to materialize

## `series_template_versions`

What a generated task should look like, versioned so editing "future occurrences" is safe.

| Column         | Type                   | Null | Default | FK                              | Why it exists                                                        |
| -------------- | ---------------------- | ---- | ------- | ------------------------------- | -------------------------------------------------------------------- |
| `id`           | text                   | no   | —       | —                               | primary key                                                          |
| `series_id`    | text                   | no   | —       | `recurring_series.id` (cascade) | the series this template belongs to                                  |
| `effective_at` | timestamptz            | no   | —       | —                               | from when this version is used, so past occurrences keep theirs      |
| `template`     | jsonb `SeriesTemplate` | no   | —       | —                               | the whole task to create: fields, subtasks, references, slot offsets |

Indexes: `unique(series_id, effective_at)` — one template per point in time

## `series_exceptions`

Occurrences the user removed, so the materializer does not recreate them.

| Column           | Type                    | Null | Default | FK                              | Why it exists                                 |
| ---------------- | ----------------------- | ---- | ------- | ------------------------------- | --------------------------------------------- |
| `id`             | text                    | no   | —       | —                               | primary key                                   |
| `series_id`      | text                    | no   | —       | `recurring_series.id` (cascade) | the series the gap belongs to                 |
| `occurrence_key` | text                    | no   | —       | —                               | which occurrence is absent                    |
| `kind`           | `series_exception_kind` | no   | —       | —                               | skipped (deliberate gap) or deleted (removed) |

Indexes: `unique(series_id, occurrence_key)` — one exception per occurrence

## `task_references`

Links from a task out to the material you need while doing it.

| Column            | Type        | Null | Default | FK                           | Why it exists                               |
| ----------------- | ----------- | ---- | ------- | ---------------------------- | ------------------------------------------- |
| `id`              | text        | no   | —       | —                            | primary key                                 |
| `workspace_id`    | text        | no   | —       | `workspaces.id` (cascade)    | tenant scope                                |
| `task_id`         | text        | no   | —       | `tasks.id` (cascade)         | the task that owns the reference            |
| `kind`            | text        | no   | —       | —                            | which of the three targets is used          |
| `doc_id`          | text        | yes  | —       | `docs.id` (cascade)          | a doc inside Todex                          |
| `conversation_id` | text        | yes  | —       | `conversations.id` (cascade) | an agent conversation that produced context |
| `url`             | text        | yes  | —       | —                            | an outside link                             |
| `title`           | text        | no   | —       | —                            | label to show without loading the target    |
| `created_at`      | timestamptz | no   | now()   | —                            | order references by when they were added    |

Indexes: `index(task_id)` — a task's references
Checks: `kind in ('doc','conversation','url')` · exactly one target column is set

---

# Docs and knowledge

## `docs`

Documents and goals. One table, two body shapes chosen by `type`. `type` is a body
discriminator, not a template: a goal's `status` and `deadline` are read as state (see audit
§11.1-1).

| Column          | Type                 | Null | Default | FK                           | Why it exists                                                                       |
| --------------- | -------------------- | ---- | ------- | ---------------------------- | ----------------------------------------------------------------------------------- |
| `id`            | text                 | no   | —       | —                            | primary key                                                                         |
| `workspace_id`  | text                 | no   | —       | `workspaces.id` (cascade)    | tenant scope                                                                        |
| `space_id`      | text                 | no   | —       | `spaces.id` (cascade)        | which space the doc belongs to                                                      |
| `folder_id`     | text                 | yes  | —       | `doc_folders.id` (set null)  | folder placement; null = loose in the space                                         |
| `database_id`   | text                 | yes  | —       | `doc_databases.id` (cascade) | set for a database doc: it is a row of that database and lives only there           |
| `properties`    | jsonb                | no   | `{}`    | —                            | that row's cell values, keyed by property id so renaming a column keeps the data    |
| `position`      | integer              | no   | `0`     | —                            | its order inside the database                                                       |
| `type`          | `doc_type`           | no   | —       | —                            | common doc or goal; decides how `body` is read                                      |
| `doc_key`       | text                 | no   | —       | —                            | stable human id `D-n` for mentions and search                                       |
| `title`         | text                 | no   | —       | —                            | document title, shown in lists and mentions                                         |
| `body`          | jsonb                | no   | —       | —                            | the prose: `content` for a doc, `why`/`successCriteria`/`preconditions` for a goal  |
| `goal_status`   | `goal_status`        | yes  | —       | —                            | goals only: todo, active, paused, wont_do or done, as a column so the Planning page can filter     |
| `goal_deadline` | date                 | yes  | —       | —                            | goals only: the day it should be done by, as a column so a list can sort by it      |
| `plain_text`    | jsonb `DocPlainText` | no   | —       | —                            | flattened text for search and agent indexing, so the editor JSON need not be parsed |
| `created_at`    | timestamptz          | no   | now()   | —                            | creation time                                                                       |
| `updated_at`    | timestamptz          | no   | now()   | —                            | last edit; drives "recently changed"                                                |

Indexes: `unique(workspace_id, doc_key)` · `index(workspace_id)`, `index(space_id)`,
`index(folder_id)` — list by scope · `index(workspace_id, goal_status)` — active goals
Checks: `(type = 'goal') = (goal_status is not null)` — only a goal carries goal state, and every
goal carries it · `goal_deadline is null or type = 'goal'` ·
`database_id is null or folder_id is null` — a database doc is never also in a folder ·
`length(title)`

## `doc_tasks`

Which tasks a goal is made of.

| Column    | Type | Null | Default | FK                   | Why it exists                            |
| --------- | ---- | ---- | ------- | -------------------- | ---------------------------------------- |
| `doc_id`  | text | no   | —       | `docs.id` (cascade)  | the goal doc; part of the primary key    |
| `task_id` | text | no   | —       | `tasks.id` (cascade) | the task counted in that goal's progress |

Indexes: `primary key(doc_id, task_id)` — one link per pair · `index(task_id)` — find a task's goal

## `doc_databases`

A Notion-style table embedded in a doc. Its rows are `docs` rows carrying `database_id` —
knowledge v2 made them real documents, which is also why the name is `doc_database*` (§11.1-3).

| Column         | Type        | Null | Default | FK                        | Why it exists                                                           |
| -------------- | ----------- | ---- | ------- | ------------------------- | ----------------------------------------------------------------------- |
| `id`           | text        | no   | —       | —                         | primary key                                                             |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | tenant scope                                                            |
| `space_id`     | text        | no   | —       | `spaces.id` (cascade)     | which space it belongs to                                               |
| `host_doc_id`  | text        | no   | —       | `docs.id` (cascade)       | the doc it is embedded in; deleting that doc takes the database with it |
| `name`         | text        | no   | —       | —                         | database title                                                          |
| `created_at`   | timestamptz | no   | now()   | —                         | creation time                                                           |
| `updated_at`   | timestamptz | no   | now()   | —                         | last rename or schema change                                            |

Indexes: `index(workspace_id)`

## `doc_database_properties`

The user-defined columns of one knowledge database.

| Column        | Type             | Null | Default | FK                           | Why it exists                                       |
| ------------- | ---------------- | ---- | ------- | ---------------------------- | --------------------------------------------------- |
| `id`          | text             | no   | —       | —                            | primary key; the key used inside each row's `cells` |
| `database_id` | text             | no   | —       | `doc_databases.id` (cascade) | the database this column belongs to                 |
| `name`        | text             | no   | —       | —                            | column header                                       |
| `type`        | text             | no   | —       | —                            | how the cell is edited and rendered                 |
| `options`     | jsonb `string[]` | no   | `[]`    | —                            | the choices for select and multi-select columns     |
| `position`    | integer          | no   | —       | —                            | left-to-right column order                          |

Indexes: `index(database_id)` · `unique(database_id, position)` — no two columns share a slot
Checks: `type in ('title','text','number','select','multi_select','date','checkbox')`

## `doc_database_views`

The saved sort and filter a database is shown with.

| Column        | Type                      | Null | Default   | FK                           | Why it exists                                  |
| ------------- | ------------------------- | ---- | --------- | ---------------------------- | ---------------------------------------------- |
| `id`          | text                      | no   | —         | —                            | primary key                                    |
| `database_id` | text                      | no   | —         | `doc_databases.id` (cascade) | the database being viewed                      |
| `name`        | text                      | no   | —         | —                            | view label, ready for more than one view later |
| `kind`        | text                      | no   | `'table'` | —                            | render mode; only table exists today           |
| `sorts`       | jsonb `KnowledgeSort[]`   | no   | `[]`      | —                            | ordered sort rules                             |
| `filters`     | jsonb `KnowledgeFilter[]` | no   | `[]`      | —                            | which rows are shown                           |

Indexes: `index(database_id)`
Checks: `kind = 'table'`

## `entity_relations`

The cross-entity graph: what mentions what, what relates to what, what blocks what.

| Column         | Type                   | Null | Default | FK                        | Why it exists                                               |
| -------------- | ---------------------- | ---- | ------- | ------------------------- | ----------------------------------------------------------- |
| `id`           | text                   | no   | —       | —                         | primary key                                                 |
| `workspace_id` | text                   | no   | —       | `workspaces.id` (cascade) | tenant scope; all graph reads are workspace-wide            |
| `source_type`  | `relation_entity_type` | no   | —       | —                         | what kind of thing the edge starts at                       |
| `source_id`    | text                   | no   | —       | —                         | its id; polymorphic, so no foreign key is possible          |
| `target_type`  | `relation_entity_type` | no   | —       | —                         | what kind of thing it points to                             |
| `target_id`    | text                   | no   | —       | —                         | its id                                                      |
| `kind`         | `relation_kind`        | no   | —       | —                         | reference, plain relation, or dependency                    |
| `origin`       | `relation_origin`      | no   | —       | —                         | whether it came from a mention in text or was added by hand |
| `created_at`   | timestamptz            | no   | now()   | —                         | when the edge appeared                                      |

Indexes: `unique(workspace_id, source_type, source_id, target_type, target_id, kind)` — one edge per pair and kind ·
`index(workspace_id, target_type, target_id)` — backlinks ·
`index(workspace_id, source_type, source_id)` — outgoing links
Checks: `references` ⇔ `mention` · `related_to`/`depends_on` ⇔ `explicit` ·
`related_to` stored in `(type, id)` order so A↔B is one row, not two

---

# Calendar

## `calendar_events`

Calendar entries, including ones synced from Google and single-occurrence overrides.

| Column                  | Type                   | Null | Default | FK                             | Why it exists                                                                                                   |
| ----------------------- | ---------------------- | ---- | ------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `id`                    | text                   | no   | —       | —                              | primary key                                                                                                     |
| `workspace_id`          | text                   | no   | —       | `workspaces.id` (cascade)      | tenant scope for range queries                                                                                  |
| `space_id`              | text                   | yes  | —       | `spaces.id` (set null)         | colours the event and filters the calendar; null = not space-bound                                              |
| `series_event_id`       | text                   | yes  | —       | `calendar_events.id` (cascade) | points at the parent event when this row overrides one occurrence                                               |
| `title`                 | text                   | no   | —       | —                              | what shows on the calendar                                                                                      |
| `start_at`              | timestamptz            | no   | —       | —                              | when it begins                                                                                                  |
| `end_at`                | timestamptz            | no   | —       | —                              | when it ends                                                                                                    |
| `all_day`               | boolean                | no   | `false` | —                              | render as a day banner instead of a timed block                                                                 |
| `time_zone`             | text                   | no   | —       | —                              | the zone the user entered it in, needed to repeat it correctly                                                  |
| `recurrence`            | jsonb `TaskRecurrence` | yes  | —       | —                              | Todex-side repeat rule                                                                                          |
| `raw_rrule`             | text                   | yes  | —       | —                              | the original Google RRULE, kept so a sync round-trip loses nothing                                              |
| `description`           | text                   | no   | `''`    | —                              | event notes                                                                                                     |
| `participants`          | jsonb `string[]`       | no   | `[]`    | —                              | guest emails, for display and Google push                                                                       |
| `rsvp_status`           | `calendar_rsvp_status` | yes  | —       | —                              | your answer when you were invited; null = not an invitation                                                     |
| `google_event_id`       | text                   | yes  | —       | —                              | the remote identity, so sync updates instead of duplicating                                                     |
| `google_etag`           | text                   | yes  | —       | —                              | remote version, to detect a change without re-reading everything                                                |
| `google_updated_at`     | timestamptz            | yes  | —       | —                              | remote modification time, used to resolve which side is newer                                                   |
| `organizer_self`        | boolean                | no   | `true`  | —                              | whether you own the event: owners push full edits, guests push only an RSVP                                     |
| `original_start_at`     | timestamptz            | yes  | —       | —                              | the occurrence's planned start before it was moved, used to address it in Google                                |
| `autoscale_mode`        | `autoscale_mode`       | yes  | —       | —                              | how far autoscale may move or resize it; null = inherit (the series' mode for an exception, Flexible otherwise) |
| `buffer_before_minutes` | integer                | no   | `0`     | —                              | travel time before the event: it moves with the block and counts toward no Space                                |
| `buffer_after_minutes`  | integer                | no   | `0`     | —                              | travel time after it, same rule                                                                                 |
| `meeting_url`           | text                   | yes  | —       | —                              | the conference link read from Google, so a block can be joined from Todex                                       |
| `cancelled`             | boolean                | no   | `false` | —                              | keeps a cancelled event so the cancellation is not re-synced as new                                             |
| `created_at`            | timestamptz            | no   | now()   | —                              | creation time                                                                                                   |
| `updated_at`            | timestamptz            | no   | now()   | —                              | last local edit                                                                                                 |

Indexes: `index(workspace_id, space_id, start_at)` — calendar range queries ·
`index(workspace_id, start_at)` — a range with no space filter ·
`index(series_event_id)` — an event's overrides ·
`unique(workspace_id, google_event_id) where google_event_id is not null` — sync cannot duplicate a remote event

## `calendar_event_templates`

Reusable event shapes, so a recurring kind of block can be dropped on the calendar in one click.

| Column             | Type             | Null | Default | FK                        | Why it exists                       |
| ------------------ | ---------------- | ---- | ------- | ------------------------- | ----------------------------------- |
| `id`               | text             | no   | —       | —                         | primary key                         |
| `workspace_id`     | text             | no   | —       | `workspaces.id` (cascade) | tenant scope                        |
| `space_id`         | text             | yes  | —       | `spaces.id` (set null)    | pre-fills the space, and its colour |
| `title`            | text             | no   | —       | —                         | default event title                 |
| `duration_minutes` | integer          | no   | —       | —                         | how long the created block is       |
| `description`      | text             | no   | `''`    | —                         | default notes                       |
| `position`         | double precision | no   | `0`     | —                         | order in the template picker        |
| `created_at`       | timestamptz      | no   | now()   | —                         | creation time                       |
| `updated_at`       | timestamptz      | no   | now()   | —                         | last edit                           |

## `calendar_event_tasks`

Which tasks an event is about. A join table rather than an array of ids on the event, so a deleted
task leaves nothing behind.

| Column     | Type    | Null | Default | FK                             | Why it exists                                |
| ---------- | ------- | ---- | ------- | ------------------------------ | -------------------------------------------- |
| `event_id` | text    | no   | —       | `calendar_events.id` (cascade) | the event; part of the primary key           |
| `task_id`  | text    | no   | —       | `tasks.id` (cascade)           | the task; part of the primary key            |
| `position` | integer | no   | `0`     | —                              | keeps the order the client sent the scope in |

Indexes: primary key `(event_id, task_id)` — a task is in a scope once ·
`index(task_id)` — the events a task is scheduled in

## `calendar_event_template_tasks`

The same join for a template's task scope.

| Column        | Type    | Null | Default | FK                                      | Why it exists                      |
| ------------- | ------- | ---- | ------- | --------------------------------------- | ---------------------------------- |
| `template_id` | text    | no   | —       | `calendar_event_templates.id` (cascade) | the template; part of the key      |
| `task_id`     | text    | no   | —       | `tasks.id` (cascade)                    | the task; part of the key          |
| `position`    | integer | no   | `0`     | —                                       | order in the created block's scope |

Indexes: primary key `(template_id, task_id)` · `index(task_id)`

## `google_calendar_integrations`

One user's Google Calendar connection and sync state.

| Column         | Type        | Null | Default     | FK                   | Why it exists                                                       |
| -------------- | ----------- | ---- | ----------- | -------------------- | ------------------------------------------------------------------- |
| `user_id`      | text        | no   | —           | `users.id` (cascade) | primary key: the connection belongs to the person who authorized it |
| `enabled`      | boolean     | no   | `false`     | —                    | lets the user pause syncing without disconnecting                   |
| `calendar_id`  | text        | no   | `'primary'` | —                    | which of their Google calendars to sync                             |
| `sync_token`   | text        | yes  | —           | —                    | Google's cursor, so each sync fetches only what changed             |
| `last_sync_at` | timestamptz | yes  | —           | —                    | shown in settings and used to schedule the next run                 |
| `last_error`   | text        | yes  | —           | —                    | surfaces a broken connection instead of failing silently            |
| `created_at`   | timestamptz | no   | now()       | —                    | when it was connected                                               |
| `updated_at`   | timestamptz | no   | now()       | —                    | last state change                                                   |

---

# Autoscale

Planned time per Space, the day's boundaries, and what a rescale did. The engine itself is a pure
function in `autoscale/autoscale-engine.ts`; these tables are its inputs and its undo record.

## `time_allocations`

How many minutes a Space is planned for on each weekday, with the floor and cap a rescale may
move it between.

| Column         | Type     | Null | Default | FK                        | Why it exists                                          |
| -------------- | -------- | ---- | ------- | ------------------------- | ------------------------------------------------------ |
| `id`           | text     | no   | —       | —                         | primary key                                            |
| `workspace_id` | text     | no   | —       | `workspaces.id` (cascade) | tenant scope for the whole distribution                |
| `space_id`     | text     | no   | —       | `spaces.id` (cascade)     | the Space the minutes belong to                        |
| `weekday`      | smallint | no   | —       | —                         | 0 = Sunday … 6 = Saturday; a week's plan is seven rows |
| `minutes`      | integer  | no   | —       | —                         | the target: what the day is planned to give this Space |
| `min_minutes`  | integer  | no   | —       | —                         | the floor a cut may not pass                           |
| `max_minutes`  | integer  | no   | —       | —                         | the cap a P1 extension may not pass                    |

Indexes: `unique(space_id, weekday)` — one plan per Space per weekday ·
`index(workspace_id)`
Checks: `weekday between 0 and 6` ·
`0 <= min_minutes <= minutes <= max_minutes <= 1440` — the three numbers can only be read one way

## `day_bounds`

When the day starts and ends, per weekday, in minutes from local midnight.

| Column                  | Type     | Null | Default | FK                              | Why it exists                                                       |
| ----------------------- | -------- | ---- | ------- | ------------------------------- | ------------------------------------------------------------------- |
| `workspace_id`          | text     | no   | —       | `workspaces.id` (cascade)       | part of the primary key                                             |
| `weekday`               | smallint | no   | —       | —                               | part of the primary key: 0 = Sunday … 6 = Saturday                  |
| `default_start_minute`  | integer  | no   | —       | —                               | when the day opens, so a rescale knows where it may put work        |
| `default_end_minute`    | integer  | no   | —       | —                               | when it closes; may pass 1440 for a day that ends after midnight    |
| `start_anchor_event_id` | text     | yes  | —       | `calendar_events.id` (set null) | a repeating event (Wake Up) whose occurrence sets the start instead |
| `end_anchor_event_id`   | text     | yes  | —       | `calendar_events.id` (set null) | the same for the end of the day                                     |

Indexes: primary key `(workspace_id, weekday)`
Checks: `weekday between 0 and 6` ·
`0 <= default_start_minute < default_end_minute <= 1800`

## `day_overrides`

One date's own start and end when they differ from the weekday default — and the undo record of
the last rescale applied on that date.

| Column         | Type        | Null | Default | FK                        | Why it exists                                                                                             |
| -------------- | ----------- | ---- | ------- | ------------------------- | --------------------------------------------------------------------------------------------------------- |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | part of the primary key                                                                                   |
| `date`         | date        | no   | —       | —                         | part of the primary key: the local day being overridden                                                   |
| `start_minute` | integer     | no   | —       | —                         | today's start, e.g. after a late wake-up                                                                  |
| `end_minute`   | integer     | no   | —       | —                         | today's end; may pass 1440                                                                                |
| `applied_diff` | jsonb       | yes  | —       | —                         | the event rows as they were before the last apply, plus the ids it created, so Undo restores them exactly |
| `applied_at`   | timestamptz | no   | —       | —                         | when that apply happened; null together with `applied_diff` once undone                                   |

Indexes: primary key `(workspace_id, date)`
Checks: `0 <= start_minute < end_minute <= 1800` ·
`(applied_diff is null) = (applied_at is null)` — an undo record always has its time

## `autoscale_pieces`

A one-off event that a rescale split off another block, so undo and the next rescale can find it.

| Column            | Type | Null | Default | FK                             | Why it exists                                                                    |
| ----------------- | ---- | ---- | ------- | ------------------------------ | -------------------------------------------------------------------------------- |
| `event_id`        | text | no   | —       | `calendar_events.id` (cascade) | primary key: the piece itself                                                    |
| `workspace_id`    | text | no   | —       | `workspaces.id` (cascade)      | tenant scope                                                                     |
| `source_event_id` | text | no   | —       | `calendar_events.id` (cascade) | the block it was cut from; the cascade drops this bookkeeping row, not the piece |
| `date`            | date | no   | —       | —                              | the local day the rescale was for                                                |

Indexes: `index(workspace_id, date)` — the pieces of one rescaled day ·
`index(source_event_id)` — the pieces cut from one block

## `autoscale_locks`

A range of dates on which a repeating event's occurrences may not be moved.

| Column         | Type        | Null | Default | FK                             | Why it exists                                       |
| -------------- | ----------- | ---- | ------- | ------------------------------ | --------------------------------------------------- |
| `id`           | text        | no   | —       | —                              | primary key                                         |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade)      | tenant scope                                        |
| `event_id`     | text        | no   | —       | `calendar_events.id` (cascade) | the series being locked                             |
| `from_date`    | date        | no   | —       | —                              | first locked local date (one date = one occurrence) |
| `until_date`   | date        | yes  | —       | —                              | last locked date; null = open-ended                 |
| `created_at`   | timestamptz | no   | now()   | —                              | when the lock was set                               |

Indexes: `index(workspace_id)`, `index(event_id)` — the locks covering one event
Checks: `until_date is null or until_date >= from_date`

# Execution

## `execution_sessions`

A stretch of actual work: what you did, when, and for how long.

| Column             | Type                      | Null | Default   | FK                        | Why it exists                                                                                                                              |
| ------------------ | ------------------------- | ---- | --------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`               | text                      | no   | —         | —                         | primary key                                                                                                                                |
| `workspace_id`     | text                      | no   | —         | `workspaces.id` (cascade) | tenant scope for activity reports                                                                                                          |
| `space_id`         | text                      | no   | —         | `spaces.id` (restrict)    | which space the time is charged to; restrict protects history                                                                              |
| `title`            | text                      | no   | —         | —                         | the session's label; the API derives one from the space and the local start time when you give none, so every client shows the same string |
| `started_at`       | timestamptz               | no   | —         | —                         | when work began; the calendar's Actual lane uses it                                                                                        |
| `ended_at`         | timestamptz               | yes  | —         | —                         | when it finished; null marks the one open session                                                                                          |
| `duration_seconds` | integer                   | yes  | —         | —                         | total seconds, stored so reports do not re-add intervals                                                                                   |
| `executor_type`    | `execution_executor_type` | no   | `'human'` | —                         | separates your own time from an agent's                                                                                                    |
| `created_at`       | timestamptz               | no   | now()     | —                         | creation time                                                                                                                              |
| `updated_at`       | timestamptz               | no   | now()     | —                         | last change                                                                                                                                |

Indexes: `unique(workspace_id) where ended_at is null` — only one session can be running ·
`index(workspace_id, started_at)`, `index(workspace_id, space_id, started_at)` — activity ranges
Checks: `length(title)`

## `execution_session_tasks`

Which tasks a session covered, in what order, and the clock for each.

| Column       | Type                        | Null | Default | FK                                | Why it exists                                                    |
| ------------ | --------------------------- | ---- | ------- | --------------------------------- | ---------------------------------------------------------------- |
| `id`         | text                        | no   | —       | —                                 | primary key                                                      |
| `session_id` | text                        | no   | —       | `execution_sessions.id` (cascade) | the session the task was worked in                               |
| `task_id`    | text                        | no   | —       | `tasks.id` (cascade)              | the task worked on                                               |
| `position`   | integer                     | no   | `0`     | —                                 | the order you moved through the tasks                            |
| `active`     | boolean                     | no   | `true`  | —                                 | false when dropped from the running session but kept for history |
| `intervals`  | jsonb `ExecutionInterval[]` | no   | `[]`    | —                                 | start/stop pairs; the raw time that becomes a task's actual time |

Indexes: `unique(session_id, task_id)` — a task appears once per session · `index(task_id)` — a task's total time

## `execution_queue`

What you plan to execute next, ordered, outside any session.

| Column         | Type        | Null | Default | FK                        | Why it exists           |
| -------------- | ----------- | ---- | ------- | ------------------------- | ----------------------- |
| `id`           | text        | no   | —       | —                         | primary key             |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | one queue per workspace |
| `task_id`      | text        | no   | —       | `tasks.id` (cascade)      | the queued task         |
| `position`     | integer     | no   | `0`     | —                         | queue order             |
| `created_at`   | timestamptz | no   | now()   | —                         | when it was queued      |

Indexes: `unique(workspace_id, task_id)` — no duplicates in the queue · `index(workspace_id, position)` — read it in order

## `execution_current`

The one task you are focused on right now.

| Column         | Type        | Null | Default | FK                        | Why it exists                                                   |
| -------------- | ----------- | ---- | ------- | ------------------------- | --------------------------------------------------------------- |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | primary key: one focused task per workspace                     |
| `task_id`      | text        | yes  | —       | `tasks.id` (set null)     | the focused task; null when nothing is, and after it is deleted |
| `updated_at`   | timestamptz | no   | now()   | —                         | when focus last changed                                         |

## `task_agent_reports`

An **outside AI agent's report** on a task, written over MCP by `submit_execution_result` and read
back as context on the next agent call. Nothing to do with `execution_sessions`, and no web UI
writes it (audit §11.1-2).

| Column          | Type                  | Null | Default | FK                        | Why it exists                                                                                                                                                                       |
| --------------- | --------------------- | ---- | ------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | text                  | no   | —       | —                         | primary key                                                                                                                                                                         |
| `workspace_id`  | text                  | no   | —       | `workspaces.id` (cascade) | tenant scope                                                                                                                                                                        |
| `task_id`       | text                  | no   | —       | `tasks.id` (cascade)      | the task the result belongs to                                                                                                                                                      |
| `user_id`       | text                  | no   | —       | `users.id` (unset)        | who reported it                                                                                                                                                                     |
| `summary`       | text                  | no   | —       | —                         | what was actually done                                                                                                                                                              |
| `status`        | `agent_report_status` | no   | —       | —                         | how the agent's attempt ended: implemented, blocked or partial — queryable without reading the summary. Distinct from `tasks.outcome`, which is the result you commit to beforehand |
| `artifact_urls` | jsonb `string[]`      | no   | `[]`    | —                         | links to what was produced (PR, doc, deploy)                                                                                                                                        |
| `decisions`     | text                  | no   | `''`    | —                         | choices made while working, so they are not lost                                                                                                                                    |
| `created_at`    | timestamptz           | no   | now()   | —                         | orders several reports on one task                                                                                                                                                  |

Indexes: `index(workspace_id, task_id, created_at)` — a task's results newest first

---

# Agent

## `conversations`

A chat thread with the agent.

| Column         | Type        | Null | Default | FK                        | Why it exists                                       |
| -------------- | ----------- | ---- | ------- | ------------------------- | --------------------------------------------------- |
| `id`           | text        | no   | —       | —                         | primary key                                         |
| `workspace_id` | text        | no   | —       | `workspaces.id` (cascade) | which workspace's data the thread may touch         |
| `user_id`      | text        | no   | —       | `users.id` (unset)        | whose conversation it is                            |
| `title`        | text        | yes  | —       | —                         | auto-named from the first messages; null until then |
| `created_at`   | timestamptz | no   | now()   | —                         | creation time                                       |
| `updated_at`   | timestamptz | no   | now()   | —                         | last message, for sorting the thread list           |

## `jobs`

One agent request: the unit that is queued, retried and confirmed.

| Column                  | Type                      | Null | Default     | FK                           | Why it exists                                                                     |
| ----------------------- | ------------------------- | ---- | ----------- | ---------------------------- | --------------------------------------------------------------------------------- |
| `id`                    | text                      | no   | —           | —                            | primary key                                                                       |
| `conversation_id`       | text                      | no   | —           | `conversations.id` (cascade) | the thread the request belongs to                                                 |
| `workspace_id`          | text                      | no   | —           | `workspaces.id` (cascade)    | tenant scope enforced on every tool call                                          |
| `user_id`               | text                      | no   | —           | `users.id` (unset)           | who asked, and whose permissions apply                                            |
| `user_message_id`       | text                      | no   | —           | —                            | the message that triggered the job, so the job stores no prompt text              |
| `status`                | `agent_job_status`        | no   | —           | —                            | drives the UI and the worker: pending → running → done, or awaiting confirmation  |
| `mode`                  | `agent_mode`              | no   | `'execute'` | —                            | whether the agent may act or only answer                                          |
| `focal_task_id`         | text                      | yes  | —           | `tasks.id` (set null)        | the task the message was sent about, so the agent has a subject                   |
| `focal_doc_id`          | text                      | yes  | —           | `docs.id` (set null)         | or the doc it was sent about. Both null is a general chat, and at most one is set |
| `web_research`          | boolean                   | no   | `false`     | —                            | whether the user allowed web lookups for this request                             |
| `web_search_capability` | `web_search_capability`   | no   | `'none'`    | —                            | how search was available for this run: native, tool, or not at all                |
| `idempotency_key`       | text                      | no   | —           | —                            | a resend creates no second job                                                    |
| `pending_tool_calls`    | jsonb `PendingToolCall[]` | yes  | —           | —                            | the calls held while waiting for your approval                                    |
| `confirmation_decision` | `confirmation_decision`   | yes  | —           | —                            | your answer: approved or rejected                                                 |
| `error_code`            | text                      | yes  | —           | —                            | machine-readable failure, so the UI can explain it                                |
| `error_message`         | text                      | yes  | —           | —                            | human-readable failure detail                                                     |
| `started_at`            | timestamptz               | yes  | —           | —                            | when the worker picked it up                                                      |
| `finished_at`           | timestamptz               | yes  | —           | —                            | when it ended; with `started_at` gives wall time                                  |
| `created_at`            | timestamptz               | no   | now()       | —                            | when it was requested                                                             |
| `updated_at`            | timestamptz               | no   | now()       | —                            | last status change                                                                |

Indexes: `unique(conversation_id, idempotency_key)` — a retry cannot double-run ·
`index(focal_task_id)`, `index(focal_doc_id)` — the jobs about one task or doc
Checks: `num_nonnulls(focal_task_id, focal_doc_id) <= 1` — a job is about one thing at most

## `agent_runs`

One attempt at a job. A retry adds a row, so usage and limits are per attempt.

| Column                     | Type               | Null | Default    | FK                  | Why it exists                                                                                    |
| -------------------------- | ------------------ | ---- | ---------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `id`                       | text               | no   | —          | —                   | primary key                                                                                      |
| `job_id`                   | text               | no   | —          | `jobs.id` (cascade) | the request being attempted                                                                      |
| `attempt`                  | integer            | no   | —          | —                   | which try this is                                                                                |
| `status`                   | `agent_run_status` | no   | —          | —                   | whether this attempt is live, done or failed                                                     |
| `model`                    | text               | no   | —          | —                   | which model ran, for cost and quality comparison                                                 |
| `provider`                 | `ai_provider`      | no   | `'ollama'` | —                   | local or hosted, since routing can change per run                                                |
| `web_search_calls`         | integer            | yes  | —          | —                   | how many searches it used, for budget enforcement                                                |
| `estimated_cost_micro_usd` | integer            | yes  | —          | —                   | spend in millionths of a dollar, integer to avoid float drift                                    |
| `outcome_text`             | text               | yes  | —          | —                   | the final assistant answer, kept on the attempt that produced it                                 |
| `prompt_tokens`            | integer            | yes  | —          | —                   | input usage; null when the provider reports none                                                 |
| `completion_tokens`        | integer            | yes  | —          | —                   | output usage                                                                                     |
| `iteration_count`          | integer            | no   | `0`        | —                   | tool loops used, compared against the limit                                                      |
| `max_iterations`           | integer            | no   | —          | —                   | the loop limit in force for this run, recorded so a later config change does not rewrite history |
| `max_duration_ms`          | integer            | no   | —          | —                   | the time limit in force for this run                                                             |
| `max_tokens`               | integer            | no   | —          | —                   | the token limit in force for this run                                                            |
| `error_code`               | text               | yes  | —          | —                   | why this attempt failed                                                                          |
| `error_message`            | text               | yes  | —          | —                   | failure detail                                                                                   |
| `started_at`               | timestamptz        | no   | app        | —                   | attempt start                                                                                    |
| `finished_at`              | timestamptz        | yes  | —          | —                   | attempt end                                                                                      |

Indexes: `unique(job_id, attempt)` — one row per attempt number

## `conversation_messages`

The transcript: user turns, assistant turns and tool results in order.

| Column            | Type                      | Null | Default | FK                           | Why it exists                                                               |
| ----------------- | ------------------------- | ---- | ------- | ---------------------------- | --------------------------------------------------------------------------- |
| `id`              | text                      | no   | —       | —                            | primary key                                                                 |
| `conversation_id` | text                      | no   | —       | `conversations.id` (cascade) | the thread the message belongs to                                           |
| `job_id`          | text                      | yes  | —       | `jobs.id` (set null)         | which request produced it; null for plain user messages                     |
| `agent_run_id`    | text                      | yes  | —       | `agent_runs.id` (set null)   | which attempt produced it, for debugging a retry                            |
| `position`        | integer                   | no   | —       | —                            | the order of the transcript, independent of timestamps                      |
| `role`            | `message_role`            | no   | —       | —                            | user, assistant or tool — decides how it is rendered and replayed           |
| `content`         | text                      | no   | `''`    | —                            | the message text                                                            |
| `tool_calls`      | jsonb                     | yes  | —       | —                            | the calls an assistant turn asked for                                       |
| `tool_call_id`    | text                      | yes  | —       | —                            | on a tool message, which call it answers                                    |
| `citations`       | jsonb `MessageCitation[]` | yes  | —       | —                            | the sources behind an answer, so claims can be checked                      |
| `provider_items`  | jsonb                     | yes  | —       | —                            | the provider's own payload, kept verbatim so a follow-up turn can replay it |
| `created_at`      | timestamptz               | no   | now()   | —                            | wall-clock time of the turn                                                 |

Indexes: `unique(conversation_id, position)` — no two messages claim the same slot

## `agent_tool_executions`

Every tool the agent actually ran, with arguments and result.

| Column         | Type                          | Null | Default | FK                        | Why it exists                                                                 |
| -------------- | ----------------------------- | ---- | ------- | ------------------------- | ----------------------------------------------------------------------------- |
| `id`           | text                          | no   | —       | —                         | primary key                                                                   |
| `job_id`       | text                          | no   | —       | `jobs.id` (cascade)       | the request the call belongs to                                               |
| `agent_run_id` | text                          | no   | —       | `agent_runs.id` (cascade) | the attempt that made it                                                      |
| `tool_call_id` | text                          | no   | —       | —                         | the model's id for the call; makes replay idempotent                          |
| `tool_name`    | text                          | no   | —       | —                         | what was called, for audit and usage stats                                    |
| `arguments`    | jsonb                         | no   | —       | —                         | what it was called with, so an action can be explained afterwards             |
| `status`       | `agent_tool_execution_status` | no   | —       | —                         | reserved or rejected for a web-search attempt, completed or failed for a call |
| `result`       | jsonb                         | no   | —       | —                         | what it returned, fed back into the next model turn                           |
| `created_at`   | timestamptz                   | no   | now()   | —                         | call order                                                                    |

Indexes: `unique(job_id, tool_call_id)` — a retry cannot run the same call twice

## `agent_documents`

The index entry for something the agent can search: one doc or one task.

| Column         | Type                | Null | Default | FK                        | Why it exists                                           |
| -------------- | ------------------- | ---- | ------- | ------------------------- | ------------------------------------------------------- |
| `id`           | text                | no   | —       | —                         | primary key, referenced by the chunks                   |
| `workspace_id` | text                | no   | —       | `workspaces.id` (cascade) | keeps retrieval inside one tenant                       |
| `source_type`  | `agent_source_type` | no   | —       | —                         | whether it indexes a doc or a task                      |
| `doc_id`       | text                | yes  | —       | `docs.id` (cascade)       | the indexed doc; deleting it takes the chunks with it   |
| `task_id`      | text                | yes  | —       | `tasks.id` (cascade)      | or the indexed task, same cascade                       |
| `title`        | text                | no   | —       | —                         | shown with a retrieved chunk without loading the source |

Indexes: `unique(workspace_id, doc_id) where doc_id is not null` and
`unique(workspace_id, task_id) where task_id is not null` — one index entry per source
Checks: `source_type` agrees with whichever id is set

## `agent_chunks`

The searchable pieces of an indexed document and their embeddings.

| Column        | Type          | Null | Default | FK                             | Why it exists                                      |
| ------------- | ------------- | ---- | ------- | ------------------------------ | -------------------------------------------------- |
| `id`          | text          | no   | —       | —                              | primary key                                        |
| `document_id` | text          | no   | —       | `agent_documents.id` (cascade) | the source being chunked                           |
| `position`    | integer       | no   | —       | —                              | chunk order, so neighbouring text can be re-joined |
| `content`     | text          | no   | —       | —                              | the chunk text handed to the model                 |
| `embedding`   | `vector(768)` | no   | —       | —                              | the vector that makes semantic search possible     |

Indexes: `unique(document_id, position)` — re-indexing replaces rather than duplicates ·
`hnsw(embedding vector_cosine_ops)` — without it every semantic search is a sequential scan

## `agent_tool_allows`

Standing approvals, so the agent stops asking about something you already allowed.

| Column           | Type        | Null | Default | FK                        | Why it exists                                                                  |
| ---------------- | ----------- | ---- | ------- | ------------------------- | ------------------------------------------------------------------------------ |
| `id`             | text        | no   | —       | —                         | primary key                                                                    |
| `workspace_id`   | text        | no   | —       | `workspaces.id` (cascade) | an approval does not leak across workspaces                                    |
| `user_id`        | text        | no   | —       | `users.id` (unset)        | approvals are personal                                                         |
| `tool_name`      | text        | no   | —       | —                         | which tool was allowed                                                         |
| `arguments_json` | text        | no   | —       | —                         | the exact arguments allowed, so "allow once" is not "allow everything"         |
| `arguments_hash` | text        | no   | —       | —                         | sha256 of `arguments_json`; tool arguments are unbounded, a btree entry is not |
| `created_at`     | timestamptz | no   | now()   | —                         | when it was granted                                                            |

Indexes: `unique(workspace_id, user_id, tool_name, arguments_hash)` — one approval per exact request
Checks: `arguments_hash` is 64 hex characters

## `agent_memories`

Durable facts the agent remembers about you across conversations.

| Column            | Type        | Null | Default | FK                            | Why it exists                                                                                        |
| ----------------- | ----------- | ---- | ------- | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| `id`              | text        | no   | —       | —                             | primary key                                                                                          |
| `workspace_id`    | text        | no   | —       | `workspaces.id` (cascade)     | memories stay inside one workspace                                                                   |
| `user_id`         | text        | no   | —       | `users.id` (unset)            | whose memory it is                                                                                   |
| `conversation_id` | text        | yes  | —       | `conversations.id` (set null) | where it was learned, for provenance; survives deletion                                              |
| `content`         | text        | no   | —       | —                             | the remembered fact, injected into later prompts                                                     |
| `content_hash`    | text        | no   | —       | —                             | sha256 of `content`: a btree entry is capped at ~2704 bytes, so uniqueness is enforced on the digest |
| `created_at`      | timestamptz | no   | now()   | —                             | age, used to prefer recent memories                                                                  |

Indexes: `unique(workspace_id, content_hash)` — the same fact is not stored twice, without
indexing unbounded text · `index(workspace_id, created_at)` — fetch the newest memories
Checks: `content_hash` is 64 hex characters · `length(content) <= 2000`

---

# Counters

## `counter_sections`

Your own headings on the Counters page.

| Column         | Type             | Null | Default | FK                        | Why it exists              |
| -------------- | ---------------- | ---- | ------- | ------------------------- | -------------------------- |
| `id`           | text             | no   | —       | —                         | primary key                |
| `workspace_id` | text             | no   | —       | `workspaces.id` (cascade) | tenant scope               |
| `name`         | text             | no   | —       | —                         | heading label              |
| `position`     | double precision | no   | —       | —                         | drag order of the headings |
| `created_at`   | timestamptz      | no   | now()   | —                         | creation time              |
| `updated_at`   | timestamptz      | no   | now()   | —                         | last rename or move        |

Indexes: `index(workspace_id)`

## `counters`

A habit tracker: a repeat schedule plus how many completions a scheduled day needs.

| Column                          | Type                    | Null | Default     | FK                               | Why it exists                                                                  |
| ------------------------------- | ----------------------- | ---- | ----------- | -------------------------------- | ------------------------------------------------------------------------------ |
| `id`                            | text                    | no   | —           | —                                | primary key                                                                    |
| `workspace_id`                  | text                    | no   | —           | `workspaces.id` (cascade)        | tenant scope                                                                   |
| `section_id`                    | text                    | yes  | —           | `counter_sections.id` (set null) | which heading it sits under; deleting a heading keeps the counter              |
| `counts_any_task`               | boolean                 | no   | `false`     | —                                | on: every task finished in a linked space counts; off: only picked ones        |
| `color`                         | text                    | no   | `'#B8A4D1'` | —                                | the counter's own colour on the page; a check keeps it to the Space palette    |
| `name`                          | text                    | no   | —           | —                                | what you are tracking                                                          |
| `schedule`                      | jsonb `CounterSchedule` | no   | —           | —                                | which days are scheduled: every N days, chosen weekdays, or a day of the month |
| `target`                        | integer                 | no   | —           | —                                | completions wanted on each scheduled day                                       |
| `time_zone`                     | text                    | no   | —           | —                                | defines where the day boundary falls, so travel does not break a streak        |
| `anchor_date`                   | date                    | no   | —           | —                                | the day the schedule counts intervals from                                     |
| `show_in_today`                 | boolean                 | no   | `true`      | —                                | whether it appears in Today and Tomorrow                                       |
| `position`                      | double precision        | no   | `0`         | —                                | drag order within the page and its section                                     |
| `status`                        | `counter_status`        | no   | `'active'`  | —                                | archived counters stop being tracked but keep their history                    |
| `closed_through`                | date                    | no   | —           | —                                | the last day already settled, so closing never double-counts or skips a day    |
| `pending_change`                | jsonb `CounterRule`     | yes  | —           | —                                | a schedule or target change that waits, so today's record stays intact         |
| `pending_change_effective_date` | date                    | yes  | —           | —                                | the local date that change starts on, stored instead of assumed to be tomorrow |
| `archived_at`                   | timestamptz             | yes  | —           | —                                | when it was archived, so history can say for how long                          |
| `created_at`                    | timestamptz             | no   | now()       | —                                | creation time                                                                  |
| `updated_at`                    | timestamptz             | no   | now()       | —                                | last edit                                                                      |

Indexes: `index(workspace_id, status)` — list active counters · `index(section_id)` — group by heading
Checks: `target > 0` · `color` is one of the Space palette ·
`(pending_change is null) = (pending_change_effective_date is null)` — a waiting change always has a start date ·
`(status = 'archived') = (archived_at is not null)` · `length()` on `name` and `time_zone`

## `counter_spaces`

Which spaces' task completions a counter is allowed to count.

| Column       | Type        | Null | Default | FK                      | Why it exists                                         |
| ------------ | ----------- | ---- | ------- | ----------------------- | ----------------------------------------------------- |
| `counter_id` | text        | no   | —       | `counters.id` (cascade) | part of the primary key                               |
| `space_id`   | text        | no   | —       | `spaces.id` (cascade)   | the linked space; tasks may be picked only from these |
| `created_at` | timestamptz | no   | now()   | —                       | when the space was linked                             |

Indexes: `primary key(counter_id, space_id)` — one link per pair · `index(space_id)` — counters affected by a space

## `counter_links`

The specific tasks or repeats whose completion feeds a counter.

| Column       | Type        | Null | Default | FK                      | Why it exists                                                                      |
| ------------ | ----------- | ---- | ------- | ----------------------- | ---------------------------------------------------------------------------------- |
| `id`         | text        | no   | —       | —                       | primary key                                                                        |
| `counter_id` | text        | no   | —       | `counters.id` (cascade) | the counter being fed                                                              |
| `task_id`    | text        | yes  | —       | `tasks.id` (cascade)    | a single picked task                                                               |
| `series_id`  | text        | yes  | —       | —                       | a repeat, so every future occurrence counts; no FK so the link survives the series |
| `created_at` | timestamptz | no   | now()   | —                       | when it was picked                                                                 |

Indexes: `unique(counter_id, task_id)`, `unique(counter_id, series_id)` — no duplicate picks ·
`index(task_id)`, `index(series_id)` — find counters to update when a task completes
Checks: `num_nonnulls(task_id, series_id) = 1` — a link points at exactly one thing

## `counter_occurrences`

Each individual mark: one completion, skip or failure on a day.

| Column        | Type                        | Null | Default | FK                      | Why it exists                                                         |
| ------------- | --------------------------- | ---- | ------- | ----------------------- | --------------------------------------------------------------------- |
| `id`          | text                        | no   | —       | —                       | primary key                                                           |
| `counter_id`  | text                        | no   | —       | `counters.id` (cascade) | the counter marked                                                    |
| `local_date`  | date                        | no   | —       | —                       | the day in the counter's own time zone, not a server day              |
| `status`      | `counter_occurrence_status` | no   | —       | —                       | completed, skipped or failed                                          |
| `skip_reason` | text                        | yes  | —       | —                       | why it was skipped; required for a skip so excuses are explicit       |
| `source`      | `counter_occurrence_source` | no   | —       | —                       | whether you clicked it, a task completion produced it, or closing did |
| `task_id`     | text                        | yes  | —       | `tasks.id` (set null)   | the task that triggered it; kept as a mark after the task is gone     |
| `created_at`  | timestamptz                 | no   | now()   | —                       | when the mark was made                                                |

Indexes: `unique(counter_id, task_id) where task_id is not null` — one task counts once ·
`index(counter_id, local_date)` — the day strip · `index(task_id)` — react to a task change
Checks: `status = 'skipped'` ⇔ `skip_reason is not null`

## `counter_days`

The settled verdict for one day, rolled up once and then never recomputed.

| Column       | Type                  | Null | Default | FK                      | Why it exists                                                              |
| ------------ | --------------------- | ---- | ------- | ----------------------- | -------------------------------------------------------------------------- |
| `id`         | text                  | no   | —       | —                       | primary key                                                                |
| `counter_id` | text                  | no   | —       | `counters.id` (cascade) | the counter the day belongs to                                             |
| `local_date` | date                  | no   | —       | —                       | which day was closed                                                       |
| `required`   | boolean               | no   | `true`  | —                       | false for days you marked by choice, which never get a default fail        |
| `target`     | integer               | no   | —       | —                       | the target that applied that day, so a later change cannot rewrite history |
| `completed`  | integer               | no   | —       | —                       | completions counted, for streaks and stats without rescanning marks        |
| `skipped`    | integer               | no   | —       | —                       | skips counted                                                              |
| `failed`     | integer               | no   | —       | —                       | failures counted                                                           |
| `outcome`    | `counter_day_outcome` | no   | —       | —                       | the day's verdict: met, excused or failed — what the streak reads          |
| `created_at` | timestamptz           | no   | now()   | —                       | when the day was closed                                                    |

Indexes: `unique(counter_id, local_date)` — a day is closed once

---

# Better Auth (`auth-schema.ts`)

These tables are owned by the Better Auth library; the purposes below are what it uses them for.
Change them only when the library's schema changes.

## `users`

| Column           | Type        | Null | Default | Why it exists                                         |
| ---------------- | ----------- | ---- | ------- | ----------------------------------------------------- |
| `id`             | text        | no   | —       | primary key; the identity every other table points to |
| `name`           | text        | no   | —       | display name in the UI                                |
| `email`          | text        | no   | —       | login identity; unique                                |
| `email_verified` | boolean     | no   | `false` | whether the address was confirmed                     |
| `image`          | text        | yes  | —       | avatar URL from the provider                          |
| `created_at`     | timestamptz | no   | now()   | signup time                                           |
| `updated_at`     | timestamptz | no   | now()   | last profile change                                   |

## `sessions`

| Column       | Type        | Null | Default | FK                   | Why it exists                                |
| ------------ | ----------- | ---- | ------- | -------------------- | -------------------------------------------- |
| `id`         | text        | no   | —       | —                    | primary key                                  |
| `expires_at` | timestamptz | no   | —       | —                    | when the login stops working                 |
| `token`      | text        | no   | —       | —                    | the cookie value that identifies the session |
| `created_at` | timestamptz | no   | —       | —                    | when the user signed in                      |
| `updated_at` | timestamptz | no   | —       | —                    | last refresh                                 |
| `ip_address` | text        | yes  | —       | —                    | where the session was created, for audit     |
| `user_agent` | text        | yes  | —       | —                    | which device or browser it belongs to        |
| `user_id`    | text        | no   | —       | `users.id` (cascade) | whose session it is                          |

## `accounts`

| Column                     | Type        | Null | Default | FK                   | Why it exists                                                       |
| -------------------------- | ----------- | ---- | ------- | -------------------- | ------------------------------------------------------------------- |
| `id`                       | text        | no   | —       | —                    | primary key                                                         |
| `account_id`               | text        | no   | —       | —                    | the user's id at the provider                                       |
| `provider_id`              | text        | no   | —       | —                    | which provider this login is (e.g. google)                          |
| `user_id`                  | text        | no   | —       | `users.id` (cascade) | the Todex user the login belongs to                                 |
| `access_token`             | text        | yes  | —       | —                    | calls provider APIs — this is what Google Calendar sync uses        |
| `refresh_token`            | text        | yes  | —       | —                    | renews access without asking the user again                         |
| `id_token`                 | text        | yes  | —       | —                    | the identity proof from sign-in                                     |
| `access_token_expires_at`  | timestamptz | yes  | —       | —                    | when to refresh                                                     |
| `refresh_token_expires_at` | timestamptz | yes  | —       | —                    | when re-consent becomes necessary                                   |
| `scope`                    | text        | yes  | —       | —                    | which permissions were granted, so the app can check before syncing |
| `password`                 | text        | yes  | —       | —                    | hash for email/password logins; null for OAuth                      |
| `created_at`               | timestamptz | no   | —       | —                    | when the provider was linked                                        |
| `updated_at`               | timestamptz | no   | —       | —                    | last token refresh                                                  |

## `verifications`

| Column       | Type        | Null | Default | Why it exists                                |
| ------------ | ----------- | ---- | ------- | -------------------------------------------- |
| `id`         | text        | no   | —       | primary key                                  |
| `identifier` | text        | no   | —       | what is being verified (an email, a request) |
| `value`      | text        | no   | —       | the token or code to match                   |
| `expires_at` | timestamptz | no   | —       | makes the token short-lived                  |
| `created_at` | timestamptz | yes  | app     | when it was issued                           |
| `updated_at` | timestamptz | yes  | app     | last change                                  |

## OAuth provider and API keys

Better Auth's own tables, regenerated with its OAuth-provider and API-key plugins. Todex reads
only `apikeys` (for MCP tokens) and never writes the rest, so they are listed here at table level
rather than column by column; `apps/todex-api/src/db/auth-schema.ts` is the source.

| Table                     | What Better Auth uses it for                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `oauth_clients`           | a registered client (the MCP server's callers), its redirect URIs and auth method        |
| `oauth_resources`         | a protected resource and its token lifetimes and signing settings                        |
| `oauth_access_tokens`     | issued access tokens, their scopes, resources and revocation                             |
| `oauth_refresh_tokens`    | refresh tokens, their rotation and replay window                                         |
| `oauth_consents`          | what a user agreed to give a client                                                      |
| `oauth_client_resources`  | which resources a client may ask for                                                     |
| `oauth_client_assertions` | one-time client assertions, by expiry                                                    |
| `jwks`                    | the signing keys tokens are issued with                                                  |
| `apikeys`                 | personal access tokens, including the MCP ones: prefix, hash, rate limit and permissions |

Only one of these is part of a Todex flow: an MCP call arrives with an `apikeys` row's token, and
`mcp-auth.ts` resolves it to a user before any workspace query runs.
