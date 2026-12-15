---
name: write-spec
description: Write a Tech Spec with vertical slices from a PRD or a Research Brief, grounded in the real codebase. Use when the user asks for a spec, a technical plan, or to slice a feature before implementation. Explicit invocation only.
disable-model-invocation: true
---

# Write Tech Spec

Produce `docs/<PROJECT>/spec/<feature>.spec.md`: the technical design and the list of vertical slices that `/implement` will execute one by one.

Input: `$ARGUMENTS` (project code and feature slug, e.g. `TDX execution-queue`, or a path to a PRD or Research Brief). If missing or ambiguous, look in `docs/<PROJECT>/prd/`, `docs/<PROJECT>/research/` and `docs/research/` and ask which one.

Project documents live in `docs/<PROJECT>/` (project codes are the commit scopes: `TAD`, `DVN`, `PRT`, `TMP`, `TDX`, `EVL`, `ARV`). Older docs may still be in `docs/prd/<PROJECT>/`; check there too until they are migrated. General documents live in `docs/`. Infer the project from the argument or the code area; ask if unclear.

## Operating mode

Work read-only until the user approves the draft. Do not edit code. Do not create `spec.md` before approval. If your tool has a plan mode, use it; otherwise behave as if it is on.

## Step 1. Locate inputs

Read, when they exist:
- Product brief: `docs/<PROJECT>/product-brief.md`
- PRD: `docs/<PROJECT>/prd/<feature>.prd.md`
- Research Brief: `docs/<PROJECT>/research/<topic>.research.md` or `docs/research/<topic>.research.md`
- UX/UI Design: `docs/<PROJECT>/design/<feature>.design.md`
- System Design: `docs/<PROJECT>/system-design/<feature>.system-design.md`
- Architecture overview: `docs/architecture.md`
- Repo rules: `AGENTS.md` / `CLAUDE.md`, plus `docs/adr/` and `docs/<PROJECT>/adr/` for every area you expect to touch

A PRD is optional. A Research Brief or an equivalent description is enough to start.

## Step 2. Readiness gate (before reading code deeply)

**With a PRD**, check:
- Scope Out exists and is concrete
- Requirements are testable
- No blocking Open questions

**Without a PRD**, derive from the brief and present for confirmation:
- Scope In
- Scope Out
- Feature-level acceptance

Do not continue until the user confirms them. These replace the PRD, so the user must own them.

If there are gaps, ask the questions in one batch (at most 5, each with your proposed default). If the gaps are systemic (no boundaries, nothing testable), say so and send the user back to fix the PRD or brief instead of guessing.

## Step 3. Explore the code

- Check every PRD hypothesis ("Hypotheses to verify in code") against the real code
- Look for existing implementations to reuse before proposing new ones
- Find the real contracts: types, schemas, APIs, events, data model
- Respect the ADRs of the touched areas. If the design conflicts with one, flag it instead of overriding it

## Step 4. Design the approach

- If a System Design exists, follow it. If it is missing and the work adds a service, a boundary or a datastore, or touches several systems, recommend a separate System Design step. Recommend only, do not block.
- If a UX Design exists, every user-visible slice must reference its screens and states.
- Never invent a contract. If something is unknown, record it under Risks & unknowns.

## Step 5. Cut vertical slices

Each slice must:
- Deliver a user-visible or externally observable result, never a layer ("DB", "API", "UI")
- Fit one agent session
- Have testable Acceptance and exact Verify commands
- State its dependencies

Slice 1 should validate the riskiest assumption of the approach.
If a slice does not fit one session, split it.

## Step 6. Present the draft and wait

Show in chat: approach summary, slice list (title and acceptance), PRD deviations, open questions. Stop and wait for approval or changes.

## Step 7. Write the file

After approval, write `docs/<PROJECT>/spec/<feature>.spec.md`, using the same `<feature>` slug as the PRD. Without a PRD, agree the slug with the user.

If the code contradicted a PRD decision, list it under PRD deviations and propose the exact PRD edit. Edit the PRD only with the user's approval, never silently.

Finish with: file path, slice list, deviations, open questions. Next step: `/implement`.

## Template

If `docs/templates/spec.template.md` exists, use it instead of the template below.

````markdown
# <Feature>: Tech Spec
PRD: link or "none" | Research: link | UX Design: link | System Design: link
Status: draft | approved | in-progress | done

## Scope (only if there is no PRD)
### Scope In
### Scope Out
### Feature-level acceptance

## Approach
Chosen design in 5-10 lines, with reasons and rejected alternatives.

## Changes by area
Modules and files affected, new modules, data model changes.

## Contracts
Types, API shapes, schemas, events. Prefer code blocks or links to real type files.

## Risks & unknowns
What could break. What was verified in code and what was not.

## Slices
### Slice 1: <user-visible result>
- Scope:
- Out of scope:
- Depends on:
- Acceptance: testable conditions (test, command, behavior)
- Verify: exact commands
- Status: todo | in-progress | done

## PRD deviations
Where the code contradicted the PRD, and the resulting PRD change.
````

## Rules

- Keep the spec short. Anything that would go stale without value is left out.
- Prefer executable artifacts (types, schemas, test names) over prose for contracts.
- Do not write implementation code in the spec.
- Do not invent requirements the PRD or brief does not support. Put them in Open questions.
