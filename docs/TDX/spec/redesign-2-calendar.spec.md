# Redesign 2 — Calendar: Tech Spec

PRD: none (scope confirmed by the user on 2026-12-22) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html). It is a single-file prototype with no `data-screen` markers, so this spec refers to its functions and CSS blocks by name. The final calendar is `vCalendar` and `.calp`; the older `.calv` / `.calh` blocks are dead. | System Design: none, because no service, boundary or datastore is added.
Status: approved

## Scope

### Scope In

- **Header and toolbar as in v9.** Header: title, date range picker, ‹ Today ›, New. Toolbar: Day / [n] days / Week, Planned / Actual / Both, zoom, Filter, To schedule, Time, ⋯.
- **Days:** 1 to 14, default 3. Both mode shows at most 2 days.
- **Zoom:** six steps. The time at the centre of the view stays in place.
- **All-day row:** collapsible, and shows tasks due that day.
- **12/24h setting,** stored on the account and applied across todex-web.
- **Filters:** Events, Tasks, Task scope in events (off by default), Spaces.
- **Side column:** a mini month, collapsed by default, above To schedule or Time.
- **Popovers** create and edit events and tasks. They replace the right-hand event and task panels.
- **Context menus:** Start session, Add tasks to block, Save as reusable block, New task here, New event here.
- **URL:** Calendar lives at `/calendar`.

### Scope Out

- No data or backend exists: Google busy blocks, several Google calendars, block-start reminders, editing tracked time.
- Other Redesign 2 areas: templates and "@" in descriptions (`redesign-2-knowledge-templates`), week starting on Sunday, a redesign of the Time distribution page.
- Autoscale rules do not change.
- **Colors in Google:** events, "[Task]" events and upcoming repeats take the Google color closest to their Space's (`GOOGLE_COLOR_ID`; Google allows only its own 11). An event without a Space keeps its Google color. A new Space color reaches Google with the next sync.
- **Arrows:** ‹ › move by the number of days shown: a week in the 7-day view, one day in the day view.
- **Loading:** the calendar loads at least two weeks on both sides of the shown days (`calendar-window.ts`), so moving by days or a week mostly asks for nothing.
- Features that v9 does not draw stay: copy, cut, paste, multi-select, copy link, keyboard shortcuts, participants, buffers, autoscale locks, meeting links, rescale preview, session details.

### Feature-level acceptance

- At 1440, 1280 and 1024px Calendar matches v9 `vCalendar`. The page never scrolls; only the time grid does.
- Days, mode, zoom, filters and collapsed states survive a reload.
- Switching to 12-hour changes times in the grid, popovers, menus, Overview and Execution.
- Every old `/planning/calendar` link still opens the same thing.
- Drag, resize, multi-select, copy and paste, RSVP and rescale work as before.

## Approach

**FullCalendar stays.** It already provides drag, resize, selection and external drop. A hand-built grid like the prototype's would mean rewriting all of them.

- Hour height is a CSS variable on the calendar root. `updateSize()` runs after it changes.
- The hand-written view map is replaced by views generated for 1 to 14 days.
- The custom overlap layout sets only `left` and `width`, so zoom should not affect it. Slice 1 checks this first, because it is the riskiest assumption.

**View state is per device; time format is per account.** Zoom, filters and collapsed states join the existing `todex.calendar.*` keys in `localStorage`. A day count that is already stored is kept, so only new devices get 3.

**One time formatter.** `lib/time-format.ts` replaces the local formatters. Native `<input type="time">` follows the browser locale and ignores the setting, so calendar popovers get a text `TimeField` that accepts both formats.

**One popover per block.** `QuickCard` gains an expanded state (360px to 500px). The fields of `CalendarEventView` move into it. The right-hand slot keeps only rescale, session details and the side column.

- Rejected: restyling the side panel. It is cheaper, but the user chose the v9 popover.
- An outside click closes a popover only when nothing has changed. With unsaved changes, only ✕ or Esc discards them. This is a user decision.

**Dragging over an empty slot creates an event,** as today. v9 creates a task there; the user chose the event. The type switch stays in the popover.

