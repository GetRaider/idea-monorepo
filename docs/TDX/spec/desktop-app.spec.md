# Todex — Desktop app (tech spec)

| Field   | Value                                                                                  |
| ------- | -------------------------------------------------------------------------------------- |
| Status  | Draft                                                                                  |
| Scope   | TDX                                                                                    |
| Apps    | `apps/todex-desktop`, `apps/todex-web` (sign-in handoff), `apps/todex-api` (unchanged) |
| Created | 2026-11-26                                                                             |

Companion: [architecture.md](../architecture.md), [flows.md](../flows.md), [mcp-server-mvp.md](../prd/mcp-server-mvp.prd.md).

**Summary:** An Electron shell that opens the already-running local Todex web app in its own window. `todex-web` only adds the sign-in handoff pages and the session bridge; `todex-api` is unchanged. Local dogfooding only; no production deploy, no distribution.

## Why this shape

`todex-web` is effectively a client-side SPA on Next 15: no server actions, no middleware, and route handlers only for the desktop handoff and the waitlist. All logic lives in `todex-api` (NestJS). So the cheapest correct desktop client is a window onto the dev stack.

Production schema is not final, so nothing is deployed. Everything stays local and the DB can be wiped or migrations squashed freely.

## Goals

- Todex in its own window with its own dock/taskbar icon.
- No code changes in `todex-api` / `@repo/api`; in `todex-web` only the sign-in handoff and the session bridge.
- Reuse Airove's tooling (electron-vite, main / preload / renderer layout).

## Non-goals (v0)

- Distribution: no installers, signing, notarization, or auto-update.
- Bundling Postgres, Redis, SearXNG, or the API inside the app.
- Static export of `todex-web` (needs `generateStaticParams` for ~8 dynamic routes, no `redirects()`, and an auth rework).
- Google pages inside the Electron window: sign-in goes through the system browser, Google Calendar linking is unsupported (see Auth).
- Offline mode.

## Architecture

```
Electron main ── BrowserWindow ──► http://localhost:3002  (todex-web, next dev)
                                         │ credentials: include
                                         ▼
                                   http://localhost:8091  (todex-api)
                                         │
                                   Postgres + Redis (docker compose)
```

- The window loads the **same origin** the API already trusts (`WEB_BASE_URL=http://localhost:3002`). CORS and `trustedOrigins` stay as they are.
- `localhost:3002` and `localhost:8091` are same-site (ports ignored), so Better Auth cookies with `SameSite=lax` work unchanged. `crossSiteSession` is false because `API_BASE_URL` is `http://`.
- The desktop app does **not** start the stack. The developer runs `pnpm dev:todex` plus `pnpm --filter todex-api docker:up`.

## Package layout

```
apps/todex-desktop/
  package.json            # name: todex-desktop; electron-vite, electron ^37 (match airove)
  electron.vite.config.ts
  tsconfig.json / tsconfig.node.json
  eslint.config.js / vitest.config.ts
  src/
    main/
      index.ts            # app lifecycle, window, single-instance lock
      config.ts           # TODEX_WEB_URL, TODEX_API_URL, defaults
      readiness.ts        # poll web + API until up (pure, testable)
      probe.ts            # one HTTP liveness check
      session-handoff.ts  # loopback server that receives the browser session
      menu.ts             # application menu
      tray.ts             # macOS menu bar icon, session clock and dropdown
      web-bridge.ts       # messages between main and the web page
      execution-session.ts # session from the page, clock text (pure, testable)
      policy.ts           # navigation allowlist, external-link handling (pure, testable)
      window-state.ts     # persist and restore bounds
    preload/
      index.ts            # window.todexDesktop: session out, commands in
    renderer/
      stack-down.html     # "Stack not running" screen with retry
```

Root `package.json`: add `"dev:todex-desktop": "turbo run dev --filter=todex-desktop"`. Git scope is already **TDX**.

## Behavior

### Startup

1. Take the single-instance lock; focus the existing window on a second launch.
2. Show the window immediately with a loading view.
3. Poll `GET {TODEX_API_URL}/health` (public via `@AllowAnonymous`) and `GET {TODEX_WEB_URL}/sign-in` every 1s, up to 60s.
4. Both up: `loadURL(TODEX_WEB_URL)`. Timeout: show `stack-down.html` listing which URL failed, with a Retry button.

### Config

| Var             | Default                 | Notes                                 |
| --------------- | ----------------------- | ------------------------------------- |
| `TODEX_WEB_URL` | `http://localhost:3002` | Must equal the API's `WEB_BASE_URL`   |
| `TODEX_API_URL` | `http://localhost:8091` | Must equal `NEXT_PUBLIC_API_BASE_URL` |

