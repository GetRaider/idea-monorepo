# Redesign 2 — Execution: Tech Spec

PRD: none (the user asked for specs and implementation of all remaining Redesign 2 areas on 2026-12-22, without a separate approval of each draft) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html), referenced by function and CSS class; the later definition wins | System Design: none, because no service, boundary or datastore is added.
Status: done

## Scope

### Scope In

- **Header:** title, tabs Session / Queue / History, and "Today's capacity" over the full height of title plus tabs.
- **Queue tab:** Suggestions, Queue and Session columns. The queue shows where today's capacity runs out. A session takes tasks of one Space.
- **Session tab:** current task with outcome, criteria, references and notes; clock; "In this session" with time counted per task; adding a queued task to a running session.
- **Focus mode** as in v9 `focusHtml`.
- **Session summary** after Finish: time, done, share of goal, where unfinished tasks go, note.
- **History:** past sessions with their note, still editable and deletable.
- **Top bar pill:** pause / resume on its own button, and the goal-reached state.
- **Goal reached:** toast, optional sound and vibration.

### Scope Out

- AI Agent as executor: shown disabled, "Soon", as in v9.
- Templates in session notes: `redesign-2-knowledge-templates`. "@" works now, because notes use the existing editor.
- Defaults for clock, goal, focus, sound and vibration in Settings: `redesign-2-settings`.
- The Activity page keeps its route and look.

### Feature-level acceptance

- At 1440, 1280 and 1024px the Queue, Session, Focus and summary match v9 `vExecution`, `vSession`, `focusHtml` and the summary dialog, except for Scope Out.
- Existing behavior stays: drag to reorder, shift / ⌘ select, showing done tasks, editing and deleting past sessions, extending a reached goal.

## Approach

**Capacity comes from data that already exists.** The day's total is the sum of today's allocations in `calendar.distribution` for Spaces, tracked time is `execution.activity` for today, and queued time is the sum of queued estimates. Left = total − tracked, never below zero. Without allocations the card shows queued and tracked time and no overflow. While no time is distributed for the day, the total is its plannable hours.

**Execution hours cap the day.** A weekday can have execution hours (`day_bounds.execution_minutes`, set on the Time distribution page). Then the total is the smaller of those and what calendar events leave of the plannable hours. Events count with their travel time and once where they overlap; events with tasks, all-day and declined ones do not count. Without execution hours the total is as above.

**A subtask is queued on its own or shown under its parent, never both.** Queueing a task does not queue its subtasks. "+" on a subtask line makes it a separate row that runs without the parent. While both are open in the queue or a session, only the parent's estimate counts.

**Time is counted per task by intervals, as today.** The API can already stop one task (`release`) but not start one, because `focus` starts every open task or none. A new `track` route opens an interval for one task.

- v9 says time is "split evenly" between checked tasks. Today each checked task gets the full time, and the session counts the union once. That stays, because changing it would alter recorded time. The hint says "Time counts for 2 tasks" without "split evenly".
- v9 starts with only the first task checked. Today all selected tasks start. That stays for the same reason.

**Resume continues the tasks that ran before the pause.** Today it starts every open task, which would undo the choice of tasks. The API takes the tasks whose time stopped last.

**The session screen stops a task's time before closing it.** `PATCH /tasks` rejects closing a task whose time is running (`execution_still_active`). That rule stays.

**Finish ends the session at once, then the summary asks.** As in v9: Skip or Esc loses nothing, because the session is already saved and unfinished tasks are already back in the queue. "Tomorrow" and "Backlog" are then ordinary task updates plus removal from the queue.

- Rejected: passing the choice to `complete`. The execution module would need task scheduling rules that live in `tasks`.

**Notes are one HTML field on the session**, edited with the task description editor. The summary edits the same field.

**One card shell.** `TaskCard` from planning is the v9 `.tbl`; execution reuses it.

## Changes by area

- `packages/api/src/todex/execution.ts`: `notes`.
- `apps/todex-api`: `execution_sessions.notes` in the initial migration; `execution/` gets `track`, `tasks` and notes on `PATCH sessions/:id`.
- `apps/todex-web/src/app/execution/`: `execution-canvas.tsx`, `page.tsx`, `execution-queue-list.tsx`, `execution-suggestions-panel.tsx`, `execution-session-screen.tsx`, `execution-session-list.tsx`, `execution-provider.tsx`; new `execution-capacity.ts` (pure, with tests), `execution-capacity-card.tsx`, `session-setup.tsx`, `session-clock.tsx`, `session-task.tsx`, `session-tasks.tsx`, `session-notes.tsx`, `session-summary.tsx`. `execution-panel.tsx`, `execution-workspace-view.tsx` and `execution-task-details.tsx` are deleted once replaced.
- `apps/todex-web/src/components/shell/session-pill.tsx`.

## Contracts

```ts
// ExecutionSessionSchema gains
notes: z.string(); // HTML, "" when empty

// UpdateExecutionSessionBodySchema gains; allowed on a running session when it is the only change
notes: z.string().max(TEXT_LIMITS.richText).optional(); // the limit task descriptions use

// POST /v1/execution/track   { taskId }  -> ExecutionState
// Opens an interval for one unfinished task of the running session. No-op when it is already open.

// POST /v1/execution/tasks   { taskId }  -> ExecutionState
// Adds a task of the session's Space to the running session, starts its time unless the session is
// paused, and removes it from the queue. 400: other Space, already in the session, or no session.
```

