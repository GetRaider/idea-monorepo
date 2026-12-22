# Redesign 2 — App shell: PRD

Code: `TDX` | Status: approved | Research: [redesign-2.research.md](../research/redesign-2.research.md) | Spec: [redesign-2-shell.spec.md](../spec/redesign-2-shell.spec.md) | Product brief: none | Design: [`todex-v9.html`](../design/redesign-2.design.html) (sidebar, top bar, tabs, page headers)

## Problem & context

Todex pages grew as separate prototypes. Navigation is split between a nav rail and per-module sidebars. Workspace and account live in one avatar menu. There is no way to keep several views open at once. A user working across Spaces, the calendar and a task has to navigate back and forth and loses their place each time. Redesign 2 settles one shell for every page: one sidebar, a top bar with browser-like tabs, and a shared page header rhythm. The rest of Redesign 2 (calendar, planning, execution and others) builds on this shell, so it ships first.

## Scope In

- **One sidebar replaces the nav rail and module sidebars.**
  - Top: workspace switcher.
  - Main items: Overview, Execution, Knowledge, Calendar, Goals, Counters.
  - Spaces section: Inbox, folders, Spaces.
  - Bottom: account button and a collapse control.
- **Workspace switcher (top):** only workspace actions. It lists workspaces with the current one checked, plus Workspace settings and New workspace.
- **Account button (bottom):** avatar, name and email. Its menu has Profile, Settings, Keyboard shortcuts and Sign out. There is no separate Settings item in the sidebar.
- **Sidebar collapse:** collapses to icons with a button or ⌘\. Below 1100px width it collapses automatically unless the user chose a state. In collapsed mode, icons show tooltips and counts show as badges.
- **Sidebar counts:**
  - each Space: open tasks scheduled for today;
  - Inbox: open tasks;
  - Execution: queue size when no session is running.
- **Top bar.** Left to right:
  - breadcrumbs;
  - divider;
  - tab strip with a "+" button at its end;
  - divider, only when tabs exist;
  - session pill, only while a session runs;
  - search (⌘F), Todex AI;
  - white "+" Create (⌘K).
- **Tabs:** browser-like tabs that each hold one route.
  - "Open in a new tab" adds one: in the background from a right-click menu, as the active tab from the "+" menu.
  - The active tab follows navigation.
  - A tab closes with ✕ or middle click.
  - When one tab is left, the strip disappears.
- **"+" (new tab) menu:** search field plus three sections:
  - Recent: last opened tasks, docs and goals;
  - Pages;
  - Spaces.
- **"Open in a new tab" appears in right-click menus of:**
  - tasks;
  - Spaces in the sidebar;
  - any item whose click opens a page: docs, goals, counters, sidebar pages.
- **Page header:** the same structure on every page.
  - Title row: title, subtitle, page actions, one white primary.
  - Optional second row: tabs or a toolbar.
  - Spacing: 20px from the top bar divider, 16px inside the header, 24px before content.
- **Shared feedback:**
  - Toasts carry a status icon, an optional Undo and a timer bar.
  - The first visit to a page shows a skeleton.
  - Route changes animate.
  - Pressed buttons give press feedback.

## Scope Out

- Page contents: calendar, planning, execution, goals, counters, knowledge, sign-in. Each has its own PRD.
- Multiple real workspaces. The switcher ships with the current workspace only; New workspace is disabled with a tooltip. Teams are not built.
- Syncing tabs across devices.
- A light theme. v4 was rejected.
- Mobile layout. Desktop web only, from 1024px wide.
- Sidebar entries for Execution Activity and Planning Home / Today / Tomorrow. They are removed, but the routes stay. The Execution and Overview/Planning PRDs decide where they go.

## Users & scenarios

