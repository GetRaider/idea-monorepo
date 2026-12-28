# Redesign 2 — App shell: Tech Spec

PRD: [redesign-2-shell.prd.md](../prd/redesign-2-shell.prd.md) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html). It is a single-file prototype with no `data-screen` markers. This spec refers to its CSS and JS blocks by name: `aside`, `#top .btab`, `.tabm`, `.view .ohead`, `.toast.tst`, `.skel`, `showSkel`. | System Design: none, because the change is frontend shell only.
Status: done

## Approach

**Shared data providers move app-wide.**

- `TasksProvider` and `SpaceDialogsProvider` move from `PlanningLayout` into `AppFrame`. The global sidebar needs `boards`, `folders`, the Space context menus and the Space dialogs on every page.
- `resolveTasksView` returns a new `{ kind: "none" }` outside a Space and Inbox, so other pages fetch no task lists.
- Rejected: a separate lightweight spaces provider. It would duplicate the mutations and dialogs.

**One `AppSidebar` replaces all current navigation.**

- It replaces `AppNavRail`, `ModuleSidebarProvider`/`SidebarToggle`, `TasksModuleSidebar`, `DocsModuleSidebar` and `ExecutionSidebar`.
- It reuses `SpacesSidebarList`, `BoardMenu`/`FolderMenu`, `SpaceSwatch` and the icons.
- Navigation that has no place in the new sidebar moves as in v9:
  - Knowledge gets a header tab row: `All docs | Templates`.
  - Execution gets a header tab row: `Session` (only while a session is live), `Queue`, `History`.
  - Execution Activity gets no entry; its route stays. Planning Home, Today and Tomorrow are gone (see Addresses).

**Addresses: a page is a root, Planning is a section of a Space.** Changed on 2026-12-28 at the user's request; `/planning` is no longer a root.

| Address                                                         | Opens                                   |
| --------------------------------------------------------------- | --------------------------------------- |
| `/goals`, `/goals/new`, `/goals/:goalId`                        | Goals of every Space                    |
| `/counters`, `/counters/:counterId`                             | Counters of every Space                 |
| `/space/:spaceId/planning`                                      | The board; `/space/:spaceId` leads here |
| `/space/:spaceId/planning/:taskKey`, `/:parentTaskKey/:taskKey` | The board with an open task or subtask  |
| `/space/:spaceId/planning/epics/:epicId`                        | The board with an open epic             |
| `/space/:spaceId/knowledge`, `/goals`, `/counters`              | The other sections of the Space         |
| `/inbox`, `/inbox/:taskKey`                                     | Inbox, which has no sections            |

- `tasks-url.helper.ts` is the only place that builds and reads Space and Inbox addresses.
- `next.config.ts` redirects every `/planning/*`, `/tasks/*` and `/docs/*` address. The Today and Tomorrow pages are deleted: Overview shows both days, and their old links lead there.

**Shell state is client-only, in a `ShellProvider`.**

- It holds tabs, crumbs, recents and the sidebar collapse state.
- It persists them to `localStorage`, per device.
- Tabs need no API changes.

**One crumbs registry feeds three consumers.**

- Pages publish crumbs with `usePageCrumbs`. A route table in `shell-routes.ts` supplies defaults when a page publishes none.
- The registry feeds the top-bar breadcrumbs, the tab labels (R11) and the recents list.
- This avoids parsing URLs into labels in three places.

**A tab holds one `href`.**

- The active tab mirrors `usePathname()` plus the search string. Every navigation rewrites the active tab's `href` and label (R10).
- Selecting a tab calls `router.push(tab.href)`. Switching is instant because React Query already has the data cached (NFR2).
- Rejected: keeping a mounted React tree per tab. It is heavy and fights the App Router.

**Sidebar counts use one schedule query.**

- Today's tasks per Space come from a single `tasks.list({ scheduleFrom, scheduleTo })` for today, grouped by `spaceId`. Its key is `["tasks", "schedule", from, to]`, the same key `TasksProvider` uses.
- The Inbox count comes from `["tasks", inboxId]`.
- This drops the old sidebar's N-request fetch of every Space's tasks.

**Toasts go through a facade.**

- A todex-web `toast` facade in `lib/toast.tsx` keeps the same call surface and renders the v9 toast through sonner `toast.custom`.
- The 31 files that import `toast` switch from `@repo/ui` to `@lib/toast`.

**The skeleton is a fixed first-visit overlay**, as in v9 `showSkel`. It shows for at most 450ms, once per page kind per session. It does not follow data loading.

## Changes by area

**`apps/todex-web/src/components/shell/`** (new, with an `index.ts` barrel):

