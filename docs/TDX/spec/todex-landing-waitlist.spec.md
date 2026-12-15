# Todex landing waitlist: Tech Spec

PRD: [todex-landing.md](../prd/todex-landing.prd.md) | Research: none | UX Design: none | System Design: none
Status: approved

Branch: `feat/TDX-waitlist-sheet` from the latest `main`.

## Scope

### Scope In

- `POST /api/waitlist` route in `apps/todex-landing`
- Google Apps Script that stores signups in a Sheet and emails the owner
- Form change, duplicate handling, hidden bot field
- Env examples, `turbo.json`, the PRD's waitlist sections

### Scope Out

- Confirmation email to the visitor
- Rate limiting, CAPTCHA
- Admin UI, analytics
- FormSubmit forms in `take-and-do` and `personal-website`
- Changes to `packages/api`

### Feature-level acceptance

- A new signup on trytodex.com adds one row and sends the owner one email.
- A failed signup shows `Could not join the waitlist. Try again later.`
- No inbox address, webhook URL or secret is in the client bundle or git.

## Approach

Form → `POST /api/waitlist` → Apps Script web app → Sheet row + owner email.

Why: FormSubmit.co returned HTTP 521 on every request checked on 2026-12-07, which the browser reports as a CORS error. Apps Script is free, and the Sheet is the stored list.

Rejected:

- Browser → Apps Script directly: exposes the secret.
- Resend only: sends mail, keeps no list.

## Changes by area

All paths are under `apps/todex-landing` unless noted.

| File                                 | Change                                                                                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps-script/waitlist.gs`            | New. `doPost(e)`, pasted into the Sheet's script editor by hand.                                                                                                                                    |
| `src/app/api/waitlist/route.ts`      | New. `POST` handler.                                                                                                                                                                                |
| `src/app/api/waitlist/route.test.ts` | New.                                                                                                                                                                                                |
| `src/lib/waitlist.ts`                | Keep `isValidEmail` (used by form and route). `sendWaitlistRequest(email, website)` posts to `/api/waitlist`. Remove `getWaitlistRecipientEmail`, `WAITLIST_DEFAULT_MESSAGE`, `postFormSubmitAjax`. |
| `src/components/waitlist.tsx`        | Remove the recipient check and `Waitlist email is not configured.` Add the bot field.                                                                                                               |
| `vitest.config.ts`                   | New. Copy the shape of `apps/take-and-do/vitest.config.ts`.                                                                                                                                         |
| `package.json`                       | Add `"test": "vitest run"` and `"vitest": "catalog:"`.                                                                                                                                              |
| `.env.example`                       | Replace `NEXT_PUBLIC_WAITLIST_CONTACT_EMAIL` with `WAITLIST_WEBHOOK_URL`, `WAITLIST_WEBHOOK_SECRET`.                                                                                                |
| `/turbo.json`                        | Same replacement in `globalEnv`.                                                                                                                                                                    |
| `/docs/TDX/prd/todex-landing.prd.md`     | See PRD deviations.                                                                                                                                                                                 |

Outbound HTTP uses `httpClient` from `@repo/api/helpers` (`.cursor/rules/http-client.mdc`), in both the browser and the route.

## Contracts

### Browser → route

```ts
// POST /api/waitlist
type WaitlistRequest = { email: string; website?: string }; // website = bot field
type WaitlistResponse = { ok: boolean };
```

| Case                                                         | Status | Body            | Calls script |
| ------------------------------------------------------------ | ------ | --------------- | ------------ |
| `website` is not empty                                       | 200    | `{ ok: true }`  | no           |
| Body is not JSON, or email is invalid or over 254 characters | 400    | `{ ok: false }` | no           |
| Either env variable is missing                               | 502    | `{ ok: false }` | no           |
| Script returns `ok: true`                                    | 200    | `{ ok: true }`  | yes          |
| Anything else, including a throw or timeout                  | 502    | `{ ok: false }` | yes          |

- Timeout: `10000` ms. `httpClient` has none by default.
- Success means `response.data?.ok === true`. Do not trust the status alone: a wrongly deployed script can answer 200 with an HTML page.

### Route → Apps Script

```ts
// POST WAITLIST_WEBHOOK_URL
type WebhookRequest = { secret: string; email: string };
type WebhookResponse =
  | { ok: true; duplicate: boolean }
  | { ok: false; error: "unauthorized" | "invalid_email" | "internal" };