- **Working in parallel.** Andrew is in Career Growth / Planning. He right-clicks a task and picks "Open in a new tab". Two tabs appear: Planning (active) and the task. He clicks the task tab, edits it, then clicks Planning and is back where he was.
- **Opening from "+".** He clicks "+" after the tabs, types "cal" and presses Enter. Calendar opens in a new active tab.
- **Closing tabs.** He closes tabs until one is left. The strip and its dividers disappear; the breadcrumbs, the divider and "+" stay.
- **Switching workspace.** He clicks the workspace at the top and sees only workspaces and workspace actions.
- **Account and sign out.** He clicks his avatar at the bottom. The menu opens upward; he picks Keyboard shortcuts or Sign out.
- **Collapsing.** On a 1024px laptop the sidebar is collapsed to icons. He hovers an icon and sees its name; Space badges show today's counts. ⌘\ expands it.

## Requirements

- **R1:** The sidebar shows, in order:
  - the workspace switcher;
  - Overview, Execution, Knowledge, Calendar, Goals, Counters;
  - a divider;
  - "Spaces" with a "+";
  - Inbox, folders with their Spaces, ungrouped Spaces;
  - the account button with the collapse control.

  Calendar and Counters show only when they are enabled in Settings. Both are on by default.

- **R2:** The workspace switcher menu has only: the workspace list with the current one checked, Workspace settings, New workspace. It has no profile, email, settings or sign-out entries.
- **R3:** The account button shows avatar, name and email with no other glyphs. Its menu opens upward with Profile, Settings, Keyboard shortcuts and Sign out. Sign out leads to the sign-in page. Profile opens the Profile group in Settings, which shows name and email read-only.
- **R4:** The logo fills its 30px square. The mark is not shrunk by padding baked into the image.
- **R5:** The collapse control and ⌘\ toggle the sidebar.
  - Collapsed width is 60px and shows icons only.
  - Every icon has a tooltip with its label.
  - Counts become badges on the icon.
  - The Spaces "+" is centred.
- **R6:** Below 1100px viewport width the sidebar starts collapsed unless the user set a state. A set state persists per device.
- **R7:** Count badges:
  - each Space: tasks with schedule = today and status not Done or Cancelled;
  - Inbox: tasks with status not Done or Cancelled;
  - Execution: queue length while no session runs.
    A zero count shows no badge.
- **R8:** The breadcrumbs end with a divider and then "+". This holds with zero tabs.
- **R9:** "Open in a new tab" on an item creates tabs as follows.
  - With no tabs: two tabs, the current view (active) and the item (inactive).
  - With tabs: a new inactive tab to the right of the active one.
  - The new tab gets a short highlight.
- **R10:** Clicking a tab makes it active and navigates to its route. While a tab is active, any navigation updates that tab's route and label.
- **R11:** Labels:
  - a task tab shows the task title;
  - a doc tab shows the doc title;
  - other tabs show the last breadcrumb.
  - Space-scoped tabs show the Space colour square.
- **R12:** Closing tabs:
  - ✕ or a middle click closes a tab;
  - closing the active tab activates its right neighbour, or the left one if there is none;
  - when one tab remains, the strip, the trailing divider and the tab state are removed.
- **R13:** Clicking "+" (after the breadcrumbs or after the tabs) opens a menu anchored to it.
  - Contents: a focused search field; Recent (up to 5 last opened tasks, docs and goals); Pages (Overview, Execution, Calendar, Knowledge, Goals, Counters); Spaces (Inbox and every Space).
  - Typing filters items and hides empty sections. "Nothing found" shows when nothing matches.
  - Enter opens the first visible item; Esc closes the menu.
  - The chosen item opens in a new active tab.
- **R14:** Active and inactive tabs differ.
  - Active: filled background, brighter border, white text.
  - Inactive: transparent with an outline border, the same as secondary buttons.
  - The close button is visible on every tab.
  - The strip scrolls horizontally when tabs overflow.
- **R15:** While tabs exist, search collapses to icon plus ⌘F and the breadcrumbs take at most 30% of the top bar width.
- **R16:** "Open in a new tab" appears in:
  - the task right-click menu (first item);
  - the Space right-click menu in the sidebar (after its title);
  - a two-item menu (Open, Open in a new tab) on right-click of any element that opens a page: docs, goals, counters, sidebar pages.