**The column is added to the initial migration.** By user decision there is no new migration file. Edit `0000_init.sql` and its snapshot, as `redesign-2-shell` did.

## Changes by area

**`packages/api/src/todex/user-preferences.ts`**: `timeFormat`.

**`apps/todex-api`**: `src/db/schema.ts`, `drizzle/0000_init.sql`, `drizzle/meta/0000_snapshot.json`, `src/modules/preferences/preferences.service.ts` and its test.

**`apps/todex-web/src/app/calendar/`**

- `calendar-toolbar.tsx`: rebuilt on `PageHeader` and `SegmentedControl`.
- `calendar-day-bounds.tsx`: its form opens from the ⋯ menu. "Undo rescale" stays visible in the toolbar after an apply.
- `calendar-grid.tsx`: 1,534 lines today. Move code out as slices touch it; do not add to it.
- New `calendar-view-state.ts`: storage keys, parsing, zoom steps, day-count rules. Pure, with tests.
- New `calendar-filter-menu.tsx`, `calendar-options-menu.tsx`, `calendar-mini-month.tsx`, `calendar-side-column.tsx`.
- `calendar-event-preview.tsx` and `calendar-draft.tsx`: gain the expanded state.
- Deleted once replaced: `calendar-event-view.tsx`, `calendar-task-view.tsx`, and the composer state in `calendar-provider.tsx`.

**Routes**

- `app/planning/calendar/**` moves to `app/calendar/**`. The current redirect pages under `app/calendar` are deleted.
- `next.config.ts` redirects the old paths.
- `planning-layout.tsx` drops its calendar special case.

**Settings**: `calendar-module-settings.tsx` gets the Time format control.

## Contracts

```ts
// packages/api/src/todex/user-preferences.ts
export const TIME_FORMATS = ["24h", "12h"] as const;
// UserPreferencesSchema
timeFormat: z.enum(TIME_FORMATS); // default "24h"
```

```sql
-- 0000_init.sql, "user_preferences"
"time_format" text DEFAULT '24h' NOT NULL
```

```ts
// apps/todex-web/src/lib/time-format.ts
formatTimeOfDay(date: Date, timeFormat: TimeFormat): string; // "14:30" | "2:30 pm", "2 pm" on the hour
formatMinuteOfDay(minutes: number, timeFormat: TimeFormat): string; // wraps past midnight
parseTimeOfDay(text: string): number | null; // accepts "14:30", "2:30 pm", "2pm"

// apps/todex-web/src/lib/use-time-format.ts, apart from the pure functions so their tests need no env
useTimeFormat(): TimeFormat; // "24h" while preferences load
```

```ts
// apps/todex-web/src/app/calendar/calendar-view-state.ts
export const HOUR_HEIGHTS = [36, 44, 52, 64, 80, 100] as const; // 52 is 100%
export const DEFAULT_DAY_COUNT = 3;
export const MAX_DAY_COUNT = 14;
export const MAX_BOTH_DAY_COUNT = 2;
```

| `localStorage` key                                        | Value                            | Default   |
| --------------------------------------------------------- | -------------------------------- | --------- |
| `todex.calendar.mode`, `.dayCount`, `.dayCountBeforeBoth` | existing; `dayCount` is now 1–14 | `3` days  |
| `todex.calendar.customDayCount`                           | 2–14 except 7, the `[n]` field   | `3`       |
| `todex.calendar.hourHeight`                               | one of `HOUR_HEIGHTS`            | `52`      |
| `todex.calendar.filters`                                  | `CalendarFilters` as JSON        | see below |
| `todex.calendar.allDayCollapsed`                          | `true` or `false`                | `false`   |
| `todex.calendar.miniMonthOpen`                            | `true` or `false`                | `false`   |

```ts
interface CalendarFilters {
  events: boolean; // true
  tasks: boolean; // true
  taskScope: boolean; // false
  hiddenSpaceIds: string[]; // []
}
```

The Filter badge counts each hidden Space, plus one for each of the three switches that differs from its default.

Redirects in `next.config.ts`, all `permanent: false`; Next keeps the query string:

