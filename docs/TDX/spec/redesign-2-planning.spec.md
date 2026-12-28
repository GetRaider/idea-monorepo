# Redesign 2 — Planning: Tech Spec

PRD: none (scope confirmed by the user on 2026-12-22) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html). It is a single-file prototype with no `data-screen` markers, so this spec refers to its functions and CSS classes by name. When a function is defined twice, the later one wins (`kcard`, `oRow`, `qaHtml`). | System Design: none, because no service, boundary or datastore is added.
Status: done

## Scope

### Scope In

- **Space header:** color tile, title, folder, open count, planned time against today's allocation; tabs Planning, Knowledge, Goals, Counters; Board / List and New task.
- **Toolbar:** section tabs with open counts, Schedule, Filter (priority, has due date), Sort (adds Due date and Estimate), Group (list only), removable pills.
- **Cards and rows:** key before the title, Today / Tomorrow chip, due chip only when overdue or within 3 days, lock when blocked, priority and estimate editable in place with Undo.
- **Board:** Done and Cancelled collapse to narrow columns; In Progress has an empty state.
- **Quick add:** has priority, estimate and schedule or due date. It is always visible in Inbox. In To Do and in an epic, a + in the header opens it; Escape, or leaving it empty, closes it.
- **Schedule without a time:** a slot from local midnight to the next local midnight. It sits in the all-day row and goes to Google as an all-day event.
- **Clearing the schedule of a repeating task:** asks "This task only", "This and following tasks" or "Stop repeating" (`scheduleScope` in `UpdateTaskBody`; without it, only this one). Every occurrence that changed is mirrored to Google, and a manual sync removes "[Task]" events whose task has no time left.
- **Setting a repeat on a task without a schedule or due date:** schedules it at 09:00 on the first day, from today, that the repeat runs on.
- **Subtasks unfold everywhere a task is listed:** under rows in the list (inside epics too), on board cards and in the open epic. What is unfolded stays while tasks are opened and closed.
- **Subtasks are edited from their parent:** a new subtask takes the priority, estimate and day of quick add, starting from the priority and estimate of the parent; each subtask line edits its priority, estimate, schedule and due date. A subtask has no checkbox, its status menu completes it. The breadcrumbs of an open subtask include its parent.
- **Upcoming repeats:** Overview → Planning also lists the repeats of that day that are not tasks yet, muted, under their Space. They cannot be dragged, selected or edited; a click opens the series' open task. They become normal cards when that task is done or their time comes.
- **Upcoming repeats in Google:** the next 14 days go out as "[Task]" events, except for a series listed on a repeating event. Every task or series change brings them up to date, and so does a background pull once 15 minutes have passed. When a repeat becomes a task, the task takes over its event. Todex owns their time: one moved or deleted in Google is put back.
- **Bulk bar:** Status, Priority, Move to, Add to queue.
- **Dragging:** the card or row itself follows the pointer and a placeholder of its size opens where it lands. Dragging a selected task takes the whole selection, placed together in board order, one move request per task. "Select" in the right-click menu adds a task to the selection.
- **Keyboard:** J/K move, X select, E rename, Enter open, Esc clear.
- **Inbox:** a "To sort" list with one-click Move to Space. It has no board.
- **⌘K palette:** 780px wide.
- **Task view:** Short panel and Full page as in v9, with dependencies and activity.
- **Two bugs:** ⌘K drops the chosen Schedule; dragging on a sorted board saves a manual position taken from the sorted order.

### Scope Out

- Storage for comments, attachments and history. Their tabs are shown disabled with the tooltip "Coming soon".
- No data exists: "No priority", "No estimate", assignee filter and avatars, "via MCP" badge, Research with AI from a task, references suggested by AI.
- Other Redesign 2 areas: description templates and "@", the look of the Knowledge, Goals and Counters lists, the Space dialog's icon and daily time.
- Page redesign of Today, Tomorrow and Planning home. Today and Tomorrow do get the new cards and rows.
- Features v9 does not draw stay: epics, stages, subtasks on the board, checkboxes, progress, repeat, shift-select, the full context menu, the task pager.

### Feature-level acceptance

- At 1440, 1280 and 1024px the Space board, Space list, Inbox, Short panel and Full page match v9 `vTasks`, `vInbox`, `tpeekHtml` and `vTask`, except for Scope Out.
- View, sort, filters, grouping and collapsed columns survive a reload, per Space.
- A bulk change to 10 tasks applies to all of them, or names the ones that failed.
- Dragging between columns, dropping on an epic, subtasks and existing task and epic links work as before.

