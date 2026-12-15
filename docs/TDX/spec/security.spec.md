# Todex Production Security Hardening: Tech Spec

PRD: none | Research: security review of `idea-monorepo` at `dcf950e` (2026-12-09) | UX Design: none | System Design: none
Status: draft

Branch: `fix/TDX-prod-security` from the latest `main`. Commits are header-only (commitlint), one per slice.
Goal: Todex can run in production with the owner's main Google account connected.

## Scope

### Scope In

- Reject cross-site writes to `/v1/*` (CSRF).
- Encrypt the stored Google tokens, get them through Better Auth, and revoke them at Google on disconnect.
- Refuse to boot in production with weak config; bind dev Postgres and Redis to localhost; fix `.env.example` and the README.
- MCP consent screen shows which app is asking.
- Agent prompt, render-time HTML sanitizing and basic rate limits (defense in depth).

### Scope Out

- Publishing the Google consent screen and any Google verification (manual checklist below).
- Hosting: TLS, database network rules, backups.
- `apps/todex-landing/apps-script/waitlist.gs` (keep it on the second Google account).
- Restricting MCP client registration on the server: `@better-auth/oauth-provider@1.7.29` has no redirect-URI allowlist option. See Risks.
- Narrowing `calendar.events`. Google has no per-calendar scope.
- Secret rotation tooling.

### Feature-level acceptance

- A cross-site form POST to any `/v1` mutation creates nothing and returns 4xx.
- `accounts.access_token` and `accounts.refresh_token` for Google are not plaintext, and Calendar sync still works.
- Disconnect revokes the grant at Google. Calendar sync needs a new consent afterwards.
- `NODE_ENV=production` fails at boot with the default secret, a non-https URL, an empty allowlist or a `:password@` database URL.
- The consent page shows where the app will redirect.

## Approach

The session cookie is `SameSite=None` over https and `AuthModule` parses form bodies, so a form on another site can mutate Todex as the signed-in user. Fix it in two layers:

1. Turn off urlencoded parsing outside `/api/auth`. The web client sends JSON only, and a cross-origin JSON request needs a CORS preflight, which already fails.
2. Add a middleware that rejects foreign `Origin` or `Sec-Fetch-Site: cross-site` on non-safe methods. Cookies move to `SameSite=Lax` by default.

Google tokens are encrypted by Better Auth (`account.encryptOAuthTokens`). The Calendar service stops reading and refreshing tokens itself and calls `auth.api.getAccessToken`, which decrypts, refreshes and re-encrypts. This removes the manual refresh code and the second copy of the client secret logic.

Rejected:
- CSRF tokens: more client work, and Origin plus `SameSite=Lax` covers modern browsers and Electron.
- Custom AES for tokens: Better Auth already ships it, and its decrypt path accepts old plaintext rows, so no migration is needed.
- Turning off dynamic client registration: MCP clients (Claude, Cursor) depend on it.

## Changes by area

`apps/todex-api`
- `src/modules/app.module.ts`: `AuthModule.forRoot({ …, bodyParser: { urlencoded: { enabled: false } } })`. The `/api/auth` path is skipped by the parser, so OAuth token requests still work.
- `src/guards/cross-site-guard.ts` (new): pure `isCrossSiteWrite(input)` and an Express middleware. `src/main.ts` registers it right after `enableCors`.
- `src/auth.ts`: `account.encryptOAuthTokens: true`; cookie `sameSite` from `env.auth.cookieSameSite`; `useSecureCookies` follows `https://` of `API_BASE_URL`.
- `src/env/env.ts`: new `AUTH_COOKIE_SAMESITE` (`lax` | `none`, default `lax`); exported `assertProductionConfig`, called next to `assertDevLoginConfig`.
- `src/modules/calendar/google-calendar.service.ts`:
  - `accessToken(account)` becomes `accessToken(userId)` and calls `auth.api.getAccessToken({ body: { accountId, userId } })` for that user's Google account. `@better-auth/1.7.29` has no `providerId` selector on this endpoint. Any failure maps to the current `ForbiddenException("Reconnect Google to allow calendar access")`.
  - Remove the manual refresh (`oauth2.googleapis.com/token`) and its `env.google.*` use. Update every caller (`sync`, `pull`, `pushEvent`, `pushTask`, `removeEvent`).
  - `disconnect(userId)`: get an access token, POST `https://oauth2.googleapis.com/revoke` with `token=<access token>` (Google revokes the paired refresh token too), then set `accessToken`, `refreshToken`, `accessTokenExpiresAt`, `scope` to `null` on the Google `accounts` row and disable the integration as today. Revoke failure is logged and does not block clearing.
