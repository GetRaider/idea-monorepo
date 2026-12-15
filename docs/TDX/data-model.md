# Todex — Data model

| Field   | Value                                                            |
| ------- | ---------------------------------------------------------------- |
| Status  | Current                                                          |
| Scope   | TDX                                                              |
| Created | 2026-08-31                                                       |
| Rewrote | 2026-12-08, against the live schema (autoscale and knowledge v2) |
| Source  | `apps/todex-api/src/db/schema.ts`, `src/db/auth-schema.ts`       |

Postgres + Drizzle. One transaction per domain write; strong consistency inside it.

This file is the shape of the model and the rules that hold it together. Every table and column,
one per line, is in [schema-reference.md](./schema-reference.md). What to change next, and the
open product questions, are in [data-model-audit.md](./research/data-model-audit.research.md).

## The rules

1. **Tenancy.** Every aggregate root carries `workspace_id` and every query filters on it. Child
   rows reach their tenant through their root (`doc_database_rows` through its database,
   `agent_chunks` through its document, `counter_occurrences` through its counter).
2. **Ids.** `text` primary keys filled with `randomUUID()` in the app, because Better Auth owns
   the user tables and uses text ids.
3. **Human keys.** `tasks.task_key` (`T-n`) and `docs.doc_key` (`D-n`) come from `workspaces`
   counters, allocated with `task_seq = task_seq + 1` inside the insert's transaction.
4. **Time.** Every instant is `timestamptz`. A calendar day is a `date` (`counters.anchor_date`,
   `docs.goal_deadline`). A day boundary is resolved in a named zone: the user's
   (`user_preferences.time_zone`) or the row's own (`counters.time_zone`,
   `calendar_events.time_zone`).
5. **State has a timestamp.** `tasks.completed_at` / `cancelled_at` and `counters.archived_at`
   are kept in step with their status column by a database check, so "what did I finish" is a
   query and not a guess.
6. **Enums are enums.** Every closed set of values is a `pgEnum`, never `text` with a TypeScript
   union over it.
7. **Text is bounded.** Every user-writable text column has `check (length(col) <= n)` with the
   same `n` as its Zod `max()`, from `TEXT_LIMITS` in `@repo/api/todex`.
8. **Units in the name.** `estimation_minutes`, `duration_seconds`, `estimated_cost_micro_usd`,
   `max_duration_ms`.
9. **No polymorphic ids.** A reference to one of several kinds is typed nullable columns plus a
   `check` that at most one is set — `task_references`, `counter_links`, `jobs.focal_*`,
   `agent_documents`. The one exception is `entity_relations`, which is the generic graph; it has
   no foreign keys, so every delete path calls `RelationsService.deleteTouching`.
10. **Optimistic concurrency.** `tasks.version` and `doc_database_rows.version`; the client sends
    the version it read and a stale write is rejected.

## The shape

```
users ── accounts / sessions / apikeys / oauth_*        (Better Auth)
  │
  ├── user_preferences (time_zone, which modules are on)
  │
  └── workspace_members ── workspaces (task_seq, doc_seq)
                               │
        ┌──────────────────────┼───────────────────────────┬─────────────────┐
        │                      │                           │                 │
   space_folders          counter_sections           conversations     calendar_events
        │                      │                           │            └─ calendar_event_tasks ─┐
     spaces                counters                     jobs                                     │
        │                   ├─ counter_spaces           ├─ agent_runs                             │
        ├─ space_sections   ├─ counter_links            ├─ conversation_messages                  │
        ├─ space_progress_stages  ├─ counter_occurrences└─ agent_tool_executions                  │
        ├─ epics            └─ counter_days                                                       │
        ├─ doc_folders ── docs ── doc_tasks ─────────────────────────────────────┐                │
        │                   └─ goal_status / goal_deadline (columns)             │                │
        ├─ doc_databases ── doc_database_properties / _rows / _views             │                │
        │                                                                        │                │
        └─ tasks ──────────────────────────────────────────────────────────────── ┴────────────────┘
             ├─ parent_task_id (self, cascade)
             ├─ task_schedule_slots          planned time
             ├─ task_references              → doc | conversation | url
             ├─ recurring_series ── series_template_versions / series_exceptions
             └─ execution_sessions ── execution_session_tasks     actual time
                  execution_queue / execution_current             what to do next
                  task_agent_reports                              an outside agent's report

entity_relations        the generic graph over task / doc / epic / event / space / doc_folder
agent_documents ── agent_chunks (vector 768, hnsw)    retrieval
agent_memories, agent_tool_allows                     what the agent remembers and may do
```