## Approach

**One card and one row.** The Space board, list, Inbox, Today and Tomorrow share them. A click opens, a double-click or E renames, and ⌘, Ctrl or Shift + click selects. Slice 1 comes first because putting click, double-click, drag and select on one element is the riskiest assumption.

**The open task is not a selection.** `selectedTaskIds` contains the open task today, so a bulk bar would appear whenever a task opens. Bulk selection becomes its own state.

**Space tabs are routes inside the existing catch-all.** `parseSpacePath` reserves `knowledge`, `goals` and `counters`, as it does `epics`; without that they read as task keys. The tabs reuse today's lists, filtered to the Space.

- Rejected: a `[spaceId]` folder next to `[...spacePath]`. Two dynamic segments with different names at one level are expected to conflict in Next.

**Dependencies use the relations API,** which already rejects cycles. Locks come from their own query.

- Rejected: a `blockedBy` field on `Task`. Every response that replaces a cached task would have to fill it, or the lock would disappear after an edit.
- A Done or Cancelled blocker no longer blocks. v9 keeps the lock on Cancelled; the user decided to follow the recommendation to unblock. The dependency row stays, with its status.
- A blocked task shows a warning and can still be executed, as in v9.

**Bulk changes send one request per task.** There is no bulk endpoint, and each task has its own `version`.

**The Short panel stays docked and resizable.** v9 draws a 500px drawer over the board. This is a user decision: the board stays usable.

**The header has no ⋯ menu.** Filter holds Show epics. Progress stage is a setting of the Space, in Edit Space. Tasks and tab counts always show. The New button opens a menu: task, epic, doc, goal, counter, section. A user decision that replaces the earlier ⋯ menu.

## Changes by area

**`packages/api/src/todex/`**: `relation.ts`, `counters.ts`, `task.ts` or a new `task-activity.ts`.

**`apps/todex-api/src/modules/`**

- `relations/`: the `blocked-tasks` route; `task` on neighbors.
- `tasks/`: the `activity` route. It reads `execution_session_tasks` and `task_agent_reports`. `TaskAgentReportsService` lives in `mcp/` today; share it without making `tasks` import the MCP module.
- `counters/`: `spaceIds` on create.

**`apps/todex-web/src/app/planning/`**

- `task-list.tsx` (1,408 lines) and `task-view.tsx` (2,380 lines): move code out as slices touch it; do not add to them.
- New `task-card.tsx`, `task-row.tsx`, `task-chips.tsx`: card, row and their chips.
- New `space-header.tsx`, `space-knowledge.tsx`, `space-goals.tsx`, `space-counters.tsx`.
- New `task-toolbar.tsx`, `task-filters.ts` (pure, with tests).
- New `task-quick-add.tsx`, `task-bulk-bar.tsx`, `task-bulk.ts` (pure, with tests), `use-task-shortcuts.ts`, `inbox-list.tsx`.
- New `task-page.tsx`, `task-panel.tsx`, `task-dependencies.tsx`, `task-activity.tsx`.
- `ViewSettingsMenu` is deleted once the toolbar replaces it.

**Elsewhere in `apps/todex-web/src`**: `helpers/tasks-url.helper.ts`, `components/shell/shell-routes.ts`, `components/shell/keyboard-shortcuts-dialog.tsx`, `components/create-menu.tsx`, `lib/todex-client.ts`.

## Contracts

No database change.

```ts
// packages/api/src/todex: GET /v1/relations/blocked-tasks
// Tasks with at least one depends_on target that is not Done or Cancelled.
BlockedTaskSchema = z.object({
  taskId: z.string(),
  blockers: z.array(z.object({ id: z.string(), taskKey: z.string() })).min(1),
});

// RelationNeighborSchema gains; null when the neighbor is not a task
task: z.object({ taskKey: z.string(), status: taskStatusSchema }).nullable();

// GET /v1/tasks/:id/activity, newest first
TaskActivitySchema = z.object({
  sessions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      startedAt: IsoDateTimeSchema,
      seconds: z.number().int().nonnegative(), // this task's intervals only
    }),
  ),
  agentReports: z.array(
    z.object({
      id: z.string(),
      summary: z.string(),
      outcome: z.enum(["implemented", "blocked", "partial"]),
      createdAt: IsoDateTimeSchema,
    }),
  ),
});

// CreateCounterBodySchema gains
spaceIds: spaceIdsSchema.default([]);
```