- `/planning/calendar` → `/calendar`
- `/planning/calendar/:path*` → `/calendar/:path*`

Existing contracts reused as they are:

- `todexClient.calendar.events.get(eventId)`
- `todexClient.calendar.templates.create`: `title`, `durationMinutes` (15 to 1440), `description`, `taskScope`, `spaceId`
- `todexClient.execution.execute({ taskIds })`: returns 400 for tasks from several Spaces or when a session is already running
- `Task.dueDate`: already present on the provider's `tasks`

## Risks & unknowns

**Verified in code**

- `selectedEvent` is searched only in the loaded range, so a link to an event on other dates opens nothing. Slice 7 fixes it.
- `tasks` in `CalendarProvider` covers every Space, so due tasks and To schedule need no new request.
- `TasksProvider` returns `none` outside `/planning`, so Calendar at `/calendar` stops fetching board lists it does not use.
- `calendar-task-card.tsx` and `calendar-task-view.tsx` import from `app/planning`. They do not use its layout providers.

**Not verified**

- FullCalendar may enforce a minimum slot height. At 36px per hour a half-hour slot is 18px, and label line height may push it up.
- Block text at 14 columns and 1024px. v9 hides secondary text from 8 columns (`.calp.dense`).
- Whether FullCalendar's all-day row can shrink to the collapsed height without its own minimum showing.

**Local databases**

- Drizzle does not re-run an edited `0000_init.sql`. After Slice 4 an existing local database lacks `time_format` and preferences requests fail.
- Reset it with `pnpm docker:todex:clean`, then `pnpm docker:todex`. **This deletes all local Todex data.** To keep the data, run `ALTER TABLE user_preferences ADD COLUMN time_format text DEFAULT '24h' NOT NULL;` instead. `implement` must ask before doing either.

## Slices

### Slice 1: v9 header and toolbar with 1–14 days and zoom

- Scope:
  - `PageHeader` with the date range picker, ‹ Today › and New as the only white button.
  - Toolbar: Day / [n] days / Week, Planned / Actual / Both, zoom, Filter, To schedule with its count, Time, ⋯.
  - Filter keeps today's Events and Tasks switches.
  - ⋯ holds Plannable hours, Time distribution and Calendar settings.
  - Generated views for 1–14 days; `calendar-view-state.ts`; persistence.
  - Zoom keeps the centre time in place. ⌘+ and ⌘− are not bound, because they are browser zoom.
  - Below 1180px toolbar buttons show icons only.
- Out of scope: block styling, all-day row, new filters, side column.
- Depends on: none
- Read first:
  - `app/calendar/`: `calendar-toolbar.tsx`, `calendar-grid.tsx` (component state, `<FullCalendar>` props, `CALENDAR_VIEWS`), `calendar-provider.tsx` (state and storage), `calendar-day-bounds.tsx`, `calendar-overlap.ts`, `calendar.css`
  - `components/shell/page-header.tsx`, `components/segmented-control.tsx`
  - v9: `vCalendar`, `calZoom`, `setDays`, `calRange`, `.calp .secs`, `.zgrp`, `.cdays`
- Acceptance:
  - typing 14 in `[n]` shows 14 days; 0 and 20 are clamped to 1 and 14;
  - entering Both from 3 or more days shows 2, and leaving restores the earlier count;
  - at the smallest and largest zoom a dragged block lands on the 15-minute slot under the pointer;
  - overlapping events sit side by side at every zoom step and at 14 days;
  - a reload restores days, mode and zoom; a stored count of 7 is kept.
- Tests: `calendar-view-state.test.ts`: `clamps day count`, `caps both mode at two days`, `restores the count after both`, `ignores invalid stored values`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check at 1440, 1280 and 1024px.
- Status: done

### Slice 2: v9 grid, blocks and all-day row

- Scope:
  - Grid frame, day headers, hour lines, now line and shaded time outside plannable hours.
  - Block styles for events, tasks, sessions, declined and maybe. Dense style from 8 columns.
  - All-day row with a collapse button. Collapsed, each day that has items shows the first one, plus "+N" for the rest; a click on "+N" expands the row. Collapsing never redraws the grid.
  - Open tasks appear in the all-day row on their due date with a "Due" label. They are read-only there: no drag, no resize.
