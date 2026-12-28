# Redesign 2 — Overview, Settings and Spaces: Tech Spec

PRD: none (the user asked for specs and implementation of all remaining Redesign 2 areas on 2026-12-22, without a separate approval of each draft) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html), referenced by function and CSS class; the later definition wins | System Design: none (one additive column)
Status: done

## Scope

### Scope In

- **Spaces:** an icon per Space, one dialog to create and edit a Space (icon, color, folder, sections, daily time), one to create and edit a folder with its Spaces.
- **Overview:** the queue, Inbox and next block; the plan of today and tomorrow against the time of the day; goals; the counters of today.
- **Settings:** sections with their own address, and the defaults of a session.
- The number of queued tasks next to Execution in the sidebar.

### Scope Out

Shown in v9, but nothing behind them exists yet. A control that does nothing is worse than none:

- inviting members;
- light theme: shown as an option, disabled;
- GitHub and Slack: listed under Integrations as coming later.

Photo and logo upload, deleting an account or a workspace, and the remaining Preferences, Calendar, AI & MCP and Shortcuts options were out at first and are built now. Images are small data URLs in the database, as there is no file storage.

Also out:

- editing the sections of an existing Space in the dialog. The board renames, moves and deletes them and moves their tasks; a comma-separated list cannot tell a rename from a delete.
- "Continue Work", "Upcoming", "Needs Organizing" and "Knowledge" on Overview: not in v9.

### Feature-level acceptance

- At 1440 and 1024px the pages match v9 `vOverview`, `vSettings`, `spaceModal`, `folderModal`, except for Scope Out.
- Existing behavior stays: every setting that exists today, the Google connect flow and its return, one-time display of an MCP token, the module switches for Calendar, Counters and AI.

## Approach

**The icon is a new nullable column, not `emoji`.** `spaces.emoji` is free text that clients may have filled. `icon` is an enum of a large set (`SpaceIconSchema`) without the icons the app's own pages use; a Space without one keeps the board icon. New Spaces start with `rocket`.

**`SpaceTile` takes the Space.** Some 20 places draw a tile from a color. They pass the Space, or its icon next to the color, so an icon change shows everywhere.

**Daily time writes the time distribution,** the same seven rows the Time distribution page edits. When the weekdays differ, the dialog says so and links there instead of overwriting them.

**Overview has its own read of the day.** It asks for the tasks scheduled on the shown day, as the Today page does. The time of the day is the sum of the distribution for that weekday; without Calendar there is no such number, and the card shows only the planned time.

**The plan card selects tasks for the queue** and marks them done; priority and estimate change in place, as in the task list. Every other change happens on the task, which a click opens.

**`/planning` leads to Overview.** v9 has no Planning home, the sidebar has not linked to it since the shell slice, and Overview takes over its job. The Today and Tomorrow pages are deleted too: the plan card shows both days (see Addresses in [redesign-2-shell.spec.md](./redesign-2-shell.spec.md)).

**Settings sections are a query, `/settings?section=calendar`,** so a link opens the right one and Back works. Session defaults stay in the browser with the other session settings: sound and vibration depend on the device.

- Rejected: moving session settings to `user_preferences`. It needs a migration and an API for something that is per device by nature.

## Changes by area

- `packages/api/src/todex/space.ts`: `icon`, `SPACE_ICONS`; `sections` on create.
- `apps/todex-api`: `spaces.icon` (in the initial migration), `db/mappers.ts`, `modules/spaces/spaces.service.ts`.
- `apps/todex-web/src/app/planning`: `space-tile.tsx`, `space-dialogs.tsx`, new `space-form-dialog.tsx`, `folder-form-dialog.tsx`; `page.tsx` becomes a redirect.
- `apps/todex-web/src/app/overview`: new `overview-plan.tsx`, `overview-stats.tsx`, `overview-goals.tsx`, `overview-counters.tsx`; `overview-day.ts` keeps what the plan needs; the old sections and `overview-chapters.ts` are deleted.
- `apps/todex-web/src/app/settings`: a layout with section links and one file per section; `apps/todex-web/src/app/execution/session-preferences.ts` gains `clock` and `goalMinutes`.
- `apps/todex-web/src/components/shell`: Space icons and the queue count in the sidebar.