How the UI maps to relations, seen from the open task:

| Label         | Relation                                  |
| ------------- | ----------------------------------------- |
| Is blocked by | `depends_on`, `outgoing`                  |
| Blocks        | `depends_on`, `incoming`                  |
| Relates to    | `related_to` with a task, any direction   |
| Mentioned in  | `references`, `incoming` (already listed) |

```ts
// apps/todex-web/src/app/planning/task-filters.ts
interface TaskFilters {
  priorities: Task["priority"][]; // []
  hasDueDate: boolean; // false
  schedule:
    | { kind: "any" | "today" | "tomorrow" | "regular" | "none" }
    | { kind: "date"; date: string }; // any
}
type TaskGroupBy = "status" | "openClosed";

// task-helpers.ts: ListSortField gains "due" | "estimate"
```

| `localStorage` key, one map per Space or `schedule:*` | Value                           | Default                 |
| ----------------------------------------------------- | ------------------------------- | ----------------------- |
| `todex:board-view-mode:v1`                            | existing                        | existing                |
| `todex:board-list-sort:v1`                            | existing shape, two more fields | off                     |
| `todex:board-filters:v1`                              | `TaskFilters`                   | no filters              |
| `todex:board-list-group:v1`                           | `TaskGroupBy`                   | `status`                |
| `todex:board-collapsed-columns:v1`                    | `Task["status"][]`              | `["done", "cancelled"]` |

Use the real `TaskStatus` values for the last default. `todex:board-list-submode:v1` is no longer read once Group replaces it.

Existing contracts reused as they are:

- `todexClient.relations.list / create / remove`
- `todexClient.calendar.distribution.get()` with `DISTRIBUTION_QUERY_KEY`: `spaces[].allocations[]` by `weekday`, 0 = Sunday
- `todexClient.docs.list({ type, spaceId })`, `todexClient.counters.list(status, until)` filtered by `spaceIds`
- `todexClient.tasks.references.*`, including `kind: "doc"`
- `updateTask(taskId, body, { quiet })` in `tasks-provider.tsx`

## Risks & unknowns

Checked in code:

- `CreateTaskBodySchema` strips `scheduleDate`. Confirmed by parsing a body with it.
- Moving a task to another Space deletes its links to calendar events and reusable blocks (`detachTaskFromScopes`), moves its subtasks, and detaches a subtask from its parent. It fails while the task is in an open execution session.
- Closing a repeating task can create the next one or end the repeat.
- `enqueue` returns 400 for a task already in the queue.
- `relations.list` loads neighbors one by one. That is fine for one open task and not for a board, hence `blocked-tasks`.

Not checked:

- The sorted-board drag bug was found by reading, not reproduced. Slice 4 reproduces it first.
- Whether the web API module graph allows sharing `TaskAgentReportsService` as is.
- How 24px Space tiles in Inbox behave with many Spaces. Slice 7 falls back to a menu when they do not fit.

Undo has two limits:

- After a Space move, Undo restores Space, section, epic, stage and parent, but not event and reusable-block links. The toast says so when the task had any.
- Undo is not offered when a selection being closed contains a repeating task.

## Slices

Paths are under `apps/todex-web/src/app/planning/` unless they start elsewhere. "Manual check" means against v9 at 1440, 1280 and 1024px.

### Slice 1: New cards and rows

- Scope:
  - The v9 card and row on the Space board and list, Inbox, Today and Tomorrow.
  - Click opens, double-click renames, ⌘/Ctrl/Shift + click selects. Split bulk selection from the open task in `tasks-provider.tsx`.
  - Today / Tomorrow and due chips. Priority and estimate edited in place, with Undo.
  - Keep checkbox, progress, repeat and stage.
- Out of scope: the lock (Slice 11), columns (Slice 5), the bulk bar (Slice 6).
- Depends on: none
- Read first:
  - `task-kanban.tsx` (`KanbanCard`), `task-board.ui.tsx`, `task-selection.ts`, `task-board-dnd.ts`, `task-helpers.ts`, `task-pickers.tsx` (`EstimatePicker`)
  - `task-list.tsx` (`BoardPointerSensor`, `ListSection`, `TaskTree`), `tasks-provider.tsx` (selection, `updateTask`), `lib/toast.tsx`
  - v9: `kcard`, `oRow`, `rowClick`, `startRename`, `whenChip`, `dueChip`, `dueIn`, `iPri`, `iEst`, `setPri`, `setEst`