| File                                                                          | Contents                                                                   |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `shell-provider.tsx`                                                          | Tabs, crumbs, recents and collapse state; persistence; ⌘\ and ⌘, shortcuts |
| `shell-tabs.ts`                                                               | Pure tab reducers                                                          |
| `shell-routes.ts`                                                             | Route → default crumbs and page kind; the Pages list for the "+" menu      |
| `app-sidebar.tsx`, `app-sidebar.ui.tsx`                                       | Rows, badges, tooltips when collapsed                                      |
| `sidebar-counts.ts`                                                           | Today, Inbox and queue counts                                              |
| `workspace-switcher.tsx`, `account-menu.tsx`, `keyboard-shortcuts-dialog.tsx` | Sidebar menus and the shortcuts dialog                                     |
| `top-bar.tsx`                                                                 | Breadcrumbs, divider, tab strip, "+", session pill, search, AI, Create     |
| `tab-strip.tsx`, `new-tab-menu.tsx`                                           | The tab strip and the "+" menu                                             |
| `open-in-new-tab.tsx`                                                         | A context-menu item, plus the two-item `OpenMenu` wrapper                  |
| `page-header.tsx`                                                             | Title row and optional second row, with 20/16/24 spacing                   |
| `first-visit-skeleton.tsx`                                                    | First-visit skeleton overlay                                               |
| `route-transition.tsx`                                                        | Fade-in and scroll reset on route change                                   |

**`apps/todex-web/src/components/AppFrame.tsx`**

- The layout becomes a grid: `[sidebar | main]`.
- It mounts `TasksProvider`, `SpaceDialogsProvider` and `ShellProvider`.
- `ExecutionStatusBar` moves into `top-bar.tsx` as the session pill.

**Deleted:**

- `components/AppNavRail.tsx`, `components/module-sidebar.tsx`
- `app/planning/module-sidebar.tsx`, `app/knowledge/docs-sidebar.tsx`, `app/execution/execution-sidebar.tsx`
- `helpers/tasks-sidebar-open.ts`, and the sidebar width constants in `helpers/panel-layout.ts`

**`apps/todex-web/src/app`**

- `planning/planning-layout.tsx`: drop the providers and the sidebar; keep `TaskView`.
- `planning/tasks-provider.tsx`: add `view.kind === "none"`.
- `planning/task-context-menu.tsx`: "Open in a new tab" becomes the first item.
- `knowledge/knowledge-layout.tsx` and `execution/execution-layout.tsx`: drop their sidebars. Their pages get a `PageHeader` with the tab rows.
- `PageHeader` goes on Overview, Knowledge, Calendar, Execution and Space Planning. Other pages adopt it in their area PRDs.
- Task, doc and goal views call `usePageCrumbs` with their titles.
- List items for docs, goals and counters get the `OpenMenu` right-click menu.
- `settings/page.tsx` gets a read-only Profile group (`id="profile"`) with name and email.

**`apps/todex-web/src/lib/toast.tsx`**: the toast facade.

**`apps/todex-api`**

- The defaults are edited in place in `drizzle/0000_init.sql` and its snapshot; no new migration (only local databases exist so far).
- New drizzle migration via `pnpm --filter todex-api db:generate`.
- Existing rows are not backfilled.

## Contracts

```ts
// components/shell/shell-provider.tsx
type ShellTab = { id: string; href: string; label: string; spaceColor: string | null };
type ShellTabsState = { tabs: ShellTab[]; activeId: string | null }; // localStorage "todex:shell-tabs:v1"
type Crumb = { label: string; href?: string; spaceColor?: string };
type RecentItem = { kind: "task" | "doc" | "goal"; id: string; label: string; href: string }; // "todex:recent:v1", max 5, newest first
// "todex:sidebar-collapsed": "true" | "false" | absent (absent → collapsed when innerWidth < 1100)

interface ShellActions {
  openInNewTab(
    target: { href: string; label: string; spaceColor?: string | null },
    options: { activate: boolean },
  ): void; // R9, R13
  selectTab(id: string): void; // R10
  closeTab(id: string): void; // R12
  toggleSidebar(): void; // R5
}
function usePageCrumbs(crumbs: Crumb[], recent?: Omit<RecentItem, "label" | "href">): void;

// lib/toast.tsx: same surface as the sonner calls it replaces
toast.success(message: string, options?: { undo?: () => void }): void; // 2.6s, or 5s with undo (R21)
toast.error(message: string): void;
toast.info(message: string): void;
```

Task tab href: `tasksUrlHelper.routing.buildBoardUrl(spaceId, taskKey)`.

Tests:

- `shell-tabs.test.ts`:
  - `opens two tabs when none exist`
  - `inserts right of active`
  - `closing active activates right then left`
  - `single remaining tab clears state`
  - `navigation rewrites active tab`