- `docker-compose.yml`: `127.0.0.1:5434:5432` and `127.0.0.1:6379:6379`; comment that the file is dev-only.
- `.env.example`: fix the Google comment to name `calendar.events`; add `AUTH_COOKIE_SAMESITE`.
- `../README.md`: production checklist section (below).

`apps/todex-web`
- `src/app/oauth/consent/describe-redirect.ts` (new, pure) and `page.tsx`: show the redirect target; Allow stays disabled without `redirect_uri`.
- `src/app/calendar/calendar-task-view.tsx`: sanitize `task.description` before `dangerouslySetInnerHTML` with `isomorphic-dompurify` (plain `dompurify` returns input unchanged during SSR).

`apps/todex-api` (defense in depth)
- `src/helpers/sanitize-task-html.helper.ts`: add `transformTags` so every `a` gets `rel="noopener noreferrer"`.
- `src/modules/agent/context/context.service.ts`: extend the data-not-instructions line.
- Rate limits: `@nestjs/throttler` for `/v1`; a per-user fixed window in `McpHttp.handle`.

## Contracts

Cross-site guard decision table (`isCrossSiteWrite` returns `true` = reject with 403):

| Method | Path | `Sec-Fetch-Site` | `Origin` | Result |
|---|---|---|---|---|
| GET, HEAD, OPTIONS | any | any | any | allow |
| any | `/api/auth/*`, `/mcp`, `/.well-known/*` | any | any | skip (own origin check or bearer token) |
| write | `/v1/*` | `cross-site` | any | reject |
| write | `/v1/*` | other or absent | present, not the web origin | reject |
| write | `/v1/*` | `same-origin`, `same-site`, `none` or absent | absent or the web origin | allow |

The web origin is `new URL(env.web.baseUrl).origin`. Requests without browser headers (tests, curl) are allowed because an attacker cannot attach the victim's cookie to them.

Production config rules (`assertProductionConfig`, throws `Error` naming the first broken rule):

```ts
// each case has a test
BETTER_AUTH_SECRET.length >= 32 && !includes("replace-with") && !includes("your_random")
API_BASE_URL.startsWith("https://") && WEB_BASE_URL.startsWith("https://")
TODEX_ALLOWED_EMAILS has at least one address
!DATABASE_URL.includes(":password@")
// when AUTH_COOKIE_SAMESITE === "none": allowed, logs one warning
```

Consent redirect description:

```ts
type RedirectInfo =
  | { kind: "web"; label: string }      // https host, e.g. "example.com"
  | { kind: "local"; label: string }    // 127.0.0.1, localhost, [::1] → "An app on this computer"
  | { kind: "app"; label: string }      // custom scheme, e.g. "cursor://"
  | { kind: "unknown"; label: string }; // invalid, javascript:, data:, empty
```

## Risks & unknowns

Verified in code or by running a test:
- `AuthModule` parses urlencoded bodies outside `/api/auth` by default (`@thallesp/nestjs-better-auth@2.8.0`), and the option to turn it off exists in its types.
- A simulated form POST with `Origin: https://evil.example` passes the parser and a copy of `CreateCalendarEventBodySchema`. The full app was not run.
- `todex-web` sends no form-encoded bodies to `/v1` (only `URLSearchParams` in query strings).
- `better-auth@1.7.29`: `encryptOAuthTokens` encrypts on write; `decryptOAuthToken` returns old plaintext unchanged; `auth.api.getAccessToken` with `userId` works for server-side calls and refreshes expired tokens.
- Git history, 179 commits, has no committed `.env` files and no key patterns, only placeholder `BETTER_AUTH_SECRET` values. This is a pattern grep, not gitleaks.
- `DocsService.requireInWorkspace` checks the workspace. Tenant isolation was sampled, not audited everywhere.