- Acceptance:
  - a click opens the task, a double-click renames it without leaving the panel open, and a drag does neither;
  - Enter saves a rename, Esc cancels it, and an empty title is rejected;
  - the due chip shows for overdue and for 0 to 3 days ahead, never for Done or Cancelled;
  - Undo after a priority or estimate change restores the old value;
  - opening a task does not select it.
- Tests: `task-helpers.test.ts`: `labels overdue and near due dates`, `hides the due chip after three days`, `hides the due chip on closed tasks`; `task-selection.test.ts`: `opening a task keeps the selection empty`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 2: Space header with Planning, Knowledge and Goals

- Scope:
  - The header with tile, title, folder, open count and planned / allocated time today. The time is hidden without an allocation.
  - Board / List and the New menu.
  - Tabs Planning, Knowledge and Goals, their routes, breadcrumbs and tab labels.
  - Knowledge is the Space's tree with New doc and New folder. Goals is the Space's goals with New goal, created in that Space.
- Out of scope: the Counters tab (Slice 3); Inbox, which has no tabs; restyling the lists.
- Depends on: none
- Read first:
  - `task-list.tsx` (`TaskList` header, `ViewSettingsMenu`), `space/[...spacePath]/page.tsx`, `tasks-provider.tsx` (`resolveTasksView`), `goals/page.tsx`
  - `apps/todex-web/src/`: `helpers/tasks-url.helper.ts`, `components/shell/shell-routes.ts`, `page-header.tsx`, `section-tabs.tsx`, `app/knowledge/knowledge-tree-view.tsx`, `docs-header.tsx`, `docs-provider.tsx`, `tree-doc.ts`, `app/calendar/time-distribution-helpers.ts`
  - v9: `spHead`, `spCounts`, `vKnowledge`, `vGoals`, `.sph`, `.spms`
- Acceptance:
  - each tab opens by URL, survives a reload and shows only that Space's items; its count equals the rows it lists;
  - planned time is the sum of estimates of open tasks scheduled today in that Space;
  - `/space/:id/planning/:taskKey`, `/:parentKey/:taskKey` and `/epics/:epicId` still open the same thing;
  - a doc or goal created from a tab belongs to that Space.
- Tests: `tasks-url.helper.test.ts`: `reads space tabs`, `reads task keys`, `reads epics`; `shell-routes.test.ts`: `names the open space tab`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 3: Counters tab

- Scope: the Counters tab with counters linked to the Space, day marking and New counter. `spaceIds` on create.
- Out of scope: week browsing and archived counters; they stay on the Counters page.
- Depends on: 2
- Read first:
  - `counters/page.tsx`, `counter-sections.tsx`, `counter-row.tsx`, `counter-form-dialog.tsx`, `use-counters.ts`; `space-header.tsx` from Slice 2
  - `packages/api/src/todex/counters.ts`; `apps/todex-api/src/modules/counters/counters.service.ts` (`create`, `linkSpaces`, `requireSpaces`)
  - v9: `vSpCounters`, `cntTable`
- Acceptance:
  - a counter linked to two Spaces shows in both;
  - a counter created here is linked to this Space, and one created on the Counters page is linked to none;
  - a Space from another workspace is rejected.
- Tests: in the counters API tests: `creates a counter linked to spaces`, `rejects an unknown space`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

### Slice 4: Toolbar with sort, filters and grouping

- Scope:
  - Section tabs with open counts and "+ Section". Schedule, Filter with badge, Sort, Group in the list, removable pills, Clear.
  - Sort and filters apply to the board and the list and persist.
  - Reproduce the sorted-board drag bug, then fix it: with a sort or filter on, a drop changes only the status.
- Out of scope: assignee.
- Depends on: 1, 2
- Read first:
  - `task-list.tsx` (`reorderEnabled`, `ListSections`, DnD handlers), `board-axes.tsx`, `task-board-preferences.ts` and its test, `board-preferences-provider.tsx`, `task-helpers.ts` (`compareTasksForListSort`, `sortNestedTasks`, `filterStatusGroups`)
  - v9: `vTasks`, `applyTF`, `tfCount`, `rmTF`, `clearTF`, the `tsched`, `tfilter`, `tsort`, `tgroup` menus, `.secs`, `.fpills`
- Acceptance:
  - each setting survives a reload and does not leak to another Space;
  - tasks without a due date sort last in both directions;
  - with a sort on, dragging to another column changes the status and leaves saved positions unchanged; with no sort or filter, reordering works as before;
  - removing the last pill hides the row, and a filter with no matches says so and offers Clear.