- `sidebar-counts.test.ts`:
  - `counts today per space excluding done/cancelled and subtasks`
  - `zero yields no badge`
- `new-tab-menu.test.ts`:
  - `filters sections and hides empty`
  - `enter opens first visible`
- `preferences.service` test: the defaults for `calendarEnabled` and `countersEnabled` are `true`.

Reused as they are:

- `SpacesSidebarList`, `SpaceSwatch`, `components/icons.tsx`
- `localDayScheduleQuery`, `isClosedStatus`, `earliestActiveSlotStart`
- `useExecution()` (`state.queue`, `state.session`)
- `PlatformSearchProvider` and `SearchButton` (⌘F), `CreateMenu` (⌘K), `AgentWidget`
- `usePresence`, `tasksUrlHelper`
- `DropdownMenu`, `ContextMenu` and `Tooltip` from `@repo/ui`

## Risks & unknowns

**Lifting `TasksProvider` app-wide.** This is a verified risk.

- The provider reads the pathname, makes sure an Inbox exists and owns task selection.
- Outside a Space and Inbox it must fetch only `boards` and `space-folders`.
- Slice 1 tests this: the network tab on `/overview` shows no per-Space task lists.

**Task tabs.**

- A task has no route of its own. Its href is the Space board with a task key, `/space/:spaceId/planning/:taskKey`, which opens `TaskView`. `buildBoardUrl` exists and builds it.
- The tab label comes from the crumb that `TaskView` registers.

**Profile.** There is no profile page today. Profile links to the new `/settings#profile` group.

**Calendar and Counters default to on.**

- Only new users get the new default.
- Users who already have a preference row with `false` stay off, even if they never chose it. There is no backfill.

**Superseded decision.** R22 overrides "animated route transitions" in the Scope Out of `ui-motion-loading.spec.md`.

**Routes without a sidebar entry.**

- Planning Today and Tomorrow, and Execution Activity, have no sidebar entry until their area PRDs land.
- They stay reachable by URL and search.

**No end-to-end tests in todex-web.** The app has vitest only, so flows are checked by hand in the browser.

## Slices

### Slice 1: One sidebar replaces the nav rail and module sidebars

- Scope:
  - Lift `TasksProvider` and `SpaceDialogsProvider` into `AppFrame`, with `view: none` outside a Space and Inbox.
  - Build `AppSidebar` per R1, top to bottom:
    - workspace block (placeholder);
    - Overview, Execution, Knowledge, Calendar, Goals, Counters (Calendar and Counters only when their toggle is on);
    - divider;
    - "Spaces" header with "+";
    - Inbox, then folders with their Spaces, then Spaces with no folder, each with its existing context menu;
    - account block (placeholder).
  - The logo fills its 30px square (R4).
  - Delete the nav rail and the module sidebars.
  - Add header tab rows: Knowledge `All docs | Templates`; Execution `Session | Queue | History`.
- Out of scope: counts, collapse, the sidebar menus, the top bar.
- Depends on: none.
- Acceptance:
  - every route renders the new sidebar, with no nav rail and no module sidebar;
  - renaming, moving and deleting a Space works from the sidebar on any page;
  - `/overview` fetches no per-Space task lists;
  - Templates and History are reachable from the header tabs.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`, then a manual pass over every sidebar route.
- Status: done

### Slice 2: Workspace switcher, account menu, module defaults

- Scope:
  - Workspace switcher (R2):
    - workspace list with the current workspace checked;
    - Workspace settings, which opens `/settings`;
    - New workspace, disabled, with a tooltip.
  - Account button (R3): avatar, name and email. Its menu opens upward:
    - Profile, which opens `/settings#profile`;
    - Settings;
    - Keyboard shortcuts, which opens a dialog listing ⌘K, ⌘F, ⌘\ and ⌘,;
    - Sign out, which leads to `/sign-in`.
  - ⌘, opens Settings.
  - The API defaults for Calendar and Counters become `true` (edited into the initial migration).
- Depends on: 1.
- Acceptance:
  - each menu has exactly the PRD items;
  - Esc closes the menus;
  - Sign out lands on `/sign-in`;
  - a new user sees Calendar and Counters in the sidebar;
  - the preferences test passes.
- Verify: `pnpm --filter todex-api test && pnpm --filter todex-web test && pnpm verify:affected --build`
- Status: done

### Slice 3: Sidebar counts and collapse

- Scope:
  - Count badges (R7):
    - each Space: tasks scheduled for today;
    - Inbox: open tasks;
    - Execution: queue length while no session runs;
    - a zero count shows no badge.
  - Collapse to 60px (R5): tooltips on icons, counts as badges on the icons, the Spaces "+" centred. ⌘\ toggles it.
  - Below 1100px the sidebar starts collapsed unless the user chose a state. The chosen state persists (R6).
