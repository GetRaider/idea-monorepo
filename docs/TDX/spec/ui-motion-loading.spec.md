# TDX UI motion & loading: Tech Spec

PRD: none | Research: none | UX Design: [ui.md](../design/ui.design.md) (no motion section) | System Design: none
Status: approved

## Scope

### Scope In

- Shared motion tokens (durations, easings) and `prefers-reduced-motion` support
- Enter/exit animation for shared `Dialog` / `ConfirmDialog`, and for the hand-rolled overlays: `CreatePalette`, `PlatformSearch`, `AgentWidget`
- Micro-interactions: `Switch`, `Checkbox`, `Button` press, `Tooltip`, tuned Radix popover/menu/select timing
- `Button` `loading` prop, `Skeleton` component, delayed `Spinner`
- `keepPreviousData` on parameterised queries, route `loading.tsx`, top navigation progress bar
- Optimistic updates for calendar, goals, docs, epics

### Scope Out

- framer-motion or any new animation dependency
- View Transitions API / animated route transitions
- todex-landing, todex-desktop shell
- Visual redesign, colour or layout changes

### Feature-level acceptance

- Every popup in todex-web animates in and out (Escape, overlay click, close button)
- No button that triggers a mutation is silent while pending
- Loads faster than ~150ms show no loader flash
- With OS reduced motion on, nothing animates (state changes are instant)
- `lint`, `typecheck`, `test` pass for `@repo/ui`, `todex-web`, `take-and-do`

## Approach

Keep the existing "mounted = open" `Dialog` API. Add an internal closing phase: a close request sets `data-state="closed"`, the exit animation plays, then the consumer's `onClose` is called. Children close through `useDialogClose()` so `ConfirmDialog` and forms take the same animated path. A small shared `usePresence` hook in `@repo/ui` implements this and is reused by the three hand-rolled overlays.

Loading preference order: keep previous data → skeleton shaped like the content → spinner that appears only after ~150ms.

Rejected:

- Rebuilding `Dialog` on `@radix-ui/react-dialog`: needs an `open` prop at ~26 call sites across 3 apps.
- framer-motion: new dependency for what `tailwindcss-animate` + CSS already cover.

Accepted limitation: when a parent unmounts a dialog directly (e.g. `setEditing(null)` after a successful save) there is no exit animation.

## Changes by area

**`packages/ui`**

- `src/lib/use-presence.ts` (new): presence/closing state hook
- `src/components/Dialog/dialog.tsx`: closing phase, `data-state`, animation classes on `DialogOverlay` + `DialogContainer`, `DialogCloseContext` + `useDialogClose`
- `src/components/Dialog/ConfirmDialog.tsx`: close via `useDialogClose`; confirm button shows pending
- `src/components/ui/switch.tsx`, `src/components/Checkbox/Checkbox.tsx`, `src/components/Button/Button.component.tsx`, `src/components/Tooltip/Tooltip.tsx`: micro-interactions
- `src/components/ui/{popover,dropdown-menu,context-menu,select,sheet}.tsx`: use motion tokens for duration/easing
- `src/components/Skeleton/` (new), `src/components/Spinner/Spinner.tsx` (`delay` prop), export from `src/index.ts`
- `tailwind.preset.ts`: `transitionTimingFunction` / `transitionDuration` / `animationDuration` tokens

**`apps/todex-web`**

- `tailwind.config.ts`: same tokens (it does not use the preset)
- `src/app/globals.css`: CSS vars for motion, global reduced-motion guard
- `src/components/{create-menu,platform-search,agent-widget}.tsx`: use `usePresence`
- 46 buttons with `disabled={…isPending…}` → `loading`; pending state in `calendar-provider.tsx`, `planning/epic-row.tsx`, `planning/goals/goal-editor.tsx`, `knowledge/docs-provider.tsx`
- 19 `<Spinner>` sites → `Skeleton` or `Spinner delay`
- `loading.tsx` in `app/planning`, `app/knowledge`, `app/execution`, `app/overview`, `app/calendar`, `app/settings`
- `src/components/nav-progress.tsx` (new), mounted in `AppFrame.tsx`

## Contracts