## Entities, in one line each

| Entity                                              | What it is                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `workspaces`, `workspace_members`                   | the tenant and who may enter it                                                    |
| `user_preferences`                                  | the user's zone and which modules are switched on                                  |
| `space_folders`, `spaces`                           | the sidebar tree; one space is the inbox                                           |
| `space_sections`, `space_progress_stages`           | the bands and the pipeline inside a space                                          |
| `epics`                                             | a grouping of tasks inside a space                                                 |
| `tasks`                                             | the core entity, including generated occurrences of a repeat                       |
| `task_schedule_slots`                               | planned blocks of a task, the Planned lane of the calendar                         |
| `task_references`                                   | a task's typed links to a doc, a conversation or a url                             |
| `task_lifecycle_locks`                              | a done/cancel/delete transition in flight, so two clients cannot race              |
| `recurring_series` + template versions + exceptions | the authoritative repeat rule, its history and its holes                           |
| `docs`                                              | documents and goals; `type` picks the body shape, goal state lives in columns      |
| `doc_folders`, `doc_tasks`                          | where a doc sits, and the goal ↔ task link                                         |
| `doc_databases` + properties / views                | a Notion-style table embedded in a doc; its rows are `docs` rows                   |
| `entity_relations`                                  | mentions and explicit relations between any two entities                           |
| `calendar_events` (+ `calendar_event_tasks`)        | calendar entries, their Google mirror, and which tasks a block is for              |
| `time_allocations`                                  | how many minutes each Space is planned for on each weekday                         |
| `day_bounds`, `day_overrides`                       | when a day starts and ends, and one date's own bounds plus the last rescale's undo |
| `autoscale_pieces`, `autoscale_locks`               | the blocks a rescale split off, and the occurrences it may not move                |
| `calendar_event_templates` (+ `_tasks`)             | reusable block shapes                                                              |
| `google_calendar_integrations`                      | per-user sync state: token, calendar, last error                                   |
| `execution_sessions`, `execution_session_tasks`     | actual work: the clock and what it was spent on                                    |
| `execution_queue`, `execution_current`              | what is queued and what is open right now                                          |
| `task_agent_reports`                                | an outside AI agent's report on a task, over MCP                                   |
| `counter_sections`, `counters`                      | habit tracking: a schedule plus a daily target                                     |
| `counter_spaces`, `counter_links`                   | what feeds a counter: a whole space, or one task or series                         |
| `counter_occurrences`, `counter_days`               | each logged completion, and the settled verdict per day                            |
| `conversations`, `jobs`, `agent_runs`               | the agent: a thread, one request, one attempt                                      |
| `conversation_messages`, `agent_tool_executions`    | the transcript and every tool call actually made                                   |
| `agent_documents`, `agent_chunks`                   | the retrieval index and its embeddings                                             |
| `agent_memories`, `agent_tool_allows`               | durable facts, and standing approvals                                              |
| Better Auth tables                                  | `users`, `sessions`, `accounts`, `verifications`, `oauth_*`, `apikeys`             |

## Invariants worth knowing

- One inbox per workspace, one default section per space, one open execution session per
  workspace, one occurrence per `(series_id, occurrence_key)` — all partial unique indexes.
- A goal's state is a column (`goal_status`, `goal_deadline`) and only a goal may carry it.
- A database row is a doc: `docs.database_id` + `properties` + `position`. Such a doc is never
  also in a folder, and a doc folder cannot be its own parent — both are checks.
- A counter's waiting change carries its own effective date; nothing assumes "tomorrow".
- `recurring_series.generated_through_key` is a watermark moved by compare-and-set against
  `cursor_rule_version`, so two materializer runs cannot double-generate.
- `tasks.origin_series_id` has no foreign key on purpose: an occurrence outlives its series.
- Autoscale reads `time_allocations` and `day_bounds` / `day_overrides`, rescales in 15-minute
  units, and never counts an event's travel buffers toward a Space. A rescale is previewed first,
  and the apply is refused unless the preview's `planHash` still matches the day.
- `day_overrides.applied_diff` is the one place whole rows are stored as jsonb. It is an undo
  payload, not state: it holds `calendar_events` rows as they were, and the service revives their
  instant columns from ISO strings on the way back.