- **R17:** Tabs persist per device and are restored after a reload with the same active tab. See open question 2.
- **R18:** Every page header follows the same spacing:
  - 20px from the top bar divider to the title row;
  - 16px between the title row and a tabs or toolbar row;
  - 24px from the last header row to content (also when the title row is followed directly by content).
    Titles stay 26px; header buttons are 32px high.
- **R19:** Each screen has at most one white primary button in page content. The top bar Create "+" is also white.
- **R20:** Segmented switchers (Board/List, Short/Full, Day/Week and others) use the Today/Tomorrow style with no underline. Underlines are only for tabs.
- **R21:** A toast shows a status icon (done, removed, info), its text, an optional Undo and a timer bar.
  - Undo reverts the action.
  - The toast closes itself after 2.6s, or 5s when it has Undo.
- **R22:** On the first visit to a page in a session, a skeleton shows for at most 450ms. Changing route animates content in; re-rendering the same route does not. This replaces "animated route transitions" in the Scope Out of `ui-motion-loading.spec.md`.
- **R23:** Re-rendering the same route keeps the scroll position. Changing route resets it to the top.

## Non-functional requirements

- **NFR1 (accessibility):**
  - every clickable item is reachable with Tab and activates with Enter or Space;
  - tabs use tablist/tab roles with aria-selected;
  - focus is visible;
  - menus close on Esc.
- **NFR2 (performance):** opening, switching or closing a tab responds within 100ms. Switching to an already loaded route does not refetch data that is still fresh.
- **NFR3 (layout):** at 1024px and 1280px widths the top bar never wraps and no control is cut off.

## Decisions

- **One flat sidebar with Spaces, not grouped modules.**
  - Why: the user approved the v9 design.
  - Rejected: nav rail plus module sidebars (split navigation). The Dec 2026 grouped single sidebar is superseded by v9; see open question 1.
- **Workspace on top, account at the bottom.**
  - Why: the user asked that the top be only about workspaces and that profile, settings, shortcuts and sign out live at the bottom.
  - Rejected: one combined avatar menu.
- **Browser-like tabs in the top bar.**
  - Why: users keep several views open and move between them freely.
  - Rejected: in-Space tabs; a segmented look for tabs (the user said it read as a switcher).
- **"+" opens a chooser, not a duplicate.**
  - Why: user request, modelled on Claude.
  - Rejected: duplicating the current tab; always opening Overview.
- **A divider between breadcrumbs and "+" always.** Why: user request.
- **Top "+" Create stays white.**
  - Why: the user overruled demoting it.
  - Rejected: a dark button with a white plus.
- **Header rhythm 20/16/24.**
  - Why: the user wanted less space on top and more under the header.
  - Rejected: smaller titles and fixed 36px rows.

## Feature-level acceptance

- Every page uses the new sidebar and top bar. No page shows the old nav rail or a module sidebar.
- Everything is driven with a mouse: open three tabs by right-click and one from "+", switch between them, reload (they are restored), close all but one (the strip disappears).
- The same flow works with the keyboard only: Tab, Enter, Esc and ⌘\.
- A visual check at 1440, 1280 and 1024px matches `todex-v9.html` for the sidebar, top bar and headers of Overview, Knowledge, Calendar, Execution and Space Planning.

## Open questions

All resolved on 2026-12-16:

1. ~~Does v9's flat navigation replace the Dec 2026 grouped sidebar?~~ Yes.
2. ~~Tab persistence?~~ Per device (`localStorage`).
3. ~~Exception to the "redesign does not change layout or navigation" rule?~~ Confirmed for Redesign 2.
4. ~~Keep a ⌘, shortcut for Settings?~~ Yes.
5. ~~Calendar routes?~~ The redirects are left to the `redesign-2-calendar` PRD.

## Hypotheses to verify in code

- The app shell layout and nav rail in `apps/todex-web/src/app` (layout with AuthGuard) are where the sidebar and top bar change.
- Current module sidebars (Knowledge, Planning, Execution) are removed or folded into page content.
- The header's platform search, Create menu and "Open Session" pill are reused in the new top bar.
- Context menus for tasks and Spaces already exist and can take a new first item.
- Today counts per Space may need a lightweight count query; check whether the task list API already returns it.