```ts
// Motion tokens (CSS vars in globals.css, mirrored as Tailwind tokens)
--motion-fast: 120ms;     // hover, press, toggle
--motion-base: 200ms;     // popover, menu, dialog enter
--motion-slow: 280ms;     // sheet, panels
--ease-out-soft: cubic-bezier(0.32, 0.72, 0, 1); // default; already used in module-sidebar
--ease-in-soft: cubic-bezier(0.4, 0, 1, 1);      // exits
// Tailwind: duration-fast|base|slow, ease-out-soft|in-soft

// packages/ui/src/lib/use-presence.ts
export function usePresence(opts: {
  onExited: () => void;   // called after exit animation (or fallback timeout)
  exitMs: number;         // fallback timeout = exitMs + 50
}): {
  state: "open" | "closed";
  requestClose: () => void;
  ref: React.RefCallback<HTMLElement>; // element whose animationend ends the exit
};

// Dialog
export function useDialogClose(): () => void; // throws outside Dialog
// DialogProps unchanged: { title, subtitle?, onClose, children, showCloseButton?, maxWidth?, minHeight? }

// Button
interface ButtonProps { loading?: boolean } // implies disabled + aria-busy; keeps width; inline SpinnerRing size-4

// Skeleton
export function Skeleton(props: UiProps<"div">): JSX.Element; // animate-pulse rounded bg-white/[0.06]

// Spinner
interface SpinnerProps { delay?: number } // ms before rendering; default 0 (unchanged behaviour)
```

## Risks & unknowns

- **Dialog never closes in apps without `tailwindcss-animate`.** take-and-do and todex-landing import `@repo/ui/components/Dialog` but their Tailwind configs lack the plugin, so `animationend` never fires. Mitigation (required in Slice 1): fallback timeout in `usePresence`, and immediate `onExited` when `getComputedStyle(el).animationName === "none"` (also covers reduced motion). Verified in code: configs scan `packages/ui/src` but have no `animate` plugin.
- `ConfirmDialog.handleConfirm` awaits `onConfirm` then closes; some consumers may also unmount it themselves inside `onConfirm` → no exit animation there (accepted).
- Focus restore currently runs in the effect cleanup on unmount; with a closing phase it still runs on real unmount. Verify focus does not jump during the exit.
- `AgentWidget` keeps conversation state inside the open panel; delaying unmount must not reset or duplicate queries.
- Not verified: whether todex-desktop renders todex-web pages (if so, it inherits everything, which is fine).

## Slices

### Slice 1: Dialogs animate in and out everywhere

- Scope: motion tokens (globals.css, todex-web tailwind config, ui preset), global reduced-motion guard, `usePresence` with fallback, `Dialog` closing phase + animation classes (overlay fade, container fade + zoom-95 + slight translate-y), `useDialogClose`, `ConfirmDialog` uses it
- Out of scope: other overlays, micro-interactions
- Depends on: none
- Acceptance:
  - All `Dialog` / `ConfirmDialog` usages in todex-web (space-dialogs, counters dialogs, docs-header, docs-sidebar, task-view, execution, AppFrame, …) fade/scale in and out via Escape, overlay click, close button, Cancel
  - Focus returns to the trigger after close; Tab trap still works during open
  - take-and-do and todex-landing dialogs still open and close (fallback path)
  - Reduced motion: dialogs open/close instantly
  - Unit test for `usePresence`: calls `onExited` on `animationend`, and on fallback timeout when no animation
- Verify: `pnpm turbo run lint typecheck test --filter=@repo/ui --filter=todex-web --filter=take-and-do --filter=todex-landing`, then manual check in `pnpm --filter todex-web dev`
- Status: done

### Slice 2: Controls feel soft

- Scope: `Switch` (knob `duration-base ease-out-soft`, track colour transition, knob widens slightly on `:active`), `Checkbox` (indicator `zoom-in-75 fade-in`), `Button` (`active:scale-[0.97] transition-[transform,background-color] duration-fast`), `TooltipContent` (fade + zoom-95 in/out, side-aware slide), Radix popover/menu/select/sheet switched to motion tokens
- Out of scope: new components
- Depends on: Slice 1 (tokens)
- Acceptance: toggling a Switch, ticking a Checkbox, pressing a Button and hovering a tooltip all animate; reduced motion disables them; no layout shift in toolbars
- Verify: same as Slice 1
- Status: done

