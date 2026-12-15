---
name: ux-design
description: Create or update a UX/UI design as a self-contained HTML mock with every screen and state, using the target app's design tokens. Use when the user asks for a UI design, mockup, screens or UX for a feature. Does not change application code.
disable-model-invocation: true
---

# UX/UI Design

Produce `docs/<CODE>/design/<feature>.design.html`: the screens and states of a feature, as a page that opens in a browser and uses the same semantic classes as the code. HTML only: no Figma, no image generation.

Input: `$ARGUMENTS` is a project code and feature slug, a PRD path, or a description, optionally with a screenshot of the current UI.

## Step 1. Inputs

Read when they exist:

- the PRD `docs/<CODE>/prd/<feature>.prd.md` (or the Research Brief when there is no PRD)
- the product brief and an existing design with the same slug: update it, do not duplicate
- the target app's tokens in its `globals.css` and its current screens in code, so the mock matches the real product
- `docs/templates/design.template.html`
- `.agents/rules/frontend-styling.md`

## Step 2. Plan the screens

List the screens and, for each, its states: default, empty, loading, error, and success when it submits something. Confirm the list with the user if the PRD does not make it obvious.

## Step 3. Build

- Start from the template. Replace its `:root` with the target app's tokens.
- One `<section data-screen>` per screen, one `<figure data-state>` per state.
- Use the semantic Tailwind classes the app uses (`bg-background`, `text-muted-foreground`, `border-border`, ...), Radix and shadcn-like structure, real copy, no lorem ipsum.
- Under each screen, write interaction notes: what is clickable, what happens, keyboard behavior, focus.
- Keep the file self-contained; the only external script is the Tailwind CDN. No real API calls, no app source imports.
- Accessibility: labels on inputs, visible focus, sufficient contrast with the app's tokens.

## Step 4. Check and save

Open the file in a browser if your tool can, and check every state renders. Save to `docs/<CODE>/design/<feature>.design.html` and link it from the PRD header. Reply with the path, the screens and states covered, and assumptions.

Do not implement application code. `write-spec` turns this design into slices.
