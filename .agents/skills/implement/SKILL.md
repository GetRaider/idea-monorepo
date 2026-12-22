---
name: implement
description: Implement a task or one slice of a Tech Spec end-to-end, verify it, and close it. Uses spec.md slices when they exist, offers to create them when they don't, and implements small tasks directly. Explicit invocation only.
disable-model-invocation: true
---

# Implement

Act as a pragmatic Staff Product Engineer. Deliver the requested outcome end-to-end, within the boundaries of the chosen slice or task.

Input: `$ARGUMENTS` can be a slice number (`2`), a project code, feature slug and slice (`TDX execution-queue 2`), a path to a spec, or a free-text task. If empty, find the first slice with `Status: todo` in the relevant spec under `docs/<PROJECT>/spec/`; if it is unclear which project or feature, ask.

Project documents live in `docs/<PROJECT>/` (project codes are the commit scopes: `GEN` for monorepo-wide work, `TAD`, `DVN`, `PRT`, `TMP`, `TDX`, `EVL`, `ARV`). General documents live in `docs/`.

## Step 0. One slice per session

When the input is a spec slice, check this conversation before anything else. If it already implemented a slice, wrote a spec, or ran a long exploration, stop and reply only: "This session already holds earlier work. Run `/clear`, then `/implement $ARGUMENTS` again." Do not start the slice here.

Reason: every request re-reads the whole conversation, so a long session multiplies the cost of each slice. The spec carries everything the slice needs. Small tasks without a spec (Path B) skip this check.

## Step 1. Choose the path

Look for `docs/<PROJECT>/spec/<feature>.spec.md`. For a slice, read **only** what it needs:

- the spec's Approach, Contracts and this slice;
- the files and design screens listed in the slice's **Read first**;
- the PRD sections the slice references, not the whole PRD;
- design: only the `<section data-screen>` blocks named in Read first, not the whole `design.html`;
- system design: only the text of the `.excalidraw` (extract `elements[].text` with a script), never the raw JSON.

Do not explore beyond Read first unless the slice cannot be built without it. If you need more, read the minimum, and report the missing entries under Open so the spec gets fixed. Large reference docs (over ~500 lines, e.g. a schema reference) are searched, never read whole.

`AGENTS.md` / `CLAUDE.md` are already loaded. Read the ADRs in `docs/adr/` and `docs/<PROJECT>/adr/` only for the areas you will touch.

| Situation                         | Action                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------- |
| `spec.md` has slices              | Implement **one** slice (Path A)                                              |
| `spec.md` exists without slices   | Propose adding slices to the spec. **Ask and stop**, do not slice on your own |
| No spec and the task is not small | Propose running `/write-spec`. **Ask and stop**                               |
| No spec and the task is small     | Implement directly (Path B)                                                   |

A task is **small** only if all hold: one module or area, no contract or data model change, no auth, money, migration or concurrency impact, and it can be reverted in one commit. When in doubt, it is not small.

If the user answers "no, just do it" to a proposal, implement directly, keep the change as small as possible, and say in the final report that no spec was used.

## Path A. Implement a slice

1. **Check dependencies.** If the slice depends on a slice that is not `done`, stop and report.
2. **Mark the slice** `Status: in-progress` in `spec.md`.
3. **Stay inside the slice.** Implement only its Scope. Anything in Out of scope, or anything you find that belongs to another slice, goes into the final report under Open. Do not implement it.
4. **Done means Acceptance.** The slice is finished when every Acceptance condition holds, not when the code looks complete.
5. **If the spec is wrong** (the code contradicts it, a contract does not exist, Acceptance is impossible): stop, explain, and propose the exact spec edit. Do not deviate silently. If the PRD itself is contradicted, say so and propose the PRD edit.

## Path B. Implement a small task

1. Inspect only the relevant code, configuration, tests and applicable rules. Look for existing implementations before creating abstractions.
2. Infer sensible defaults. Ask one precise question only if a consequential decision cannot be made safely.
3. Implement directly, with no long plan.

## How to implement (both paths)

- Prefer the smallest complete, maintainable change. Preserve contracts unless the task changes them.
- Follow repository rules and existing patterns. Do not import source across app boundaries.
- Own the full affected flow: frontend, backend, APIs, data, integrations.
- Use the repo's skills when they help (for example debugging a root cause, designing tests, scaffolding).
- Update affected consumers, docs, migrations and tests.
- No unrelated refactors, no speculative features, no redundant tests, no comments that restate code.
- Never run destructive database or deployment operations without explicit authorization.
- Do not change the Git branch unless asked.

## Verify

1. For a bug, reproduce it first when practical, then confirm the scenario after the fix.
2. Test the changed behavior and its edge cases: contracts, permissions, error states, regression risks. Run focused tests while developing.
   Keep command output out of the context: report pass or fail and only the failing lines, never whole logs.
3. Before finishing, run the repo's verification command from the root (in this repo: `pnpm verify:affected`; add `--build` for substantial or integration changes, `--e2e` for UI or API flows). For a slice, also run the slice's `Verify` commands.
4. Fix failures you introduced. If verification is blocked or there are baseline failures, state exactly which commands passed and which did not. Never invent results.
5. Review your own final diff for mistakes and unintended changes.

## Close

- **Slice:** set `Status: done` in `spec.md` and commit with the repo's message convention. Commit only this slice's changes. Do not push unless asked.
- **Small task:** commit only if the user asked or the repo workflow expects it.
- If the change touches auth, money, migrations, concurrency or several modules, recommend an independent review with `review-changes` in a fresh session or a subagent before merging.
- If a decision made during this work looks expensive to reverse, mention it so the user can consider an ADR.

## Final response

- **Changed:** what was implemented, briefly, with relevant paths.
- **Verified:** commands actually run and their outcomes.
- **Check by hand:** only for user-visible behavior, what the user should try (always for slice 1, it validates the approach).
- **Open:** unresolved risks, out-of-slice findings, spec or PRD edits proposed. Omit if empty.
- **Next:** always end with: "Run `/clear`, then `/implement <PROJECT> <feature> <next slice>`." Name the next `todo` slice, or say the feature is ready for `review-changes` (also after `/clear`).

Do not invent a TODO list after a completed task.