- Tests: `task-filters.test.ts`: `filters by priority`, `filters by schedule`, `counts active filters`; `task-helpers.test.ts`: `sorts undated tasks last`; `task-board-preferences.test.ts`: `ignores invalid stored filters`; `task-board-dnd.test.ts`: `drops on a sorted board change only the status`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 5: Board columns and quick add

- Scope:
  - Done and Cancelled collapse to 46px columns. Collapsed state persists. In Progress empty state.
  - Quick add at the top of To Do on the board and in the list, starting at Medium and 30m.
- Depends on: 1
- Read first:
  - `task-kanban.tsx`, `task-composer.tsx`, `task-board-preferences.ts`, `tasks-provider.tsx` (`createTask`), `task-helpers.ts` (`dateInputToLocalDayStartIso`)
  - v9: `board`, `.kcolc`, `.kemp`, `qaHtml`, `qaMenu`, `qaSet`, `qaKey`
- Acceptance:
  - a task can be dropped on a collapsed column;
  - Enter adds the task to the open Space and section, clears the title, keeps the chips and keeps focus; Esc clears;
  - Today and Tomorrow schedule the task; any other date sets the due date;
  - a failed create puts the title back.
- Tests: `task-board-preferences.test.ts`: `collapses closed columns by default`; `task-quick-add.test.ts`: `maps today to a schedule slot`, `maps a date to a due date`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 6: Bulk bar and keyboard

- Scope:
  - The bar with Status, Priority, Move to, Add to queue and clear. The first three have Undo, within the limits under Risks.
  - J/K, X, E, Enter and Esc, and their entries in the shortcuts dialog.
- Out of scope: a bulk endpoint; bulk delete, which stays in the context menu.
- Depends on: 1
- Read first:
  - `tasks-provider.tsx` (`updateTask`, `updateTaskStatus`), `task-selection.ts`, `task-context-menu.tsx` (`resolveMenuTargets`), `apps/todex-web/src/app/execution/execution-commands.ts`, `components/shell/keyboard-shortcuts-dialog.tsx`, `lib/toast.tsx`
  - "Risks & unknowns"
  - v9: `bulkBar`, `bulkMenu`, `bulkSet`, `rowClick`, the `keydown` listener next to it, `.bulk`, `#view.pb`
- Acceptance:
  - one toast per bulk change; if some tasks fail, it names their keys and the rest stay changed;
  - Undo restores status, priority, Space, section, epic, stage and parent, and selects the tasks again;
  - closing a selection with a repeating task shows no Undo;
  - Add to queue skips tasks already queued and says how many were added;
  - shortcuts do nothing in an input, an editor, or with a menu, dialog or palette open;
  - the bar does not cover the last row.
- Tests: `task-bulk.test.ts`: `restores each task to its own values`, `reports failed tasks`, `offers no undo when closing repeating tasks`, `skips queued tasks`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 7: Inbox

- Scope: subtitle, New task, the quick add card, and "To sort" with a tile per Space on each row. The board and list switch is removed from Inbox.
- Depends on: 1, 5
- Read first:
  - `task-list.tsx` (`selectedBoard.isInbox`), `task-quick-add.tsx` from Slice 5, `apps/todex-web/src/components/space-swatch.tsx`
  - "Risks & unknowns"
  - v9: `vInbox`, `moveTo`, `.ibr`, `.mv`, `.mvb`
- Acceptance:
  - only open tasks are listed, and the empty state matches v9;
  - one click moves the task to the Space's default section with Undo;
  - with 15 Spaces the row does not overflow at 1024px;
  - a link to a closed Inbox task still opens it.
- Tests: `task-helpers.test.ts`: `lists only open inbox tasks`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 8: ⌘K palette

- Scope: 780px palette with wrapping chips; Schedule is sent as `scheduleSlots`.
- Out of scope: templates.
- Depends on: none
- Read first:
  - `apps/todex-web/src/components/create-menu.tsx`; `schedule-slot.ts`; `packages/api/src/todex/task.ts` (`CreateTaskBodySchema`)
  - v9: `renderPal`, `palChips`, `.cpal`
- Acceptance:
  - a task created with a Schedule has that slot after a reload;
  - all chips are visible at 1024px without horizontal scrolling.
- Tests: `create-menu.test.ts`: `sends the chosen schedule as a slot`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 9: Full task page

