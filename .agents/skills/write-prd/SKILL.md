---
name: write-prd
description: Write or refine a PRD from a Research Brief or the user's description, using the repo PRD template. Use when the user asks for a PRD or product requirements. Read-only for application code.
disable-model-invocation: true
---

# Write PRD

Produce `docs/<CODE>/prd/<feature>.prd.md`: what the feature does and why, so that `write-spec` can design it without guessing.

Input: `$ARGUMENTS` is a project code and feature slug, a path to a Research Brief, or a description.

## Step 1. Locate inputs

Read when they exist:

- `docs/<CODE>/product-brief.md`
- the Research Brief in `docs/<CODE>/research/` or `docs/research/`
- an existing PRD with the same slug: refine it, do not create a duplicate
- `docs/templates/prd.template.md`

If there is no Research Brief, work from the user's description and say so in the PRD header (`Research: none`).

## Step 2. Readiness check

Before writing, check that the input can fill these sections:

- **Scope Out:** concrete exclusions
- **Requirements:** each one testable
- **Decisions:** each with a reason and rejected alternatives
- **Open questions:** none that block the spec

Ask about high-impact gaps in one batch (at most five, each with your proposed default). For non-blocking uncertainty, state the assumption and record it as an open question. If the gaps are systemic (no boundaries, nothing testable), say so and suggest running `research` first.

## Step 3. Write

- Follow the template sections exactly.
- Scope In is behavior, not a task list. Scope Out is explicit.
- Add non-functional requirements only where they matter, with numbers.
- Do not pre-decide implementation without evidence. Put likely touched areas under "Hypotheses to verify in code".
- Do not invent features, users or metrics the input does not support.
- Use the same `<feature>` slug the research used, or agree one with the user. Later designs and specs reuse it.

## Step 4. Review and save

Show the draft in chat, wait for approval or changes, then write the file with `Status: draft` (or `approved` if the user approved it). Reply with the path, the most consequential assumptions and the open questions.

Next step: `system-design` and/or `ux-design` if needed, then `write-spec`.
