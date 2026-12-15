# Todex Calendar Autoscale: Tech Spec

PRD: [Todex Calendar Autoscale — PRD v1](https://claude.ai/artifact/4GDcfPkGdC5M7ofxPEMmns) | Research: none | UX Design: none | System Design: none (not needed: same service, same DB, one new queue)
Status: approved

## Approach

The autoscale engine is a **pure TypeScript function in `todex-api`**:
`rescaleDay(input) → { diff, perSpace, deficit }`. It has no DB or clock access, and it gets the PRD's Thursday examples as fixture tests before any UI exists. The server owns every computation. The web calls `POST /calendar/autoscale/preview` and renders the result. `POST /calendar/autoscale/apply` recomputes on the server, refuses the call if the plan changed since the preview (it compares `planHash`), writes everything in one transaction, then enqueues one BullMQ job that pushes the changed events to Google.

Recurring events are expanded **on the server** with the existing `expandRecurrenceStarts` from `@repo/api/todex`, the same helper the web's `eventBlocks()` uses. Masters and exceptions are merged the same way. A moved or resized occurrence becomes a normal series exception (`seriesEventId` + `originalStart`). A dropped occurrence becomes a `cancelled` exception. The exception path already exists in `CalendarEventsService.upsertException`.

Rejected alternatives:

- Running the engine on the client: preview and apply could disagree, and the v3 AI agent needs it on the server anyway.
- Pushing to Google in the request (today's `pushEvent` per call): an apply touches 5–20 instances, so it would be slow and fail halfway.
- Storing the lock scope only in `autoscaleMode` on exception rows: an "unchanged" exception would get pushed to Google as a modified instance.

## Changes by area

**`packages/api/src/todex/`** (shared contracts)

- New `autoscale.ts`: Zod schemas and types for tiers, modes, allocations, day bounds, preview/apply/undo bodies and responses. Exported from `index.ts`.
- `calendar.ts`: `CalendarEventSchema` gains `autoscaleMode`. `UpdateCalendarEventBodySchema` accepts `autoscaleMode`.
- New `time-distribution.ts`: tiers, allocations, day bounds and the distribution GET/PUT contract. The tier travels in this contract; `SpaceSchema` is unchanged.
- `user-preferences.ts`: adds `sleepMode` and `sleepMinMinutes`.

**`apps/todex-api`**

- `src/db/schema.ts` and hand-written drizzle migrations (the repo's latest snapshot is 0033, so `drizzle-kit generate` is not usable): `0046_calendar_time_distribution.sql` for Slice 2, later ones per slice. See Data model.
- New `src/modules/calendar/autoscale/`:
  - `autoscale-engine.ts`: the pure engine (cut order, proportional split, P1 extend, 15-minute placement, splitting).
  - `autoscale-day.ts`: builds the engine input for one date (pure): every timed occurrence in the local calendar day (or up to the day's end when that is after midnight), in minutes, with its resolved mode. Expansion is the shared `expandEventOccurrences` (`@repo/api/todex`), whose keys match the grid's `eventBlocks()`. All-day events are left out; anything that began the day before is Locked. Blocks after an earlier end still count, so the engine moves, drops or reports them in the deficit.
  - `autoscale.service.ts`: preview / apply / undo, the `day_overrides` writes, and the transaction.
  - `autoscale.controller.ts`: routes (see Contracts).
  - `calendar-push.queue.ts` and `calendar-push.worker.ts`: follow the `content-index.queue.ts` / `chunk.worker.ts` pattern. They are disabled in `NODE_ENV=test`.
- New `src/modules/calendar/time-distribution.service.ts` + controller: CRUD for allocations, tiers and day bounds.
- New `src/modules/calendar/time-overview.service.ts` + `TimeOverviewController`: allocated / planned / actual per Space for each local day. The math is `buildTimeOverview` / `plannedIntervals` in `@repo/api/todex` (`time-overview.ts`). Planned = timed events with a Space (series expanded, moved and cancelled occurrences applied; all-day events and task slots not counted). Overlapping time in one Space counts once. Time is split at local midnight in `timeZone`.
- `calendar-events.service.ts`: when an occurrence of a series is moved or resized (a new or existing exception whose `start`/`end` changes), set `autoscaleMode = "locked"` on the exception, unless the request sends its own `autoscaleMode`. A moved one-off event is not auto-locked. Accept `autoscaleMode` in create and update.
- New `autoscale/autoscale-locks.service.ts` + `AutoscaleLocksController`: list, add and remove date locks on a series (see Contracts).
- `GoogleCalendarService`: add `pushEvents(userId, workspaceId, ids[])`, used by the worker. It reuses `pushRow`, which already sends `sendUpdates: "none"` and skips `organizerSelf = false`.
- Actual time comes from `execution_sessions` (it already has `spaceId`) through the existing `ExecutionService.calendar` query logic.

**`apps/todex-web/src/app/calendar/`**

- New route `/planning/calendar/distribution` (`time-distribution-page.tsx`, linked from the calendar toolbar): Time Distribution grid (Spaces × Mon–Sun, tier, floor, cap, totals, unallocated of 168 h, planned-vs-allocation mismatch).
- New `calendar-day-panel.tsx`: per-Space allocated / planned / actual / left (left = allocated − actual) for a day, plus a Mon–Sun week mode with unallocated of 168 h. Planned over the allocation is amber, under it sky. It opens from a "Time" toolbar button and shares the side slot with the Schedule panel (opening one closes the other).
- New `calendar-day-bounds.tsx`: today's start and end in the toolbar (highlighted when changed from the weekday default). "Save & preview rescale" saves and opens the preview; "Save only" just saves.
- New `calendar-rescale-panel.tsx` + `calendar-rescale-helpers.ts`: dashed ghost blocks where events would go (the blocks they leave are faded), a moved/resized/split/dropped list, Spaces before → after, a deficit view, and Cancel / Apply (Undo in Slice 6). The preview is cleared whenever an event changes.
- `calendar-event-view.tsx` + new `calendar-autoscale.tsx`: mode selector (Locked / Fixed length / Flexible; "Same as series" on an edited occurrence), which sets the series mode when a series is open. "Lock this occurrence", a date-range lock and the series' lock list with Remove. The section shows the mode for the open date and why it is forced to Locked (no Space, someone else organizes the event).
- `calendar-blocks.ts` / `calendar-grid.tsx`: a lock icon on Locked blocks, and a hover with Space, mode and share of the Space's day allocation.

## Data model

| Change                 | Fields                                                                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spaces`               | `allocation_tier` enum `p0 \| p1 \| p2 \| p3`, nullable (null = no tier; engine treats it as P3)                                                                                                                                                                                                     |
| new `time_allocations` | `id`, `workspace_id`, `space_id` (FK cascade), `weekday` smallint 0–6 (0 = Sun, matches `TASK_WEEKDAYS`), `minutes`, `min_minutes`, `max_minutes`; unique `(space_id, weekday)`; checks `min ≤ minutes ≤ max`                                                                                        |
| `calendar_events`      | `autoscale_mode` enum `locked \| fixed_length \| flexible`, nullable, no default. null = inherit: the series mode for an exception, Flexible otherwise. On a master it applies to the series, on an exception to that occurrence. Nullable so exceptions pulled from Google inherit the series mode. |
| new `autoscale_locks`  | `id`, `workspace_id`, `event_id` (series master, FK cascade), `from_date` date, `until_date` date null (null = open-ended). One occurrence = `from = until`.                                                                                                                                         |
| new `day_bounds`       | `workspace_id`, `weekday`, `default_start_minute`, `default_end_minute` (minutes from local midnight; end may be up to 1800 so a day can end after midnight, for example 24:00 or 01:30); PK `(workspace_id, weekday)`                                                                               |
| new `day_overrides`    | `workspace_id`, `date` (local `YYYY-MM-DD`), `start_minute`, `end_minute`, `applied_diff` jsonb null (undo payload for the last apply), `applied_at`; PK `(workspace_id, date)`                                                                                                                      |
| new `autoscale_pieces` | `event_id` (new one-off event created by a split, FK cascade), `source_event_id`, `date`; lets undo and repeat rescale find split pieces                                                                                                                                                             |
| `user_preferences`     | `sleep_mode` enum `derived \| blocks` default `derived`, `sleep_min_minutes` default 480                                                                                                                                                                                                             |

Effective mode for an occurrence, first match wins: event has no Space → `locked`; `organizerSelf = false` → `locked`; an `autoscale_locks` row covers the date → `locked`; the exception's `autoscale_mode`; the master's `autoscale_mode`; Flexible. The resolver is `resolveAutoscaleMode` in `@repo/api/todex` (`autoscale.ts`), shared by the API and the web. The lock date is the occurrence's original local date.

## Contracts

```ts
// packages/api/src/todex/autoscale.ts (shape, not final code)
type AllocationTier = "foundation" | "p1" | "p2" | "p3";
type AutoscaleMode = "locked" | "fixed_length" | "flexible";

type AutoscaleBlock = {
  key: string; // `${eventId}@${originalStartIso}` or eventId
  eventId: string;
  seriesEventId: string | null;
  originalStart: string | null;
  spaceId: string | null;
  mode: AutoscaleMode;
  start: string;
  end: string; // ISO
};

type RescaleRequest = {
  date: string;
  timeZone: string;
  start?: number;
  end?: number;
}; // minutes; omitted = current override/default

type RescaleChange =
  | { kind: "moved" | "resized"; key: string; from: Interval; to: Interval }
  | { kind: "split"; key: string; from: Interval; to: Interval[] }
  | { kind: "dropped"; key: string; from: Interval };

type RescalePreview = {
  planHash: string; // hash of input blocks + bounds; apply rejects on mismatch (409)
  changes: RescaleChange[];
  perSpace: {
    spaceId: string;
    allocated: number;
    before: number;
    after: number;
  }[];
  deficit: null | {
    minutes: number;
    bySpace: { spaceId: string; minutes: number }[];
  };
};
```

Routes (all `WorkspaceGuard`, Zod-validated like `calendar.controller.ts`):

| Method        | Path                                         | Body / query → result                                                                                                                                                                                                                                                                                    |
| ------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET / PUT     | `/calendar/distribution`                     | allocations, tiers and day bounds for the workspace; PUT replaces only the listed Spaces and weekdays                                                                                                                                                                                                    |
| GET           | `/calendar/autoscale-locks`                  | the workspace's date locks                                                                                                                                                                                                                                                                               |
| POST / DELETE | `/calendar/autoscale-locks/:eventId` / `:id` | `{ fromDate, untilDate \| null }` adds a lock on a series (400 for a one-off event); DELETE removes one                                                                                                                                                                                                  |
| GET           | `/calendar/overview?from&to&timeZone`        | `from`/`to` are local dates, inclusive, at most 31 days → per day: `{ date, weekday, spaces: [{ spaceId, allocated, planned, actual }] }` (minutes; Spaces with no time that day are left out)                                                                                                           |
| GET / PUT     | `/calendar/days/:date`                       | `{ startMinute, endMinute }` → `{ date, startMinute, endMinute, overridden }`; GET falls back to the weekday default; PUT saves the override (no rescale)                                                                                                                                                |
| POST          | `/calendar/autoscale/preview`                | `{ date, timeZone, startMinute?, endMinute? }` (both bounds or neither; neither = the date's saved bounds) → `RescalePreview` plus `dayStart`, `window` and the input `blocks` (key, event ids, title, Space, mode, minutes). `planHash` covers blocks, Spaces and window but not `now`. Writes nothing. |
| POST          | `/calendar/autoscale/apply`                  | `RescaleRequest & { planHash }` → `RescalePreview` (applied) or 409                                                                                                                                                                                                                                      |
| POST          | `/calendar/autoscale/undo`                   | `{ date, timeZone }` → restores `applied_diff`, re-queues the Google push                                                                                                                                                                                                                                |

Queue job `calendar-push`: `{ userId, workspaceId, eventIds: string[] }`, `jobId = autoscale-${workspaceId}-${date}-${appliedAt}`, 3 attempts with exponential backoff.

## Risks & unknowns

Verified in code:

- Exceptions (`seriesEventId` + `originalStart`, `cancelled`) and `upsertException` exist.
- `pushRow` uses `sendUpdates: "none"` and refuses `organizerSelf = false`.
- BullMQ queue/worker pattern exists.
- `execution_sessions.spaceId` exists.
- `expandRecurrenceStarts` lives in `@repo/api/todex`.
- The minimum timed event of 15 minutes is already enforced (`MIN_TIMED_EVENT_MS`).

Not verified / risky:

- **Split pieces of a recurring occurrence.** One occurrence can hold only one exception row, so a second piece has to be a new one-off event, and a new event gets pushed to Google as a separate event. Slice 6 owns this and tracks it in `autoscale_pieces`.
- **Events with only `rawRrule`** (Google rules that `rruleToRecurrence` can't parse) are not expanded today, not even on the web. The engine treats them as Locked and only sees their first instance. That is acceptable for v1.
- **Timezone.** The server stores no user timezone, and the web sends `deviceTimeZone()`. Autoscale requests carry `timeZone`, and `date` / `weekday` are resolved in it.
- **Gaps.** The PRD examples count gaps between blocks as free time (the 10:30 start example cuts only 0:15 although there were 1:45 of gaps). So a rescale packs blocks together and removes breaks. That matches the PRD, but users may notice it.
- **Google push failure** after commit leaves Google behind Todex. The worker retries, and `lastError` is already set on the integration and shown in the calendar status.
- Concurrent edit between preview and apply is handled by `planHash` → 409 → the web re-runs the preview.

## Slices

### Slice 1: Engine reproduces the PRD Thursday examples

- Scope: `autoscale-engine.ts` (pure) and its types; tests for all engine rules 1–9 and both PRD examples (start 10:30 → Software Growth −0:15; start 11:30 → Software Growth −0:30, Side Product −0:45), proportional same-tier cuts (5:1), P1 extend to cap, deficit with nothing applied, splitting around a Locked block with no piece under 15 minutes, blocks before `now` left untouched.
- Out of scope: DB, routes, UI.
- Depends on: none.
- Acceptance: `autoscale-engine.test.ts` passes. The fixtures are the PRD default day, with Work Warm Up given the Personal Space so it matches the examples' numbers.
- Verify: `pnpm --filter todex-api test -- autoscale-engine` and `pnpm --filter todex-api lint`
- Status: done

### Slice 2: Time Distribution page

- Scope: migration (`spaces.allocation_tier`, `time_allocations`, `day_bounds`), `GET/PUT /calendar/distribution`, `/calendar/distribution` page: Spaces × Mon–Sun minutes, tier, floor, cap, totals per Space and week, unallocated of 168 h, default day start/end per weekday. (R1, R5 defaults)
- Out of scope: planned-vs-allocation mismatch (Slice 4).
- Depends on: none (can run in parallel with Slice 1).
- Acceptance: edits persist after reload. Invalid floor/cap (`min > minutes` or `minutes > max`) is rejected with 400. The 168 h total is correct. The service has an API test.
- Verify: `pnpm --filter todex-api db:generate`, `pnpm --filter todex-api test`, `pnpm --filter todex-web test`, `pnpm verify:affected`, plus a manual check in the browser.
- Status: done

### Slice 3: Event modes and locks

- Scope: `calendar_events.autoscale_mode`, `autoscale_locks`, mode and lock-scope selector in the event view, lock icon, hand-moved instance auto-locks, effective-mode resolver (no Space or `organizerSelf = false` → Locked). (R3, R4)
- Out of scope: `task_schedule_slots.autoscaleMode` (see PRD deviations).
- Depends on: none.
- Acceptance: tests for the resolver order; dragging an occurrence sets Locked on its exception; a date-range lock covers exactly those dates; existing events read as Flexible.
- Verify: `pnpm --filter todex-api test -- calendar` and `pnpm verify:affected`
- Status: done

### Slice 4: Time overview (day panel, week totals, hover)

- Scope: `GET /calendar/overview`, day panel (allocated / planned / actual / left, over/under highlighted), week mode with unallocated of 168 h, block hover (Space, mode, share of the day allocation), planned-vs-allocation mismatch on the Distribution page. (R2, R10, R11)
- Depends on: 2, 3.
- Acceptance: for the fixture day the overview returns Software Growth 5:00 allocated / 5:30 planned. Actual equals the sum of execution sessions clipped to the day in `timeZone`.
- Verify: `pnpm --filter todex-api test -- overview` and `pnpm verify:affected`, plus a manual check.
- Built as: the Distribution page shows a "Planned this week" line under each Space (this week's planned minutes per weekday, colored when it differs from the allocation being edited). Block hover is the chip's `title`: Space · mode · duration of the day's allocation (share).
- Status: done

### Slice 5: Edit today's bounds → rescale preview

- Scope: `day_overrides`, `PUT /calendar/days/:date`, `autoscale-day.ts` (server-side expansion → engine input), `POST /calendar/autoscale/preview`, toolbar start/end editor, rescale prompt, ghost blocks, change list, panel before → after, deficit by Space. (R5, R6, R12, R14)
- Out of scope: writing changes.
- Depends on: 1, 3, 4.
- Acceptance: previewing touches no `calendar_events` rows (test). A recurring fixture series expands identically to the web's `eventBlocks()`. A deficit returns `deficit` and the Apply button is disabled.
- Verify: `pnpm --filter todex-api test -- autoscale` and `pnpm verify:affected`, plus a manual check.
- Built as: Apply is shown but disabled in this slice (with the reason: deficit, or not available yet); Slice 6 enables it.
- Status: done

### Slice 6: Apply, undo, Google batch push

- Scope: `apply` (one transaction: exceptions for moved/resized, cancelled exceptions for dropped, one-off events + `autoscale_pieces` for splits, `day_overrides.applied_diff`), `planHash` 409, `undo`, `calendar-push` queue + worker + `GoogleCalendarService.pushEvents`, repeat rescale starting from the current plan. (R8 persistence, R13, R15, Google sync rules)
- Depends on: 5.
- Acceptance: tests show that apply then undo restores the exact pre-apply rows; an apply with a stale hash returns 409; one job per apply lists only changed ids; nothing before `now` and no `organizerSelf = false` event is written; a second apply builds on the first.
- Verify: `pnpm --filter todex-api test -- autoscale` and `pnpm verify:affected --build`, plus a manual check with Google connected.
- Status: done. Notes:
  - `autoscale-apply.service.ts` re-runs the preview, compares `planHash` (409 on mismatch, 400 on a deficit), writes everything in one transaction, and saves `applied_diff = { before: rows, created: ids }` on the date's `day_overrides` row (created from the previewed bounds if missing). Undo deletes `created` and writes `before` back as it was.
  - Rows the engine should have pinned (someone else organizes the event, or it started the day before) are refused with 409 instead of written.
  - A dropped one-off is marked `cancelled` (the grid and overview already skip cancelled rows).
  - `calendar-push` queue + worker call `GoogleCalendarService.pushEvents`. In tests the queue is null, like the other queues.
  - Undo removes split pieces from Google but not removed exceptions (deleting one in Google would delete the occurrence); it re-pushes the restored rows instead. Google may keep a moved instance until the series is pushed again; this needs the manual check with Google connected.
  - The web panel's Apply is enabled when the day fits and something changes. A failed apply shows the server message and refreshes the preview. Success shows a toast with Undo.
  - Not done yet: the manual check with Google connected.

### Slice 7: Sleep minimum warning

- Scope: `user_preferences.sleep_mode`, `sleep_min_minutes`; derived sleep = today's end → tomorrow's start; a warning in the bounds editor and on the Distribution page when an edit drops below the minimum. (R7)
- Depends on: 2, 5.
- Acceptance: setting tomorrow's start so that sleep is 7:30 with an 8:00 minimum shows the warning; `blocks` mode is stored (see Open questions).
- Verify: `pnpm --filter todex-api test -- preferences` and `pnpm verify:affected`
- Status: done. Notes:
  - `user_preferences.sleep_mode` (`derived` | `blocks`, default `derived`) and `sleep_min_minutes` (0–960, default 480), migration 0050. `blocks` is stored only.
  - `sleepWarning` / `shortNights` in `time-distribution-helpers.ts` compute derived sleep (a day's end → the next day's start; missing weekdays use the default bounds).
  - The toolbar bounds editor warns as you type, using tomorrow's bounds. The Distribution page lists each weekday night under the minimum below the Day end row.
  - No settings UI yet for the minimum or the mode; both can be set through `PATCH /v1/preferences`.

### Follow-up slices (agreed 2026-12-04, after a UX review)

**Slice 8: Quick UX fixes and toolbar**

- Status: done (not yet checked in the browser). During a preview the grid shows one day, derived from state, so the saved day count is kept. Undo stays available as an "Undo rescale" button next to the day-bounds chip until any event changes.
- Rename the Foundation tier to P0: enum value `foundation` → `p0` (migration `ALTER TYPE ... RENAME VALUE`), plus labels.
- The drag-selection on the grid uses the foreground colour (dashed border, faint fill) instead of purple.
- Toolbar regrouped so it fits on one line on a 14″ screen:
  - `‹ Today ›` sits next to the date title.
  - A `View ▾` menu holds Planned/Actual/Both and the number of days.
  - Schedule | Time become one two-button switch.
  - The day-bounds chip becomes the rescale entry: the bounds editor plus "Rescale rest of today".
  - Distribution moves into a `⚙` menu.
  - Buttons become icons with tooltips below ~1280px.
- The rescale panel:
  - The header shows now–end.
  - Undo for the last apply stays available until the next change, not just in a toast.
  - The grid switches to the day view while a preview is open.
  - Before → after values are labelled (allocated, over-allocation, the tier that was cut).
  - A deficit offers "End at HH:MM instead".
  - The Apply note is no longer hidden by the floating button.

**Slice 9: Day anchored to events**

- Status: done.
  - `day_bounds.start_anchor_event_id` / `end_anchor_event_id` (migration 0052) must be series masters; `GET /calendar/days/:date?timeZone=` resolves them. The start is the first occurrence of the start anchor that day; the end is the first occurrence of the end anchor between 12:00 and 06:00 next day. An override still wins, and without a time zone the fixed times are used.
  - The Distribution page sets one anchor for every weekday.
  - Changing today's anchor occurrence shows a "Preview rescale" toast.
- `day_bounds` per weekday can use a series as its start (e.g. Wake Up) and, optionally, its end (e.g. Sleep) instead of a fixed time.
- That day's occurrence sets the bound; without one, the fixed time is used. The anchor events are always Locked.
- Moving today's anchor offers "Your day starts H:MM later — preview rescale?" and never applies anything by itself.
- Derived sleep uses the anchor events when there are any.

**Slice 10: Event buffers**

- Status: done (not yet checked in the browser).
  - Migration 0053.
  - The engine block carries `buffer` minutes, and Space totals leave them out.
  - A buffered Flexible event is planned as Fixed length; `toEventChanges` maps changes back to the event's own times.
  - Day blocks are now sorted by start, so the plan hash doesn't depend on row order.
  - The editor sets travel before/after on the series. Exceptions created earlier keep the buffers they were copied with.
- `calendar_events.buffer_before_minutes` / `buffer_after_minutes` (default 0), set on the series and inherited by occurrences.
- The engine treats buffer + event + buffer as one block that never shrinks its buffers.
- Only the event itself counts toward its Space; travel counts toward none.
- The grid draws buffers as faint striped extensions.
- No global buffer between blocks: work blocks already include their pauses.

## PRD deviations

1. **`task_schedule_slots.autoscaleMode` and `autoscale_locks.targetType = task_slot` are dropped from v1.** The PRD's own Scope Out excludes standalone task slots, so nothing would read them. Proposed PRD edit: move both to v2.
2. **`day_bounds` / `day_overrides` store minutes from local midnight, not times, and `end` may pass 24:00.** "00:00" as the default end really means the next midnight. Proposed PRD edit: note that day end may be after midnight.
3. **`autoscale_locks` holds occurrence and date-range locks, and the series lock is `autoscaleMode = locked` on the master.** This avoids creating no-op exceptions that would get pushed to Google.
4. **New `autoscale_pieces` table**, which the PRD doesn't list. It is needed for split blocks (R8) and undo (R15).
5. **Phasing says "anchors, Start day".** v1 here has no anchors and no detected start, which matches the PRD's Decisions. Proposed PRD edit: reword Phasing v1.

## Open questions (proposed default in brackets)

1. **A block in progress at `now`**: can it shrink or move? [Treat it as Locked until its end.]
2. **Sleep `blocks` mode**: how should the engine use explicit sleep blocks? [v1 stores the preference and warns from derived sleep only; the engine ignores `blocks` mode until v2.]
3. **Spaces without a tier** that have Flexible events: [cut them as P3.]
4. **Earlier start than default**: the extra time goes to P1 up to the cap. Is a P1 block extended in place, or does a new block get created? [Extend the last P1 block of the day in place.]
5. **Split pieces in Google**: is a second one-off event in Google acceptable for a split occurrence? [Yes; it is deleted on undo.]

## Slice 11 — Editing polish

- Editing a repeating event (quick menu, drag, resize, full editor) asks: This event / This and following events / All events. "Following" (`scope: "following"`) ends the series the day before the occurrence and starts a new series there with the change; count-limited series keep the remaining count. Google-only (`rawRrule`) series don't offer "following". "All events" shifts the series by the same amount the occurrence moved.
- Quick menu: title, date, start – end with a duration in hours and minutes, space and repeat; RSVP only for invites.
- The toolbar collapses labels by its own width (side panel open), and the grid calls FullCalendar `updateSize()` when its box resizes (sidebar collapsed).
- The toolbar's day popover has "Day starts with / Day ends with", saved for every weekday like the Time distribution page.