- Scope:
  - The v9 page: header with Short / Full, Add to queue and Execute; Brief; tabs Subtasks and References; Context column.
  - Subtasks: New subtask, Link existing, remove. References: add a URL, link a doc, New doc.
  - Context values stay editable in place, including fields v9 leaves out: epic, stage, complexity, events, repeat.
- Out of scope: the Short panel (Slice 10); Dependencies and activity tabs (Slice 11).
- Depends on: 1
- Read first:
  - `task-view.tsx`, `task-description-editor.tsx`, `task-recurrence-picker.tsx`, `task-pickers.tsx`; `packages/api/src/todex/task-reference.ts`
  - `docs/TDX/prd/task-view-layout.prd.md`, for behaviour that must survive
  - v9: `vTask`, `tmodeSw`, `subPick`, `refPicker`, `newDocFromTask`, `.tv`, `.ggrid`, `.ckv`
- Acceptance:
  - every field editable in the current task view is still editable;
  - debounced edits are saved when the page closes or another task opens;
  - Link existing offers only root tasks of the same Space without subtasks of their own, and a subtask cannot get subtasks;
  - Previous / Next task, Duplicate and Delete work from the task's ⋯ menu, and an epic link opens the epic view.
- Tests: `task-page.test.ts`: `offers only linkable tasks as subtasks`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 10: Short task panel

- Scope: the v9 Short content in the docked, resizable panel: properties, Outcome, Acceptance criteria, Subtasks, References, footer with Add to queue and Execute. New panels start at 500px; a stored width is kept.
- Out of scope: the drawer over the board; Dependencies and Activity (Slice 11).
- Depends on: 9
- Read first:
  - `task-view.tsx` (`TaskPanelPresence`, `panelMotion`, panel width and mode), `task-page.tsx` from Slice 9; `apps/todex-web/src/helpers/panel-layout.ts` and `task-view-layout.ts`
  - v9: `tpeekHtml`, `shortView`, `.tpk`, `.pkps`, `.pkp`, `.pks`, `.pkf`
- Acceptance:
  - properties, outcome and criteria are edited in the panel;
  - Short / Full switches without losing unsaved text and is remembered;
  - below the `lg` breakpoint the task opens Full, as today;
  - at 1024px with the panel open the board still scrolls sideways.
- Tests: none new; the shared logic is covered by Slice 9.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check.
- Status: done

### Slice 11: Dependencies, locks and activity

- Scope:
  - `blocked-tasks`, `task` on neighbors, and `activity`.
  - Dependencies in Full (tab) and Short (section): add with type and search over all Spaces, open, remove. "Blocked by …" in both.
  - The lock with its tooltip on cards and rows.
  - Activity tabs in Full: Execution sessions, Agent runs and Mentioned in. Comments, Attachments and History are shown disabled with the tooltip "Coming soon". Short shows the latest four activity items.
- Out of scope: storing comments, attachments and history; preventing Execute on a blocked task.
- Depends on: 1, 9, 10
- Read first:
  - `task-page.tsx`, `task-panel.tsx`, `task-card.tsx`, `task-row.tsx`; `tasks-provider.tsx` (invalidation); `relations` in `apps/todex-web/src/lib/todex-client.ts`
  - `packages/api/src/todex/` relation schemas; `apps/todex-api/src/modules/relations/`; `modules/mcp/task-agent-reports.service.ts`; `modules/tasks/tasks.controller.ts`; `executionSessionTasks` in `src/db/schema.ts`
  - v9: `depHtml`, `addDep`, `rmDep`, `isBlocked`, `blockers`, `.lk`, `.pkw`, the `lt` and `lb` parts of `vTask`
- Acceptance:
  - "A is blocked by B" shows as "Blocks A" on B;
  - a dependency that would create a cycle shows the API's error and adds nothing;
  - marking the blocker Done or Cancelled clears the lock without a reload, and reopening it brings the lock back;
  - a cancelled blocker stays in the list with its status;
  - `blocked-tasks` and `activity` return nothing from another workspace;
  - the disabled tabs cannot be opened by mouse or keyboard, and their tooltip also shows on keyboard focus.
- Tests: in the relations and tasks API tests: `lists tasks with open blockers`, `ignores done and cancelled blockers`, `returns only this workspace`, `sums only this task's intervals`; `task-dependencies.test.ts`: `labels relations by direction`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

## PRD deviations

There is no PRD for this feature. One approved PRD conflicts with it:

- `docs/TDX/prd/task-view-layout.prd.md` says "Do not add task dependencies. That is a separate PRD." The user decided to leave that PRD unchanged; for dependencies, this spec wins.
