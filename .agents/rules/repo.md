---
description: Repo map, docs layout, skills and verification for every agent
alwaysApply: true
order: 0
---

# Repo map

- `apps/`: products. `packages/`: shared `@repo/*` packages. `tools/`: build helpers.
- Project codes are the commit scopes: `GEN` (monorepo-wide), `TAD` Take&Do, `DVN` Devinity, `PRT` personal website, `TMP` Tempo, `TDX` Todex, `EVL` Evolin, `ARV` Airove.

## Docs

- Process: `docs/framework.md`. Agent setup: `docs/agent-setup.md`. Templates: `docs/templates/`.
- Project docs: `docs/<CODE>/` with `product-brief.md`, `research/`, `prd/`, `design/` (HTML), `system-design/` (Excalidraw), `spec/`, `adr/`. Files are `<feature>.<type>.<ext>`; one slug per feature across all its docs.
- Before changing an area, read the ADRs in `docs/adr/` and `docs/<CODE>/adr/` that cover it. Do not "fix" a recorded decision without saying so.

## Skills

Procedures live in `.agents/skills/`. Main flow: `research` (or, to capture a finished chat, `write-research-brief` for the one-page brief and `write-research-overview` for the full record) → `write-prd` → `system-design` / `ux-design` → `write-spec` → `implement` → `review-changes`.

## Verification

Run `pnpm verify:affected` before finishing a change (add `--build` for integration changes, `--e2e` for UI or API flows). Report only commands you actually ran.

## Agent configuration

`.agents/` is the source of truth for rules, skills, hooks and scripts. `AGENTS.md`, `.cursor/rules/` and `.claude/rules/` are generated: edit `.agents/rules/` and run `pnpm agents:sync`.
