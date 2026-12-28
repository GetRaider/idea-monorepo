# Redesign 2 — Goals and Counters: Tech Spec

PRD: none (the user asked for specs and implementation of all remaining Redesign 2 areas on 2026-12-22, without a separate approval of each draft) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html), referenced by function and CSS class; the later definition wins | System Design: none, because no service, boundary or datastore is added.
Status: done

## Scope

### Scope In

- **Goals list**, for all Spaces and for one Space: cards per year, groups per quarter, Backlog, average progress, Space, status, due date and task count on each row.
- **Goal page:** progress bar, description, success criteria, preconditions, linked tasks grouped by epic, status, when, comments and history.
- **Counters list**, for all Spaces and for one Space: a card per section with the week's average progress, a Monday to Sunday row of days, a menu on each day.
- **Counter page:** today, this week / streak / failed, month, history, settings.

### Scope Out

- Templates in the goal description: `redesign-2-knowledge-templates`.
- Goals and counters on Overview: `redesign-2-overview-settings`.
- Marking each time of a day separately (pass, skip, fail per time). A day stores a number of completions and one mark for the rest, see [counters.spec.md](counters.spec.md).
- Names on history lines. A workspace has one member.

### Feature-level acceptance

- At 1440 and 1024px the pages match v9 `vAllGoals`, `vGoals`, `vGoal`, `vCounters`, `vSpCounters`, `vCounter`, except for Scope Out.
- Existing behavior stays: autosave and delete of a goal, links to tasks of any Space, moving counters and sections by drag, renaming and deleting sections, archive and restore, earlier weeks, a reason for every skip, counting by linked tasks.

## Approach

**Year and quarter are stored, not derived from the deadline.** v9 can plan "Q3 2027" without a date. They become two columns next to `goal_deadline`. A due date fills both, on the server, so the agent tools get it too. Goals without a deadline are in Backlog.

**An empty year can stand on the page.** `workspaces.goal_years` keeps the years added with New year, so a year does not need a goal to show. Removing one only takes an empty year off the page.

- Rejected: storing the last day of the quarter as the deadline. It would show a due date that nobody set.

**"To Do" is a new goal status and the default.** Active, paused and done stay in the database and read "In Progress", "Postponed" and "Achieved". Later "Won't Do" (`wont_do`) was added before "Achieved"; the Overview leaves such goals out, like achieved ones.

**A goal has its own priority**, `docs.goal_priority`, the same four values as a task, Medium by default.

**Each year and Backlog is a table or a board.** The choice is kept per page and section in the browser. The table groups by quarter; the board has a column per status, and dropping a goal there changes its status.

**Progress stays "done tasks / linked tasks".** v9 shows invented numbers. The list needs the counts, so the summary carries them.

**An epic is not linked, its tasks are**, as v9 says ("Linking an epic links all of its tasks"). Unlinking an epic removes its tasks from the goal.

**Comments and history share one table, `goal_activity`.** The history line is written in the transaction that changes the goal, by comparing the old and the new row. "Created" comes from the goal's own date, so older goals have it too.

**The counters week is the calendar week.** The API returns the seven days ending on `until`; the web asks for Sunday. Any day can be marked, scheduled or not, also ahead. "Average progress" is the mean over counters of passed or skipped days among the scheduled days up to today; a part-done day counts by its share.

**A click on a day opens the menu**, as in v9, instead of completing the day at once. The right-click menu goes away.

**The month comes from the API**, because only the API knows on which past days a counter was scheduled.

## Changes by area