- Out of scope: popover changes. Clicking a due task opens the current task card or panel.
- Depends on: 1
- Read first:
  - `app/calendar/`: `calendar.css`, `calendar-blocks.ts`, `calendar-grid.tsx` (`DayHeader`, `CalendarChip`, the `<FullCalendar>` props), `calendar-overlap.ts`, `calendar-day-bounds.tsx`
  - v9: `evHtml`, `ttHtml`, `actHtml`, `adCell`, `.calp` from "v9 calendar page" to "all-day collapse"
- Acceptance:
  - the page does not scroll at any zoom; the grid does;
  - a task due on a visible day shows once in that day's all-day cell, and Done and Cancelled tasks do not show;
  - the collapsed state survives a reload;
  - rescale preview, buffers, locks and cut blocks are still recognisable.
- Tests: `calendar-blocks.test.ts`: `adds due tasks to the all-day row`, `skips closed tasks`, `leaves one block and a count per collapsed day`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual check against v9.
- Status: done

### Slice 3: Calendar lives at `/calendar`

- Scope:
  - Move the routes, including `events/[eventId]` and `distribution`; add the redirects.
  - Update every link, `shell-pages.ts`, `shell-routes.ts`, the mention hrefs and the module guard.
  - Remove the calendar special case from `planning-layout.tsx`.
- Out of scope: event links outside the loaded range (Slice 7).
- Depends on: none
- Read first:
  - `app/planning/calendar/**`, `app/calendar/page.tsx`, `app/calendar/layout.tsx`, `app/calendar/events/[eventId]/page.tsx`
  - `app/planning/planning-layout.tsx`, `next.config.ts`, `components/shell/shell-pages.ts`, `components/shell/shell-routes.ts`
  - the output of `rg "planning/calendar" apps/todex-web/src`
- Acceptance:
  - `/planning/calendar`, `/planning/calendar/distribution`, `/planning/calendar/events/:id?occurrence=…` and `/planning/calendar?task=…` land on the same path under `/calendar` with the query kept;
  - with Calendar off, `/calendar` opens Overview and `/calendar/events/:id` still opens the event;
  - the sidebar item, breadcrumbs and tab label say Calendar;
  - `rg "planning/calendar" apps/todex-web/src` finds nothing.
- Tests: update `shell-routes.test.ts`, `shell-tabs.test.ts` and `editor-mentions.test.ts`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

### Slice 4: 12-hour and 24-hour time

- Scope:
  - `timeFormat` in the schema, the initial migration, its snapshot and the preferences service.
  - `lib/time-format.ts` and `TimeField`.
  - The switch in ⋯ and in Settings → Calendar.
  - Calendar, Overview, Execution and the agent widget use the shared formatter. Execution's `formatClock(totalSeconds)` is a stopwatch and does not change.
- Out of scope: native time inputs outside Calendar (`task-pickers.tsx`, `execution-session-list.tsx`, `create-menu.tsx`).
- Depends on: 1
- Read first:
  - `packages/api/src/todex/user-preferences.ts`; `apps/todex-api/src/modules/preferences/`; `userPreferences` in `src/db/schema.ts`
  - `app/settings/calendar-module-settings.tsx`, `use-calendar-enabled.ts`
  - `app/calendar/`: `time-distribution-helpers.ts` (`formatClock`, `parseClock`), `calendar-actual.ts`, `calendar-task-events.ts`, `calendar-task-events-picker.tsx`, `calendar-rescale-helpers.ts`, `calendar-rescale-panel.tsx`, `calendar-day-bounds.tsx`, `calendar-when.tsx`, `calendar-panel-ui.tsx` (`DateTimeValue`, `TimeInput`), `time-distribution-page.tsx`
  - `app/overview/overview-sections.tsx`, `app/execution/execution-session-list.tsx`, `components/agent-widget.tsx`
  - "Local databases" under Risks