```sql
ALTER TABLE "execution_sessions" ADD COLUMN "notes" text DEFAULT '' NOT NULL;
```

```ts
// apps/todex-web/src/app/execution/execution-capacity.ts
dayCapacity({ totalMinutes, trackedMinutes, queuedMinutes }): { left: number; free: number; over: number; percent: number | null };
/** Index of the first queued task that no longer fits; null when all fit. */
overflowIndex(estimations: number[], leftMinutes: number): number | null;
```

## Risks & unknowns

- The repo has one migration. The column goes into `0000_init.sql` and its snapshot, with no new file, as in `redesign-2-shell` (only local databases exist).
- Notes are saved with a debounce while the state query refetches. The editor must not take server text while it has unsaved input.
- Finishing from the pill happens on any page, so the summary must be mounted in the shell, not on the session page.
- The done checkbox goes through the task lifecycle, which may delay the change (existing behavior).

## Slices

### Slice 1: Queue with today's capacity

- Scope: header with the capacity card; the three columns; numbers, checkbox and overflow line in the queue; tasks of other Spaces disabled once one is selected; session setup (executor, clock, goal chips and custom goal, task list, start, clear); filter count on Suggestions.
- Out of scope: the Session tab.
- Depends on: none
- Read first: `page.tsx`, `execution-canvas.tsx`, `execution-panel.tsx` (`ReadyExecutionPanel`), `execution-queue-list.tsx`, `execution-suggestions-panel.tsx`, `execution-suggestions.ts`; `planning/space-header.tsx` (distribution); `planning/task-section.ui.tsx`; v9 `exHead`, `vExecution`, `sfPanel`, `.exh`, `.excap`, `.xgrid`, `.qr`, `.qline`, `.ssum`.
- Acceptance:
  - with 8h allocated, 4h 45m tracked and 4h 30m queued the card says "Overflow by 1h 15m", and the line stands before the first task that does not fit;
  - without allocations there is no overflow;
  - selecting a task disables tasks of other Spaces, by mouse and by keyboard;
  - a custom goal accepts "1h 15m"; an empty one returns to the estimate;
  - reordering by drag and shift-select still work.
- Tests: `execution-capacity.test.ts`: `shows overflow against what is left today`, `finds the first task that does not fit`, `never overflows without a capacity`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 2: Session with notes and time per task

- Scope: migration, `notes`, `track`, `tasks`; the Session tab as in v9 `vSession`; adding queued tasks; notes with autosave; extending a reached goal.
- Out of scope: focus mode, summary.
- Depends on: 1
- Read first: `execution-session-screen.tsx`, `execution-workspace-view.tsx`, `execution-task-details.tsx`, `execution-provider.tsx`, `execution-time.ts`; `apps/todex-api/src/modules/execution/`; `planning/use-task-editor.ts`, `planning/task-criteria.tsx`, `planning/task-references.tsx`; v9 `vSession`, `.cur`, `.tmr`, `.sr`.
- Acceptance:
  - unchecking a task stops only its time, checking it starts only its time;
  - a task of another Space cannot be added to the session;
  - notes survive a reload, a task switch and leaving the page right after typing;
  - marking a task done stops its time and moves to the next open task;
  - `track`, `tasks` and notes cannot touch another workspace's session.
- Tests: `execution.db.test.ts`: `starts time for one task only`, `adds a queued task of the same Space`, `rejects a task of another Space`, `keeps notes on a running session`, `touches only this workspace`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 3: Focus mode, pill and goal reached

- Scope: `focusHtml`; the pill with its own pause button and reached state; toast, sound and vibration when the goal is reached, on and off per device.
- Depends on: 2
- Read first: `execution-focus-view.tsx`, `components/shell/session-pill.tsx`, `execution-provider.tsx`; v9 `focusHtml`, `.focus`, `.sesp`, `chime`, `markReached`.
- Acceptance:
  - Esc leaves focus mode and does not close anything else;
  - the pill pauses without opening its menu;
  - the goal toast appears once per session and goal, also after a reload, and again after extending;
  - sound is off until the user turns it on.
- Tests: `goal-reached.test.ts`: `announces a goal once`, `announces again after extending`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 4: Session summary and history

- Scope: the summary from every Finish button; unfinished tasks to queue, tomorrow or backlog; note; History as a v9 table with note, edit and delete.
- Depends on: 2, 3
- Read first: `execution-session-list.tsx`, `history/page.tsx`, `execution-provider.tsx`, `planning/task-helpers.ts` (`scheduleSlotsFrom`), `planning/task-bulk.ts`; v9 summary dialog, `sumSave`, `vExHistory`, `.sumd`, `.sumg`, `.hrow`.
- Acceptance:
  - Finish from the pill on another page opens the same summary;
  - Skip and Esc leave unfinished tasks in the queue;
  - "Tomorrow" schedules them for tomorrow and removes them from the queue; when one fails, it stays in the queue and is named;
  - with nothing unfinished the move choice is hidden;
  - the note appears in History.
- Tests: `session-summary.test.ts`: `counts time, done and share of goal`, `lists only unfinished tasks`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

## PRD deviations

None; there is no PRD for this feature.
