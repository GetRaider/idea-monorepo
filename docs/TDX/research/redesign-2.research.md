# Redesign 2: Research Brief

Code: `TDX` | Scale: initiative | Status: current | Date: 2026-12-16
Source: chat summary ("[TDX] Redesign 2", Claude, 2026-12-16). Design artifact: [`todex-v9.html`](../design/redesign-2.design.html) (single-file clickable prototype, mock data, no backend).

## Decision to make

What of the approved Redesign 2 prototype (`todex-v9.html`) gets built, split into which PRDs and in what order, and how it overrides earlier Todex decisions it contradicts.

## Findings

- `todex-v9.html` is the approved design. Source: user, "Отлично. Мы сделали дизайн. Это прекрасно." Confidence: high.
- The visual base is v5: noise, gradients, white accent, two-layer cards, light-grey grainy primary buttons. v4 (monochrome, Geist, light theme) and v7 (landing style, planet, mono caps labels, underlined links) were rejected outright. Source: user. Confidence: high.
- The current app has a nav rail plus module sidebars, avatar menu (Settings, Sign out), header with search, Create and "Open Session". Routes include `/sign-in`, `/sign-up`, `/sign-in/restricted`, `/desktop-sign-in`. Source: `todex/sitemap.md` (code at `2762951`, 2026-12-11). Confidence: high.
- Many v9 behaviours have no route or trace in the sitemap: browser tabs, bulk actions, drag in calendar and queue, session summary, sound, RSVP in context menu, templates in descriptions. The sitemap lists routes, not features, so absence is not proven. Confidence: medium.
- The prototype keeps state in memory only. For example, tabs do not survive a reload. Confidence: high.

## Options

| Option | How it works | Pros | Cons | Cost / effort |
|---|---|---|---|---|
| A. One PRD for all of Redesign 2 | One document, one spec | One place | Too large to slice, review or ship; violates vertical slices | High, risky |
| B. One PRD per area, shell first | 7 PRDs: shell, calendar, planning, execution, goals and counters, knowledge and templates, sign-in | Each ships alone; shell unblocks the rest | More documents | Medium |

## Decisions

Approval of the 27-point improvement list ("Сделай все в V9") accepts the direction. The details below are the ones the user stated or explicitly corrected.

- **Slicing:** Brief first, then PRDs. Why: the user chose it. Rejected: a full Research Overview for this step, because a design chat's history is not what a PRD needs.
- **Visual system:**
  - v5 style; one white primary per screen. The top "+" is still white: the user overruled demoting it.
  - Switchers look like Today/Tomorrow, with no underline.
  - Header rhythm: 20px above the title, 16px inside the header, 24px before content. The user rejected shrinking title or button sizes.
- **Sidebar:**
  - Top: workspace switcher only — workspaces, Workspace settings, New workspace.
  - Bottom: account button with avatar, name and email, no dots. Its menu: Profile, Settings, Keyboard shortcuts, Sign out. It replaces the Settings item.
  - Logo fills its square.
  - Collapsible to icons; "+" centered when collapsed. Today counts per Space.
- **Tabs:**
  - Browser-like tabs in the header, after the breadcrumbs. A divider sits between breadcrumbs and "+" always; a divider before search only when tabs exist.
  - Tab style: active is filled, inactive is outlined like secondary buttons.
  - "+" opens a menu with search and sections Recent, Pages, Spaces. It does not duplicate the current tab.
  - "Open in a new tab" is in right-click menus.
- **Calendar:**
  - Fits the viewport and scrolls inside the grid. Page-level scroll was tried and rejected.
  - Zoom control (− % +) in the toolbar; 12/24h setting.
  - "All day" row, collapsible.
  - Days: Day / [n] days / Week, default 3, n is editable.
  - Mini month is collapsible and collapsed by default.
  - Create popover: type, expand and close controls sit above the title.
  - Task scope hidden by default; RSVP in the event context menu.
- **Planning:**
  - Today/Tomorrow labels for scheduled tasks.
  - Due chip only when due within 3 days or overdue.
  - Task key before the title on cards.
  - Quick add with priority, estimate and schedule, Inbox included.
  - Sort menu and create palette widened so nothing is cut off.
- **Goals and counters:** goals have no progress donut, only the bar, and a Comments / History block. Counter sections show average progress like Goals do.
- **Templates:** a template inserts with headings and lists in every rich editor: task, goal and event descriptions, docs, session notes. "@" mentions work there too.
- **Knowledge tree:** column header Name / Used in / Updated; collapsed Spaces keep their place.
- **Execution:** the capacity card spans the full height of title plus tabs.
- **Sign-in:**
  - Google, plus email and password. A magic link was rejected.
  - Sign up shown but disabled, with a tooltip; Join the waitlist.
- **Demo data:** no real companies, products or job titles.

## Open questions

1. **Navigation.** v9 uses a flat sidebar: Overview, Execution, Knowledge, Calendar, Goals, Counters, plus Spaces. In Dec 2026 the decision was one sidebar grouped as Knowledge (Home, Templates, Spaces), Planning (Home, Inbox, Today, Tomorrow, Counters, Goals, Calendar) and Execution (Home, Activity, History). Proposed default: v9 replaces the earlier decision.
2. **Scope rule.** The project rule says a redesign touches page content and the module sidebar, not layout or navigation. Redesign 2 changes both. Proposed default: an explicit exception for this initiative.
3. **Prototype-only behaviours.** Which become real in v1: tabs, bulk actions, calendar and queue drag, session summary, sound and vibration, skeletons, RSVP? Proposed default: all, split across the area PRDs.
4. **Tab persistence.** Per device, per account, or none? Proposed default: per device, restored after reload.
5. **Sign-in.** Does the backend support email and password today? Do `/sign-up`, `/sign-in/restricted` and `/desktop-sign-in` stay? Proposed default: keep the routes, restyle them.
6. **Workspaces.** Todex is single-workspace today. Does the switcher ship with one item and a disabled "New workspace"? Proposed default: yes.

## Next documents

PRDs in this order:
1. `redesign-2-shell`: sidebar, workspace and account, tabs, page header
2. `redesign-2-calendar`
3. `redesign-2-planning`
4. `redesign-2-execution`
5. `redesign-2-goals-counters`
6. `redesign-2-knowledge-templates`
7. `redesign-2-sign-in`

Each PRD then gets a Tech Spec.