Not verified:
- The exploit against a running server with a real session.
- Google's revoke behavior in practice. Confirm in `myaccount.google.com/connections` after Slice 2.
- Where Todex will be hosted. If web and API are on different registrable domains, set `AUTH_COOKIE_SAMESITE=none` and the Origin guard becomes the only CSRF layer. Prefer one domain (`app.` and `api.`).
- Whether any non-browser client sends a foreign `Origin` to `/v1`. None is known.
- A server-side redirect-URI allowlist for MCP clients. Revisit when `@better-auth/oauth-provider` adds one.

Behavior changes:
- Disconnect now needs a new consent to turn Calendar sync back on.
- Losing or changing `BETTER_AUTH_SECRET` makes stored tokens undecryptable. The user reconnects Google. `BETTER_AUTH_SECRETS` supports rotation.
- Existing plaintext Google rows keep working. Sign out and in once to store an encrypted refresh token.

## Slices

Slices 1 to 3 are required before the main Google account is connected. Slices 4 to 6 are required before anyone else uses Todex.

### Slice 1: Cross-site writes are rejected

- Scope: urlencoded parsing off outside `/api/auth`; `cross-site-guard.ts` and its registration; `AUTH_COOKIE_SAMESITE` and the cookie settings; env example line.
- Out of scope: CSRF tokens; any web UI change.
- Depends on: none.
- Acceptance:
  - `src/guards/cross-site-guard.test.ts` covers every row of the decision table, plus `Origin: null` (reject) and a request with neither header (allow).
  - `test/csrf.e2e-spec.ts`:
    - signed-in cookie + `application/x-www-form-urlencoded` + `Origin: https://evil.example` to `POST /v1/calendar/events` → 403, no row created;
    - the same body as JSON with `Origin` = web origin → 201;
    - a form-encoded `POST /api/auth/oauth2/token` still reaches Better Auth (the existing `mcp.e2e-spec.ts` flow passes).
  - Local dev still works: web on `http://localhost:3002` against API on `http://localhost:8091`, sign in and create an event.
- Verify:
  - `pnpm --filter todex-api test -- cross-site-guard`
  - `pnpm --filter todex-api test:e2e`
  - `pnpm verify:affected`
  - Manual: `curl -i -X POST "$API/v1/calendar/events" -b cookies.txt -H "Origin: https://evil.example" -H "Content-Type: application/x-www-form-urlencoded" --data "title=x&start=2026-12-10T10:00:00Z&end=2026-12-10T11:00:00Z&timeZone=Europe/Warsaw"` returns 403.
- Status: done

### Slice 2: Google tokens are encrypted and revoked on disconnect

- Scope: `encryptOAuthTokens`; the Calendar service uses `auth.api.getAccessToken` everywhere; manual refresh removed; `disconnect` revokes and clears.
- Out of scope: a script to re-encrypt old rows; UI copy for the disconnect dialog (add one line saying it needs reconnecting if the dialog exists).
- Depends on: none (can run before Slice 1; order does not matter).
- Acceptance:
  - `google-token.db.test.ts`: after storing a Google account through Better Auth, the DB value differs from the plaintext and `auth.api.getAccessToken` returns the plaintext; an expired access token is refreshed (mocked Google) and the stored value stays encrypted.
  - Existing `google-pull.db.test.ts`, `task-mirror.db.test.ts` and `guest-updates.db.test.ts` pass unchanged.
  - Disconnect test: one revoke call with the access token, `accessToken`, `refreshToken` and `scope` are `null`, `status().needsConsent` is `true`, `enabled` is `false`. A failing revoke (mock 400) still clears the row.
  - `rg "oauth2.googleapis.com/token|env.google" apps/todex-api/src/modules/calendar` returns nothing.
- Verify:
  - `pnpm --filter todex-api test`
  - `pnpm --filter todex-api lint`
  - `pnpm verify:affected --build`
  - Manual: sign out and in with Google, then `select left(access_token, 6), left(refresh_token, 6) from accounts where provider_id = 'google'` shows neither `ya29.` nor `1//`; sync works; Disconnect then removes Todex from `myaccount.google.com/connections` (or it no longer lists calendar access).
- Status: done

### Slice 3: Production boots only with safe config

- Scope: `assertProductionConfig` and tests; compose port bindings; `.env.example` comment; README "Production checklist".
- Out of scope: secret generation tooling; Dockerfile or deploy files.
- Depends on: Slice 1 (the `AUTH_COOKIE_SAMESITE` env).
- Acceptance:
  - `src/env/production-config.test.ts`: one failing case per rule, one passing full config, `none` cookie logs a warning once.
  - `docker compose -f apps/todex-api/docker-compose.yml config` shows `127.0.0.1` for the db and redis ports.
  - README checklist lists the manual steps below.