- Acceptance:
  - switching in ⋯ changes the grid axis, blocks, popovers and the now label without a reload, and Settings shows the same value;
  - Overview and Execution show the chosen format;
  - `TimeField` accepts `14:30` and `2:30 pm` in either format and restores the last value on invalid input;
  - `apps/todex-api/drizzle` contains no new migration file.
- Tests: `time-format.test.ts`: `formats midnight and noon`, `wraps past midnight`, `parses both formats`, `rejects invalid text`; a default and an update case in `preferences.service.test.ts`.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

### Slice 5: Filters by Space and task scope

- Scope:
  - The v9 Filter menu without "Busy from Google Calendar"; the badge; "Show all Spaces"; persistence.
  - Task scope lists an event's tasks inside its block when the block is tall enough. A click opens the task.
  - Hidden Spaces hide events, tasks, due tasks and sessions. Events with no Space always show.
- Depends on: 1
- Read first:
  - `app/calendar/`: `calendar-toolbar.tsx`, `calendar-blocks.ts` (`visibleBlocks`), `calendar-provider.tsx` (`visibility`), `calendar-grid.tsx` (`CalendarChip`, `previewTaskScope`)
  - v9: the `calfilter` menu, `fc` in `vCalendar`, `tk` in `evHtml`
- Acceptance:
  - hiding a Space removes its blocks in Planned, Actual and Both, and the badge shows 1;
  - task scope is off on first use;
  - filters survive a reload, and the id of a deleted Space is ignored and not counted.
- Tests: `calendar-blocks.test.ts`: `hides blocks of hidden spaces`, `keeps events without a space`; `calendar-view-state.test.ts`: `counts active filters`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 6: Side column with mini month

- Scope:
  - A column with the mini month above To schedule or Time.
  - Mini month: collapsed shows the month and range; open shows Space colour dots for days in the loaded range, today, and the visible range. A click moves the grid.
  - To schedule: tabs Tasks and Blocks. Tasks from all Spaces are grouped by Space with total time. Search, and creating, editing and deleting blocks, stay.
  - Restyle Time.
- Out of scope: the logic of rescale and session details. They take the column's place while open, as today.
- Depends on: 1
- Read first:
  - `app/calendar/`: `calendar-schedule-panel.tsx`, `calendar-day-panel.tsx`, `calendar-toolbar.tsx` (`MiniMonth`), `calendar-panel-ui.tsx` (`PANEL_ASIDE`, `PanelHeader`)
  - the calendar layout file (`CalendarSideSlot`)
  - v9: `miniMonth`, `schedPanel`, `timePanel`, `.calp .cside`
- Acceptance:
  - the mini month is collapsed on first use and its state survives a reload;
  - a task dragged from any Space group is scheduled at the drop slot and leaves the list;
  - the toolbar count equals the number of tasks listed with an empty search;
  - at 1024px with the column open the toolbar does not wrap or cut off a control.
- Tests: grouping and count helpers: `groups unscheduled tasks by space`, `skips tasks linked to an event`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 7: One popover to create and edit events

- Scope:
  - Collapsed and expanded states. The type switch or type label, delete, expand and close sit above the title.
  - Expanded holds every field of `EventEditor` and `CreateEventEditor`: all day, participants, buffer, autoscale rows and locks, description, task scope, meeting link.
  - New opens it at the next free slot. Dragging over a slot opens it as an event.
  - An event link loads the event with `events.get` when it is outside the loaded range, moves the grid there and opens the popover.
  - The outside-click rule from Approach.
  - Delete `calendar-event-view.tsx` and the composer.
- Out of scope: the task popover for existing tasks (Slice 8).
- Depends on: 2, 3
- Read first:
  - `app/calendar/`: `calendar-event-view.tsx`, `calendar-event-preview.tsx`, `calendar-draft.tsx`, `calendar-panel-ui.tsx` (`QuickCard`, `PopupExit`), `calendar-card-fit.ts`, `calendar-autoscale.tsx`, `calendar-task-scope.tsx`, `calendar-provider.tsx`, `calendar-grid.tsx` (selection, `eventClick`, overlays)
  - the calendar layout file (`CalendarSideSlot`)
  - v9: `renderCP`, `.cpop`, `.cph3`