```

### Script behavior

- Read the body from `e.postData.contents`.
- Compare `secret` with the script property `WAITLIST_SECRET`. A missing property rejects every request.
- Open the sheet with `SpreadsheetApp.openById` and the id saved by `install`. `getActiveSpreadsheet()` is null in a web app.
- Sheet columns: `Timestamp`, `Email`. Create the header row if the sheet is empty.
- Trim and lowercase the email.
- Hold `LockService.getScriptLock()` around the duplicate check and the append.
- A value starting with `=`, `+`, `-` or `@` must be stored as text, not as a formula.
- Duplicate: return `{ ok: true, duplicate: true }`. No row, no email.
- New: append the row first, then email `Session.getEffectiveUser().getEmail()` with subject `Todex — Waitlist request` and the visitor as reply-to.
- A failed email still returns `ok: true`, because the row is saved.
- Respond with `ContentService` JSON.

### Form

- Bot field: `name="website"`, off-screen with Tailwind, `tabIndex={-1}`, `autoComplete="off"`, wrapper `aria-hidden`.
- Messages stay as they are: `Enter a valid email address.`, `Could not join the waitlist. Try again later.` (non-200), `Network error. Check your connection and try again.` (throw), `You're on the list. We'll email you when Todex opens.`

## Manual setup (owner)

Never put the URL or secret in git or a chat.

1. Create a Google Sheet in the account that should get the notifications.
2. **Extensions → Apps Script**. Paste `apps-script/waitlist.gs`. Save.
3. In the editor, select `install` and **Run**. Approve the spreadsheet permission. This stores the spreadsheet id. A web app execution cannot call `getActiveSpreadsheet()`.
4. **Project Settings → Script properties**: add `WAITLIST_SECRET`. Generate a value with `openssl rand -hex 32`.
5. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**.
6. Approve the permissions. On the unverified app warning: **Advanced** → continue.
7. Set `WAITLIST_WEBHOOK_URL` (ends in `/exec`) and `WAITLIST_WEBHOOK_SECRET` in `apps/todex-landing/.env.local` and in hosting.
8. After merge: redeploy, send one real signup, then delete `NEXT_PUBLIC_WAITLIST_CONTACT_EMAIL` from hosting.

After a later script edit, publish it with **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Risks & unknowns

- On a transport failure `httpClient` logs the whole request, including the secret and visitor email, to server logs. Accepted.
- The bot field does not stop a targeted flood. Apps Script's free limit is 100 email recipients a day; rows are still saved.
- Google's [web app](https://developers.google.com/apps-script/guides/web) and [content service](https://developers.google.com/apps-script/guides/content) guides confirm `e.postData.contents` and the redirect to `script.googleusercontent.com`, which the client must follow.
- Checked against the deployed script: `httpClient` follows the redirect; a bad secret returns `unauthorized` and a bad email returns `invalid_email`. A valid email returned `internal` because `getActiveSpreadsheet()` is null in a web app. `install` plus a new deployment version is required before a row can be written. Not verified after that: status code limits, `Session.getEffectiveUser()`.
- Not verified: the hosting runs Next.js route handlers. `next.config.ts` has no static export.

## Slices

### Slice 1: A real local signup lands in the Sheet

- Scope: script (secret check, append, email), route, form and `src/lib/waitlist.ts` switched off FormSubmit, env example, `turbo.json`.
- Out of scope: duplicates, bot field, tests.
- Depends on: manual setup steps 1–7 (local only).
- Acceptance:
  - A new email in the local dialog adds one row, sends one email and shows the success message.
  - A wrong `WAITLIST_WEBHOOK_SECRET` shows `Could not join the waitlist. Try again later.` and adds no row.
- Verify:
  ```bash
  pnpm --filter @repo/api build
  pnpm --filter todex-landing exec tsc --noEmit
  pnpm --filter todex-landing lint
  pnpm dev:todex-landing   # http://localhost:3003
  ```
- Status: todo

### Slice 2: Duplicates, bots and failures behave; ready to deploy

- Scope: duplicate check, lock, formula guard, email failure handling, bot field, tests, PRD edit.
- Out of scope: everything in Scope Out.
- Depends on: Slice 1. Re-paste the script and publish a new version.
- Acceptance:
  - A repeat email, in any letter case, shows success with no new row or email.
  - Tests in `route.test.ts`, with `httpClient.post` mocked:
    - `saves a valid email through the webhook`
    - `rejects an invalid email without calling the webhook`
    - `accepts and drops a submission with the bot field filled`
    - `returns 502 when the webhook is not configured`
    - `returns 502 when the webhook rejects the request`
    - `returns 502 when the webhook answers with non-JSON`
    - `returns 502 when the request throws`
  - `grep -r "NEXT_PUBLIC_WAITLIST\|formsubmit" apps/todex-landing/src apps/todex-landing/.env.example turbo.json` finds nothing.
- Verify:
  ```bash
  pnpm --filter @repo/api build
  pnpm --filter todex-landing test
  pnpm --filter todex-landing exec tsc --noEmit
  pnpm --filter todex-landing lint
  pnpm --filter todex-landing build
  ```
- Status: todo

## PRD deviations

Update `docs/TDX/prd/todex-landing.prd.md` in Slice 2:

| PRD says                                                                     | Change to                                                      |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `No landing API.`                                                            | `POST /api/waitlist` forwards to an Apps Script web app.       |
| Waitlist mail goes through `postFormSubmitAjax` to FormSubmit                | Signups are stored in a Google Sheet; the owner gets an email. |
| `Repeat submits are allowed.`                                                | Repeats succeed but add no row or email.                       |
| `Waitlist email is not configured.` and `NEXT_PUBLIC_WAITLIST_CONTACT_EMAIL` | Removed. A missing config shows the generic failure message.   |

Also update the PRD's testing line for the waitlist to match the tests above. Leave other outdated PRD sections for a separate pass.