- Verify:
  - `pnpm --filter todex-api test -- production-config`
  - `NODE_ENV=production BETTER_AUTH_SECRET=replace-with-a-long-random-secret pnpm --filter todex-api prod` exits non-zero with the rule's message.
  - `pnpm verify:affected`
- Status: done

### Slice 4: MCP consent shows who is asking

- Scope: `describe-redirect.ts` with tests; consent page shows the redirect label and a warning line ("Allow only if you just started this connection from that app"); Allow disabled without `redirect_uri`.
- Out of scope: server-side client allowlist; renaming scopes.
- Depends on: none.
- Acceptance:
  - `describe-redirect.test.ts`: `https://example.com/callback` → `web` / `example.com`; `http://127.0.0.1:53682/callback`, `http://localhost:1234/cb` and `http://[::1]:9/cb` → `local`; `cursor://anysphere.cursor-mcp/oauth/callback` → `app`; `javascript:alert(1)`, `data:text/html,x`, `not a url` and empty → `unknown`.
  - Browser pass: start an MCP connection from a client, the page shows the redirect host and the warning, Deny and Allow both still finish the flow.
- Verify:
  - `pnpm --filter todex-web test -- describe-redirect`
  - `pnpm --filter todex-web lint`
  - `pnpm verify:affected`
- Status: done

### Slice 5: Task HTML is sanitized again at render

- Scope: `isomorphic-dompurify` in `todex-web` for the one `dangerouslySetInnerHTML`; forced `rel` on links in the server sanitizer.
- Out of scope: changing the allowed tags.
- Depends on: none.
- Acceptance:
  - `sanitize-task-html.helper.test.ts`: `<a href="https://x.test" target="_blank">` comes out with `rel="noopener noreferrer"`.
  - Web test: rendering `<img src=x onerror=alert(1)><p>ok</p>` leaves `<p>ok</p>` and no `onerror`.
  - The calendar task view renders existing descriptions (lists, links, mentions with `data-target-*`) unchanged.
- Verify:
  - `pnpm --filter todex-api test -- sanitize-task-html`
  - `pnpm --filter todex-web test`
  - `pnpm --filter todex-web build`
- Status: done

### Slice 6: Agent text boundary and rate limits

- Scope: extend the prompt line in `context.service.ts` to name calendar events, docs and text synced from Google as data; `@nestjs/throttler` global guard on `/v1` (default 300 per minute per user id, else per IP; agent routes 20 per minute); per-user fixed window of 120 requests per minute in `McpHttp.handle` returning 429.
- Out of scope: Redis-backed counters (single instance for now); changing the write-confirmation flow, which already pauses writes unless the exact call was allowed.
- Depends on: none.
- Acceptance:
  - `context.service` test asserts the system prompt contains the new data-not-instructions sentence.
  - Throttle test: request 301 in a minute returns 429; the 121st MCP call in a minute returns 429; other users are unaffected.
  - `test/mcp.e2e-spec.ts` still passes.
- Verify:
  - `pnpm --filter todex-api test`
  - `pnpm --filter todex-api test:e2e`
  - `pnpm verify:affected`
- Status: done

## Manual checklist before connecting the main account

These are not code. Put them in the README section from Slice 3.

- Create a separate production OAuth client in Google Cloud. Authorized redirect: `https://<api-host>/api/auth/callback/google`. Set the consent screen to "In production" (in "Testing", refresh tokens expire after 7 days). Expect an "unverified app" warning.
- Set `NODE_ENV=production`, `TODEX_DEV_LOGIN` unset, `TODEX_ALLOWED_EMAILS` to your own address only, a fresh 32+ character `BETTER_AUTH_SECRET`.
- Put web and API on one registrable domain and keep `AUTH_COOKIE_SAMESITE=lax`.
- Keep Postgres and Redis off the public internet.
- Passkey or 2FA on the Google account and on the hosting account.
- Run `gitleaks detect` over the full history before the first deploy.
- After the first production login, check that `accounts` tokens are encrypted (Slice 2 query).
- Keep the waitlist Apps Script on the second Google account.

## PRD deviations

None. There is no PRD for this work.