- Acceptance:
  - every field editable in the old event panel is editable in the expanded popover;
  - expanding or collapsing keeps unsaved values and keeps the popover on screen at 1024px;
  - with unsaved changes an outside click keeps the popover open, and ✕ and Esc discard; with no changes an outside click closes it;
  - editing a repeating event still asks which occurrences to change;
  - an event the user does not organise is read-only except Going;
  - a link to an event three months away opens it, and a link to a deleted event shows an error toast and the calendar;
  - ⌘⇧Enter still saves and notifies guests.
- Tests: `calendar-popover.test.ts`: `outside click keeps a dirty popover`, `outside click closes a clean popover`, `event link outside the range moves the grid`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

### Slice 8: Task popover replaces the task panel

- Scope:
  - The Slice 7 frame for tasks: the fields of `TaskFieldRows`, expanded with the read-only description, Open task, Remove from calendar, Delete task.
  - `?task=` links and due tasks open it. An unscheduled task opens centred over the grid.
  - Delete `calendar-task-view.tsx`.
  - `apps/todex-api`: retiring a slot of a repeating task leaves the later occurrences scheduled, and a retired slot no longer blocks a new one at the same time.
- Out of scope: editing the description in the calendar.
- Depends on: 7
- Read first:
  - `app/calendar/`: `calendar-task-view.tsx`, `calendar-task-card.tsx`, `calendar-task-helpers.ts`, `calendar-provider.tsx` (`updateTask` and its slot handling), the Slice 7 popover
  - `app/planning/delete-task-dialog.tsx`
  - v9: `renderCP` for `kind === 'task'`, `cpDelete`
- Acceptance:
  - Remove from calendar retires only the clicked slot, and the task stays in Planning;
  - Delete task asks for confirmation, and asks for the scope when the task repeats;
  - Open task goes to the task in its Space;
  - a link to a missing task shows an error toast.
- Tests: `calendar-task-card.test.ts`: `removing a slot keeps the task's other slots`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 9: Block and slot context menus

- Scope:
  - One event: Open, Start session, Add tasks to block, Going, Save as reusable block.
  - Empty slot: New task here, New event here, Place from To schedule, Paste.
  - One task: Open, Open in a new tab, Start session.
  - Existing entries and shortcuts stay. With several blocks selected, only the existing bulk entries show.
  - Start session shows only when the event has a Space and at least one open task. It sends only open tasks.
- Out of scope: "Start plannable hours here", Edit tracked time, Delete entry.
- Depends on: 6, 7
- Read first:
  - `app/calendar/`: `calendar-context-menu.tsx`, `calendar-grid.tsx` (`openContextMenu`, `rsvpBlocks`, `previewTaskScope`), `calendar-provider.tsx` (`createTemplate`)
  - `app/execution/execution-commands.ts`; `components/shell/` (`OpenMenu`, opening a tab)
  - v9: `ctxEvent`, `ctxSlot`, `presetEv`
- Acceptance:
  - Start session starts one session with the block's open tasks and opens Execution; if one is already running, the API error shows as a toast;
  - Save as reusable block creates a block with the same title, length, Space, description and tasks, and To schedule opens on Blocks;
  - New task here and New event here open the popover with that type at that slot;
  - the menu stays on screen at the bottom and right edges.
- Tests: `calendar-context-menu.test.ts`: `offers start session only with open tasks`, `builds a reusable block from an event`.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

## PRD deviations

There is no PRD for this feature. It changes these earlier decisions, confirmed by the user on 2026-12-22:

1. [calendar-planned-vs-actual.prd.md](../prd/calendar-planned-vs-actual.prd.md): days go from 1–7 with default 7 to 1–14 with default 3, and the Day / Week control returns. The 2-day limit in Both stays.
2. `/planning/calendar` stops being the main address; `/calendar` replaces it.

It differs from v9 in these places:

1. Dragging over an empty slot creates an event, not a task.
2. Both mode is limited to 2 days.
3. An outside click does not close a popover with unsaved changes.