- Depends on: 1.
- Acceptance:
  - `sidebar-counts.test.ts` passes;
  - at 1024px the sidebar starts collapsed and ⌘\ expands it;
  - the chosen state survives a reload.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 4: Top bar and breadcrumbs

- Scope:
  - `top-bar.tsx` in PRD order:
    - breadcrumbs;
    - divider;
    - "+" slot;
    - session pill, only while a session runs;
    - search (⌘F);
    - Todex AI;
    - white Create button (⌘K).
  - `usePageCrumbs`, with defaults from the route table.
  - Task, doc and goal pages register their titles.
- Depends on: 1.
- Acceptance:
  - breadcrumbs are correct on every sidebar page and on task, doc and goal pages;
  - the divider and "+" show even with zero tabs (R8);
  - the top bar does not wrap at 1024px or 1280px (NFR3).
- Verify: `pnpm verify:affected`, then a manual check at 1024, 1280 and 1440px.
- Status: done

### Slice 5: Browser-like tabs

- Scope:
  - `shell-tabs.ts` reducers and the tab strip (R9 to R12, R14).
  - Tab strip behaviour:
    - `tablist` and `tab` roles with `aria-selected`;
    - a middle click closes a tab;
    - a new tab gets a short highlight;
    - the strip scrolls horizontally when tabs overflow.
  - While tabs exist, search shrinks and breadcrumbs take at most 30% (R15).
  - Tabs persist and are restored after a reload (R17).
  - "Open in a new tab" appears in the task context menu (first item) and in the Space sidebar menu (after its title).
- Depends on: 4.
- Acceptance:
  - `shell-tabs.test.ts` passes;
  - the PRD's "Working in parallel" scenario works end to end;
  - a reload restores the same tabs and the same active tab;
  - closing down to one tab removes the strip and its trailing divider;
  - switching tabs takes under 100ms and does not refetch fresh data.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 6: "+" new-tab menu and Open menus everywhere

- Scope:
  - The "+" menu (R13), anchored to whichever "+" was clicked:
    - a focused search field;
    - sections Recent (up to 5), Pages and Spaces;
    - typing filters items and hides empty sections; "Nothing found" when nothing matches;
    - Enter opens the first visible item; Esc closes.
  - Recents are recorded from the crumbs registry.
  - The two-item `OpenMenu` (Open / Open in a new tab) on docs, goals, counters and sidebar pages (R16).
- Depends on: 5.
- Acceptance:
  - `new-tab-menu.test.ts` passes;
  - clicking "+", typing `cal` and pressing Enter opens Calendar in a new active tab;
  - right-clicking a doc, goal, counter or sidebar page shows both items.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

### Slice 7: Page header rhythm

- Scope:
  - `PageHeader` (R18, R19):
    - spacing of 20px above the title row, 16px inside the header, 24px before content;
    - 26px titles and 32px header buttons;
    - at most one white primary button.
  - Apply it to Overview, Knowledge, Calendar, Execution and Space Planning.
  - Restyle segmented switchers (Board/List, Day/Week and the others) to the Today/Tomorrow look, with no underline (R20).
- Depends on: 1.
- Acceptance:
  - at 1440, 1280 and 1024px the five pages match v9 `.view .ohead`;
  - only tabs have underlines.
- Verify: `pnpm verify:affected`, then a manual visual check.
- Status: done

### Slice 8: Shared feedback

- Scope:
  - The `lib/toast.tsx` facade (R21): status icon, Undo, timer bar, auto-close after 2.6s, or 5s when it has Undo. All call sites migrate to it.
  - The first-visit skeleton overlay: at most 450ms, once per page kind per session (R22).
  - Content fades in only when the route changes.
  - Re-rendering the same route keeps the scroll position; changing route resets it (R23).
  - Check press feedback against the existing `Button` press.
- Depends on: 1.
- Acceptance:
  - the cancel-task toast offers Undo, and Undo reverts the cancel;
  - the first visit to Calendar shows the skeleton and the second does not;
  - re-rendering keeps the scroll position.
- Verify: `pnpm --filter todex-web test && pnpm verify:affected`
- Status: done

## PRD deviations

These were applied to the PRD on 2026-12-16 with the user's approval:

1. **R1:** Calendar and Counters show only when they are enabled in Settings, and both are on by default.
2. **R3:** Profile opens the Profile group in Settings, which shows name and email read-only.
3. **R22:** this replaces "animated route transitions" in the Scope Out of `ui-motion-loading.spec.md`.
4. **Scope Out:** the sidebar entries for Execution Activity and Planning Home, Today and Tomorrow are removed. The route of Execution Activity stays.
5. **Open questions 1–5** are marked resolved, with the answers the PRD had assumed.