### Slice 3: Command overlays animate

- Scope: `CreatePalette` (create-menu.tsx), `PlatformSearch` modal, `AgentWidget` panel use `usePresence`; palette/search: overlay fade + panel fade/zoom; agent panel: fade + slide-up from the launcher, `origin-bottom-right`
- Out of scope: migrating these to `Dialog`
- Depends on: Slice 1
- Acceptance: open/close via shortcut, button, Escape and outside click all animate; search input still autofocuses on open; agent conversation state survives close/reopen as today
- Verify: `pnpm turbo run lint typecheck test --filter=todex-web`, manual check
- Status: done

### Slice 4: Buttons show progress

- Scope: `Button loading` prop; replace `disabled={x.isPending}` patterns with `loading={x.isPending}` where the button triggers the mutation (keep plain `disabled` for unrelated buttons); `ConfirmDangerBtn` shows pending while `onConfirm` awaits; add pending feedback to mutations in calendar-provider, epic-row, goal-editor, docs-provider
- Out of scope: optimistic updates
- Depends on: none (can run parallel to 2–3)
- Acceptance: every mutation-triggering button shows an inline spinner without changing width; `aria-busy="true"` while pending; `grep -rnE "disabled=\{[^}]*isPending" apps/todex-web/src` leaves only intentional cases
- Verify: `pnpm turbo run lint typecheck test --filter=@repo/ui --filter=todex-web`
- Status: done

### Slice 5: Skeletons instead of spinner flashes

- Scope: `Skeleton` component; `Spinner delay`; skeletons for planning task list (`planning/page.tsx`, `space/[...spacePath]/page.tsx`), knowledge doc list (`doc-list-page.tsx`, `knowledge/page.tsx`), counters (`counters/page.tsx`, `[counterId]/page.tsx`), overview (`overview-sections.tsx`), execution history (`execution/history/page.tsx`); all other `<Spinner>` sites get `delay={150}`; content fades in (`animate-in fade-in duration-base`) when it replaces a skeleton
- Out of scope: `AuthGuard` and agent "Loading…" text (switch to delayed spinner only)
- Depends on: Slice 1 (tokens)
- Acceptance: on a throttled network the listed screens show skeletons matching the final layout (no jump on load); on fast loads no loader appears; reduced motion disables pulse
- Verify: `pnpm turbo run lint typecheck test --filter=@repo/ui --filter=todex-web`, manual check with DevTools "Fast 3G"
- Status: done

### Slice 6: Navigation keeps content on screen

- Scope: `placeholderData: keepPreviousData` on queries keyed by filter/space/folder/date/week (tasks-provider, task-list, board-axes, docs-provider, calendar-provider, execution-activity, overview-sections; follow `counters/use-counters.ts`); dim stale content (`opacity-60 transition-opacity`) while `isPlaceholderData`; `loading.tsx` (skeleton) per main section; `nav-progress.tsx` thin top bar driven by route changes, mounted in `AppFrame`
- Out of scope: View Transitions
- Depends on: Slice 5 (`Skeleton`)
- Acceptance: switching space, folder, week or filter keeps the old list visible (dimmed) until new data arrives; navigating between sections shows the progress bar and a section skeleton instead of a blank area
- Verify: `pnpm turbo run lint typecheck test --filter=todex-web`, manual check with throttling
- Status: done

### Slice 7: Instant updates for calendar, goals, docs, epics

- Scope: `onMutate` / `onError` rollback / `onSettled` invalidate (pattern from `tasks-provider.tsx` and `execution-provider.tsx`) for: calendar event move/resize/update, goal update, doc rename/move/delete, epic update; on error show a `sonner` toast
- Out of scope: tasks, counters, execution (already optimistic)
- Depends on: Slice 4
- Acceptance: these edits reflect in the UI immediately; a forced API failure rolls back and shows a toast; unit tests for the cache updaters
- Verify: `pnpm turbo run lint typecheck test --filter=todex-web`
- Status: done

## PRD deviations

None (no PRD). `../design/ui.design.md` has no motion section; optionally add a short "Motion" section pointing at the tokens after Slice 2.
