# Evolin: Tech Spec

PRD: [docs/EVL/prd/evolin.prd.md](../prd/evolin.prd.md) | Research: none | UX Design: none | System Design: none
Status: in-progress

## Approach

Keep Today, Board, and Week. Add a B2C user (email, password, httpOnly session cookie) in `evolin-api`. Do not use the Todex auth stack. Every habit has `userId`. Existing rows are assigned to `local@evolin.app` / `evolin-local`.

`triggerTime` is an optional local `HH:mm` beside the trigger. Today sorts timed habits first. No reminders.

The 30-day / 90% check only sets `establishmentEligible`. `POST /v1/habits/:id/establish` is the only transition to Established. Editing the trigger or why does not reset `establishingStartedAt`.

Definition defaults to private. Progress can be public only when the definition is public. Marketplace lists other people's public habits and open challenges. Copy requires a new why and creates a private Backlog habit with no check-ins. A challenge holds a shared definition for at most 5 people. Each member has their own habit row. Members see rates and counts, not notes or skip reasons.

Rejected: Todex better-auth, push reminders, a fourth "checking" status, goals, and one shared check-in row per challenge.

## Changes by area

- `packages/evolin-shared`: Zod contracts for auth, visibility, copy, challenges, and `establishmentEligible`.
- `apps/evolin-api`: `users`, `sessions`, `challenges`; `habits.user_id` and the new habit columns; session guard; habit queries scoped by user.
- `apps/evolin`: sign-in, trigger time, review action, marketplace, challenge screen.

## Contracts

Session cookie `evolin_session`, httpOnly, SameSite=Lax, 30 days. Passwords are scrypt hashes, minimum 8 characters. `GET /v1/me` returns `{ id, email, displayName }`. Missing session is `401 UNAUTHENTICATED`.

Habit fields added later in the slices: `triggerTime`, `definitionVisibility`, `progressVisibility`, `sourceHabitId`, `challengeId`, derived `establishmentEligible`. `CHALLENGE_MEMBER_LIMIT` is 5. Copying your own habit is `409`.

## Risks & unknowns

Cookie auth on Expo web depends on CORS `credentials: true` and `fetch` `credentials: 'include'`. Slot counts are global in the current service and must become per user. `putCheckIn` still writes `established` automatically; slice 3 removes that. Q1–Q8 stay on the defaults already in code.

## Slices

### Slice 1: Sign in and see only your habits

- Scope: Sign up, sign in, sign out, `GET /v1/me`. Habit list, check-in, week, and life-area slots are per user. A second account cannot read the first account's habit. Existing rows belong to the seeded local user.
- Out of scope: Trigger time, establishment review, marketplace, copy, challenges.
- Depends on: none
- Acceptance: e2e covers two users, a per-user slot count, and `401` with no cookie. The web app shows a sign-in screen and the existing Today, Board, and Week screens after sign-in.
- Verify: `pnpm --filter evolin-api test:e2e`
- Status: done

### Slice 2: Set a clock time on the trigger

- Scope: Optional `HH:mm` on create and edit. Today shows it beside the trigger and sorts timed habits first.
- Approved addition: An opt-in local developer account seeded from `EVOLIN_DEV_LOGIN`, `EVOLIN_DEV_EMAIL`, and `EVOLIN_DEV_PASSWORD`. Existing accounts are not overwritten. Production rejects dev login.
- Out of scope: Notifications. Slices 3–5.
- Depends on: Slice 1
- Acceptance: Omitted time stays null. `25:00` is rejected. Two habits on Today order by time. The seeded account uses normal sign-in and is unavailable when dev login is off.
- Verify: `pnpm --filter evolin-api test:e2e`
- Status: done

### Slice 3: Review a habit before it is established

- Scope: A check-in that crosses 90% over 30 days leaves the habit Establishing and eligible. Mark established frees the slot and drops it off Today. Below 90%, mark established returns 409. Editing trigger or why does not reset `establishingStartedAt`.
- Out of scope: Slices 4–5.
- Depends on: Slice 1
- Acceptance: Replaces the e2e that expects the status to flip on check-in.
- Verify: `pnpm --filter @repo/evolin-shared test && pnpm --filter evolin-api test:e2e`
- Status: done

### Slice 4: Publish, browse, and copy

- Scope: Visibility toggles, marketplace, copy with a required why. Marketplace shows all-time check-in counts and completion rate only when progress is public. Personal why, notes, and skip reasons stay private.
- Out of scope: Challenges.
- Depends on: Slice 1
- Acceptance: Copy is a private Backlog habit, `sourceHabitId` is set, source check-ins and source why are absent. Copying your own habit returns 409.
- Verify: `pnpm --filter evolin-api test:e2e`
- Status: done

### Slice 5: Join a challenge of up to 5

- Scope: Publish one habit as a challenge. A second user joins with their own why and gets a private Backlog habit. The sixth join returns 409. Members see each other's rates. Leave keeps that person's habit and history.
- Out of scope: Raising the cap, notifications, goals.
- Depends on: Slices 1 and 4
- Acceptance: Member cap and progress privacy covered in e2e.
- Verify: `pnpm --filter evolin-api test:e2e && pnpm --filter evolin typecheck`
- Status: todo

## PRD deviations

The original implementation auto-established on check-in and had no `userId`. Slice 1 added accounts; slice 3 replaced the automatic transition with explicit review. No further PRD edit. `docs/EVL/prd/evolin-mvp.prd.md` stays superseded.