### Window

- Default 1280x800, min 1024x600 (the web layout starts at 1024px); persist bounds across launches.
- macOS: closing the window hides it, so reminders keep running in the page. The Dock icon shows it again; Quit ends the app. Other platforms quit when the window closes.
- Standard menu with Reload, DevTools (dev only), Zoom, Quit.
- Go menu: the sidebar pages and Inbox on ⌘1–⌘7, and Settings on ⌘,. An item shows the window and opens the page; while the stack is down it only shows the window.
- macOS menu bar icon: a dropdown with Open Todex, the Go items and Quit, so pages are one click away from any app.
- While an execution session is open, its clock stands next to the icon and the dropdown has the actions of the web session pill: what time counts for, Pause / Resume, Open session, Focus mode, Finish session.
  - `todex-web` (`components/desktop-bridge.tsx`) publishes the session and runs the commands, so the shell calls no execution API. The shell counts the seconds itself, because timers of a hidden page are throttled.
  - Without a signed-in page the menu bar shows no session.

### Security

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- `setWindowOpenHandler` and `will-navigate`: allow only the origins of `TODEX_WEB_URL` and `TODEX_API_URL`. Any other `https:` URL opens with `shell.openExternal`; anything else is denied. Follow Airove's `policy.ts` pattern.
- The preload exposes only `window.todexDesktop`: `publishSession` and `onCommand`. Main takes messages only from the top frame of the main window on the web origin and validates the session. The page cannot reach Node.

## Auth

- **Google sign-in goes through the system browser**, because Google rejects embedded webviews:
  1. In Electron, `/sign-in` navigates to `/desktop-sign-in`; the shell opens that URL in the system browser.
  2. After Google, web `/desktop-handoff` redirects to `http://127.0.0.1:47321/callback` with `state` and the session token.
  3. The shell accepts it only while a sign-in it started is pending, stores the session cookie for the API and opens `/overview`.
- Known gap: the shell does not check `state` against the sign-in it started. Close this before distributing the app.
- **Dev login** needs no Google account. Set `TODEX_DEV_LOGIN=true` on the API, then use "Continue with email" with the seeded `dev@todex.test` user.
- **Google Calendar linking (`linkSocial`) is unsupported.** The navigation policy sends Google to the system browser, so the link flow does not finish in Electron. Link the calendar from a normal browser with the same account.
- Only test addresses (`.test`, `example.com`) get the dev password. A real address in `TODEX_ALLOWED_EMAILS` signs in with Google.
- Never enable dev login in production; `assertDevLoginConfig` already throws if `NODE_ENV=production`.

## Testing

- Vitest unit tests for `readiness.ts` (timeouts, partial availability) and `policy.ts` (allowed, external, denied URLs).
- `pnpm verify:affected` for lint, unit tests, and typecheck. No automated e2e in v0.
- Manual acceptance below.

## Acceptance checklist

- [ ] `pnpm dev:todex-desktop` opens a window that reaches `/sign-in` with the stack running.
- [ ] Google sign-in through the system browser returns to the app signed in.
- [ ] Dev login works; session persists after quitting and relaunching.
- [ ] Planning (board, list, calendar), Knowledge (Tiptap doc and database table), and Execution all work.
- [ ] Agent widget streaming works (`credentials: "include"` fetch).
- [ ] With the stack stopped, the window shows the stack-down screen and Retry recovers once started.
- [ ] Every item of the Go menu and of the menu bar icon opens its page, also when the window was closed.
- [ ] External `https:` links open in the system browser; the window cannot navigate to other origins.
- [ ] Second launch focuses the existing window.
- [ ] Bounds restored on relaunch.
- [ ] The menu bar clock matches the session pill; Pause, Resume, a task checkbox and Finish work with the window closed.
- [ ] macOS: after closing the window (also from full screen) a reminder still arrives, the Dock icon shows the window, and Quit exits.

## Phase 2 (after v0)

- `todex://` protocol for the Cursor / Claude task handoff (see mcp-server-mvp.md).
- Global quick-capture shortcut.
- Optional: spawn the web dev server from main so only `docker:up` and the API are needed.

## When to revisit

Once a hosted deployment exists, either point `TODEX_WEB_URL` at the hosted app (still no web changes) or move to a static export. The latter needs `generateStaticParams` for the dynamic routes, removal of `next.config.ts` `redirects()`, API CORS / `trustedOrigins` for the app origin, and a token or deep-link auth flow.

## Open questions

- Does the agent widget's streaming behave the same in Electron's Chromium? (Expected yes; verify in acceptance.)
- Should main spawn `next dev` itself in phase 2, or stay a pure client?