## Contracts

```ts
export const SPACE_ICONS = ["briefcase", "spark", "heart", "book", "target", "calendar", "knowledge", "bolt"] as const;

// SpaceSchema gains
icon: SpaceIcon | null; // null: the board icon

// CreateSpaceBodySchema gains
icon?: SpaceIcon | null;
sections?: string[]; // 1..20 names of 1..200, unique; the first is the default section. Without it: "General".

// UpdateSpaceBodySchema gains
icon?: SpaceIcon | null;

// Browser storage "todex.execution.preferences" gains
clock: "timer" | "stopwatch"; // default "timer"
goalMinutes: number | null;   // null: the sum of the estimates
```

## Risks & unknowns

- The number of tiles that need the icon. Slice 1 finds them all through the type of `SpaceTile`.

## Slices

### Slice 1: Space icons and dialogs

- Scope: the column and contracts; `SpaceTile` everywhere, the sidebar included; the Space, folder and delete dialogs.
- Out of scope: Settings.
- Depends on: none
- Read first: `planning/space-dialogs.tsx`, `planning/space-tile.tsx`, `modules/spaces/spaces.service.ts`, `calendar/time-distribution-helpers.ts`; v9 `spaceModal`, `folderModal`, `renderModal`.
- Acceptance:
  - a Space is created with an icon, color, folder, sections and daily time, and opens; an edit changes all but the sections;
  - different times per weekday are not overwritten by an edit;
  - a folder is created and edited with its Spaces;
  - deleting a Space asks for its name and says what goes with it.
- Tests: `spaces.db.test.ts`: `creates a Space with its sections`, `changes the icon`.
- Verify: `pnpm --filter todex-web test`, `pnpm --filter todex-api test`, `pnpm verify:affected --build`.
- Status: done

### Slice 2: Overview

- Scope: the Overview page, the redirect of `/planning`, the queue count in the sidebar.
- Out of scope: the Today and Tomorrow pages.
- Depends on: slice 1
- Read first: `overview/*`, `execution/use-day-capacity.ts`, `execution/execution-commands.ts`, `planning/goals/goal-rows.tsx`, `planning/counters/counter-row.tsx`; v9 `vOverview`, `dayBlock`, `oRow`, `nextBlock`.
- Acceptance:
  - the three cards show the queue, the Inbox and the next event or task of today, and lead there;
  - the plan switches between today and tomorrow, groups by Space and compares with the time of the day and of each Space, over it included;
  - selected tasks go to the queue together; a click opens the task;
  - goals in work and the counters of today are shown and can be marked;
  - empty, loading and failed states of each card are independent.
- Tests: `overview-day.test.ts`: `sums the plan per Space`, `finds the next block`, `picks the goals in work`.
- Verify: as slice 1.
- Status: done

### Slice 3: Settings

- Scope: the section layout; Account, Workspace, Preferences, Spaces & folders, Calendar, Execution, Counters, Todex AI & MCP, Keyboard shortcuts; session defaults; links from the account and workspace menus.
- Out of scope: see Scope Out.
- Depends on: slice 1
- Read first: `settings/*`, `execution/session-preferences.ts`, `execution/session-setup.tsx`, `components/shell/keyboard-shortcuts-dialog.tsx`; v9 `STABS`, `stContent`, `vSettings`.
- Acceptance:
  - every section has an address, and the old links `/settings`, `/settings#profile` and `/settings#calendar` still open the right one;
  - the return from Google lands in Calendar with the result;
  - a new session starts with the chosen clock and goal;
  - the name of the account can be changed.
- Tests: `settings-sections.test.ts`: `reads the section from the address`; `session-preferences.test.ts`: `keeps older stored settings`.
- Verify: as slice 1.
- Status: done