- `packages/api/src/todex`: `doc.ts`, `enums.ts`, `counters.ts`; new `goal-activity.ts`.
- `apps/todex-api`: `docs.goal_year`, `docs.goal_quarter`, status `todo`, table `goal_activity` (in the initial migration); `modules/docs`, `db/mappers.ts`; `modules/counters` (`month`, `bestStreak`).
- `apps/todex-web/src/app/planning/goals`: new `goal-periods.ts` (pure, with tests), `goal.ui.tsx`, `goal-details.tsx`, `goal-tasks.tsx`, `goal-activity.tsx`, `use-goal-draft.ts`; `goal-rows.tsx`, `goal-editor.tsx`, `page.tsx`; `space-goals.tsx`, `planning/page.tsx` (status names).
- `apps/todex-web/src/app/planning/task-criteria.tsx`: the list part becomes reusable for goals.
- `apps/todex-web/src/app/planning/counters`: list, row, day menu and counter page; `collapsible-section.tsx`, `counter-stat-tiles.tsx` and unused parts of `week-header.tsx` are deleted.

## Contracts

```ts
export const GoalStatus = { TODO: "todo", ACTIVE: "active", PAUSED: "paused", DONE: "done" } as const;

// GoalDocBodySchema and UpdateGoalDocBodySchema gain
year: z.number().int().min(2000).max(2100).nullable();
quarter: z.number().int().min(1).max(4).nullable(); // null without a year
// A deadline without year and quarter in the same patch fills both. A year of null clears the quarter.

// DocSummarySchema gains; null for docs that are not goals
goalYear: number | null;
goalQuarter: number | null;
goalTasks: { total: number; done: number } | null;
```

```ts
// GET    /v1/docs/:id/activity               -> GoalActivity[]   newest first
// POST   /v1/docs/:id/comments { text }      -> GoalActivity
// DELETE /v1/docs/:id/comments/:commentId    -> { ok }
// 404 when the doc is not a goal of the workspace.
GoalActivity =
  | { kind: "comment"; id; text; createdAt }
  | { kind: "created"; id; createdAt }
  | { kind: "status" | "deadline" | "when"; id; from: string | null; to: string | null; createdAt };
// status: GoalStatus values; deadline: YYYY-MM-DD; when: "2027" or "Q1 2027"; null is none
```

```sql
ALTER TYPE "goal_status" ADD VALUE 'todo' BEFORE 'active';
ALTER TABLE "docs" ADD COLUMN "goal_year" integer;
ALTER TABLE "docs" ADD COLUMN "goal_quarter" integer;
-- slice 3
CREATE TABLE "goal_activity" (
  "id" text PRIMARY KEY, "goal_id" text NOT NULL REFERENCES "docs"("id") ON DELETE cascade,
  "kind" text NOT NULL, "text" text, "from_value" text, "to_value" text,
  "created_at" timestamptz NOT NULL DEFAULT now());
```

```ts
// GET /v1/counters/:id?month=YYYY-MM   (default: the counter's current month)
// CounterDetailSchema gains
month: CounterDay[]; // every day of the month
// CounterSchema.stats gains
bestStreak: number; // never below the current streak
```

## Risks & unknowns

- Everything is part of `0000_init.sql`; there is no new migration file (only local databases exist), so an existing local database has to be recreated or updated by hand.
- Goal edits are saved with a debounce as one patch. History must compare rows, not read the patch, or every save would add lines.
- A goal links at most 100 tasks. Linking an epic can pass that; the page must say so instead of failing silently.
- The day menu sits in rows that are also drag sources. It must not start a drag.

## Slices

### Slice 1: Goals by year and quarter

- Scope: the columns in the initial migration; contract fields; status names; `goalRows` for all goals and for a Space with collapsible years and quarters; New goal; status names on the Planning page.
- Out of scope: the goal page, except that it keeps working with the new fields.
- Depends on: none
- Read first: `goals/page.tsx`, `goal-rows.tsx`, `space-goals.tsx`; `packages/api/src/todex/doc.ts`; `docs.service.ts` (`list`, `mergeBody`, `splitDocBody`); `db/mappers.ts`; `lib/optimistic-cache.ts`; v9 `goalRows`, `gRow`, `gStIc`.
- Acceptance:
  - goals stand under their year and quarter; a year without a quarter stands under "Any time"; no year means Backlog;
  - each year shows its goal count and average progress, the current year is marked;
  - setting a deadline of 2027-02-15 puts the goal in Q1 2027;
