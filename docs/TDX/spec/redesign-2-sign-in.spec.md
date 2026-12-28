# Redesign 2 — Sign-in: Tech Spec

PRD: none (the user asked for specs and implementation of all remaining Redesign 2 areas on 2026-12-22, without a separate approval of each draft) | Research: [redesign-2.research.md](../research/redesign-2.research.md) | UX Design: [`todex-v9.html`](../design/redesign-2.design.html), referenced by function and CSS class; the later definition wins | System Design: none (web only)
Status: done

## Scope

### Scope In

- `/sign-in`: Google, email and password, the disabled Sign up with a tooltip, Join the waitlist, each step in the same card.
- `/sign-up`, `/sign-in/restricted`, `/desktop-sign-in` in the same frame.

### Scope Out

- Magic link: rejected in the research brief. The "Check your inbox" step of v9 is a leftover.
- Password reset: the API sends no email. "Forgot password?" is shown disabled with the reason, as v9's message says.
- The "Terms" and "Privacy Policy" line: neither page exists. It comes with the pages.
- `/oauth/consent`: not a sign-in step and not in v9.

### Feature-level acceptance

- At 1440, 1024 and 390px the steps match v9 `renderAuth`, except for Scope Out.
- Existing behavior stays: `next` after sign-in, the desktop handoff through the system browser, the invite list in the API, the bot field of the waitlist form.

## Approach

**No API change.** Better Auth already has Google, email and password with sign-up off, and the invite list (`apps/todex-api/src/auth.ts`). The waitlist already has its route.

**The steps are state of the page, not routes.** The query of `/sign-in` carries `next` and, for MCP clients, the OAuth request; a route per step would have to pass all of it on.

**The waitlist is a step in the card, not a dialog,** as in v9. One `WaitlistCard` serves `/sign-in`, `/sign-up` and `/sign-in/restricted`.

**`next` must stay on this site.** Today `//example.com` passes the "starts with /" check and sends the user to another site after sign-in. A pure helper resolves it against the origin.

## Changes by area

- `apps/todex-web/src/components`: `auth-shell.tsx` (frame, card, back), `join-waitlist.tsx` → `waitlist-card.tsx`.
- `apps/todex-web/src/app`: `sign-in/page.tsx`, `sign-up/page.tsx`, `sign-in/restricted/page.tsx`, `desktop-sign-in/page.tsx`.
- `apps/todex-web/src/lib/next-path.ts` with a test.

## Contracts

```ts
// Same-origin path with its query and hash, "/overview" for anything else.
nextPath(next: string | null): string;
```

## Risks & unknowns

- The browser checks run without a real Google account. Sign in once with Google and once from the desktop app before release.

## Slices

### Slice 1: The sign-in card and its steps

- Scope: everything in Scope In.
- Out of scope: see Scope Out.
- Depends on: none
- Read first: the four pages, `components/auth-shell.tsx`, `components/join-waitlist.tsx`, `lib/auth-client.ts`; v9 `renderAuth` and the `#auth` styles.
- Acceptance:
  - Google starts with the right return address, from the browser and from the desktop app;
  - wrong credentials, an account that is not invited and a failed request each show their own message, and the fields keep their values;
  - the waitlist step says so when the address is on the list, and shows an error when it is not saved;
  - `next` with another host leads to Overview;
  - every step works with the keyboard, and a new step puts the focus in its first field.
- Tests: `next-path.test.ts`: `keeps a path on this site`, `ignores another host`.
- Verify: `pnpm --filter todex-web test`, `pnpm verify:affected --build`.
- Status: done
