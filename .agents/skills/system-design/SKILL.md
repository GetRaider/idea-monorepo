---
name: system-design
description: Create or update a System Design as an Excalidraw diagram with components, data flow and a decisions block. Use when work adds a service, boundary or datastore, touches several systems, or is critical for scale, security or performance. Does not change application code.
disable-model-invocation: true
---

# System Design

Produce `docs/<CODE>/system-design/<feature>.excalidraw`: components, data flow and the chosen option with rejected alternatives, in one Excalidraw file. Excalidraw only: no separate Markdown.

Input: `$ARGUMENTS` is a project code and feature slug, a PRD path, or a description.

## Step 1. Check it is needed

A System Design is needed when the work adds a service, a boundary or a datastore, touches several systems, is critical for scale, security or performance, or the approach would not fit in about ten lines of a spec. Otherwise say so and suggest `write-spec`, whose Approach section is enough.

## Step 2. Inputs

Read when they exist: the PRD (or Research Brief), `docs/architecture.md`, `docs/<CODE>/architecture.md`, `docs/<CODE>/data-model.md`, ADRs in `docs/adr/` and `docs/<CODE>/adr/`, an existing diagram with the same slug (update it), and the real code of the affected apps and packages. Do not invent components that the code or the PRD does not support.

## Step 3. Design

- Requirements and constraints first: load, latency, data size, consistency, security, cost. Use numbers where the PRD gives them.
- Draw the simplest design that meets them. Compare at least two options for every significant choice.
- Attack it before calling it done: slow or failing dependencies, retries and duplicates, concurrent writes, partial failure, 10× load, deploys and migrations, old clients. Each important break ends in a design change, an accepted risk with a reason, or a test the spec must include.

## Step 4. Write the Excalidraw file

- Start from `docs/templates/system-design.template.excalidraw`. Keep it valid Excalidraw JSON (`"type": "excalidraw"`, `"version": 2`).
- Components as labeled rectangles (name plus the app or package path), data flow as labeled arrows (protocol, payload, sync or async).
- Keep the **Decisions** text block current: chosen option and why, rejected options and why, constraints with numbers, accepted risks, open questions. Agents read this block; the drawing alone does not carry the reasoning.
- Show the draft summary in chat first, then write the file after the user's approval.

Reply with the path, the decisions, accepted risks and open questions. Decisions that are expensive to reverse are ADR candidates after implementation. Next step: `write-spec`.