- Tests: `goal-periods.test.ts`: `groups goals by year and quarter`, `averages progress of a year`; API `goal-period.db.test.ts`: `fills year and quarter from a deadline`, `clears the quarter with the year`, `counts linked tasks`.
- Verify: `pnpm --filter todex-web test && pnpm --filter todex-api test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 2: Goal page

- Scope: everything in v9 `vGoal` except Comments / History: title, meta line, Progress, Description, Success criteria, Preconditions, Tasks & Epics with linking and unlinking, Status, When, delete, moving the goal to another Space from the meta line.
- Out of scope: comments, history, templates.
- Depends on: slice 1
- Read first: `goal-editor.tsx`, `task-criteria.tsx`, `task-section.ui.tsx`, `search-picker.tsx`; v9 `vGoal`, `linkPick`, `setDue`, `.ggrid`, `.gsts`, `.gwhen`.
- Acceptance:
  - linking an epic links its tasks, unlinking it removes them; progress follows at once;
  - tasks stand under their epic, the rest under "No epic";
  - a due date fills year and quarter; Backlog clears both and disables Quarter;
  - criteria can be added, edited, checked and removed;
  - a linked task opens in the task panel or on its page.
- Tests: `goal-periods.test.ts`: `fills the period from a due date`; `goal-links.test.ts`: `groups linked tasks by epic`, `links every task of an epic once, without cancelled ones and subtasks`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 3: Goal comments and history

- Scope: `goal_activity`, its routes, history lines for status, deadline and when; the Comments / History block.
- Out of scope: mentions in comments, editing a comment.
- Depends on: slice 2
- Read first: `docs.controller.ts`, `docs.service.ts` (`update`), `workspace.guard.ts`; v9 `gActivity`.
- Acceptance:
  - changing the status adds one history line, saving the description adds none;
  - a comment appears after Enter and can be deleted; history cannot;
  - another workspace gets 404.
- Tests: `goal-activity.db.test.ts`: `records a status change once`, `records nothing for a description change`, `keeps comments of another workspace out of reach`.
- Verify: `pnpm --filter todex-api test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 4: Counters by section

- Scope: `cntTable` and `cRow` for all counters, for a Space, and in Today and Tomorrow; day menu; New section and New counter; earlier weeks; archived counters behind the ⋯ menu.
- Out of scope: the counter page.
- Depends on: none
- Read first: `counters/page.tsx`, `counter-sections.tsx`, `counter-row.tsx`, `day-strip.tsx`, `counter-drag.tsx`, `use-week-window.ts`, `counters-schedule-block.tsx`; v9 `cntTable`, `cPct`, `cRow`, `cellHtml`, `cSched`, `.csec`, `.cd`.
- Acceptance:
  - the row shows Monday to Sunday, today is outlined, days ahead are dimmed and can be marked;
  - the menu passes, skips with a reason, fails and clears a day; for a target above 1 it sets how many are done;
  - the section shows "83% average progress this week";
  - dragging counters and sections still works.
- Tests: `counter-helpers.test.ts`: `averages progress over scheduled days up to today`, `counts a skipped day as done and a part-done day by its share`, `ends the week on Sunday`, `names the schedule`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done

### Slice 5: Counter page

- Scope: v9 `vCounter`: Today, three stats, month with earlier months, History, Settings with Edit, plus the existing links to Spaces and tasks, pending change, archive.
- Out of scope: changing how counters count.
- Depends on: slice 4
- Read first: `counters/[counterId]/page.tsx`, `counter-history.tsx`, `counter-links.tsx`; `counter-view.ts`, `counter-days.ts`; v9 `vCounter`, `.mon`, `.ctoday`, `.ckv`.
- Acceptance:
  - the month shows passed, skipped, failed and unscheduled days; past days open the day menu;
  - the best streak is never below the current one;
  - an entry can still be removed from the history;
  - a day not scheduled today says so.
- Tests: `counter-days.test.ts`: `finds the longest streak`, `keeps a skipped day neutral`; `counters.db.test.ts`: `returns every day of the asked month`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`, then a manual check.
- Status: done
