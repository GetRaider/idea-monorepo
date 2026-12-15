# 0003. Shared agent configuration across tools

Status: Accepted (December 2026)

## Context

The same repo is used from Claude Code, Cursor and Zed. Each tool has its own rule and skill locations, and per-tool copies drift.

## Decision

- `.agents/` is the single source for rules, skills, hooks and scripts.
- Always-on rules are generated into the root `AGENTS.md`, which Cursor and Zed read directly and `CLAUDE.md` imports with `@AGENTS.md`.
- Path-scoped rules are generated from `.agents/rules/` into `.cursor/rules/*.mdc` and `.claude/rules/*.md` by `.agents/scripts/sync-agents.mjs`; a pre-commit check keeps them in sync.
- Skills live only in `.agents/skills/<skill>/SKILL.md`, flat. `.claude/skills` is a symlink to it.
- There are no separate commands. Every command is a skill; skills with side effects set `disable-model-invocation: true`.
- Hook logic lives in `.agents/hooks/`; each tool keeps only its own hook config pointing to it.

## Rejected alternatives

- **Per-tool configuration:** duplicated content that drifts.
- **`CLAUDE.md` as the primary file:** not every tool reads it.
- **Skills in `.claude/skills/` only:** Zed does not read that location.
- **`.cursor/` as the source (the previous setup):** ties every tool to Cursor's folder and needed manual copies into `.claude/rules/`.
- **Symlinks from `.cursor/rules/` and `.claude/rules/` to `.agents/rules/`:** both tools have open bugs where symlinked rules are silently not loaded (December 2026), and their frontmatter differs (`globs` in Cursor, `paths` in Claude Code), so one file cannot serve both. Generated, committed copies always load; the pre-commit check keeps them in sync.
- **Generated rules that are not committed (created on install):** a session without `pnpm install` would run without path-scoped rules.
- **Rules only in nested `AGENTS.md` files:** loses path scoping in Cursor and Claude Code, and nested support in Claude Code is not verified.

## Consequences

- One edit applies to every tool.
- Claude-only features (hooks, subagents) stay in `CLAUDE.md` and `.claude/`.
- Generated files must never be edited by hand; the pre-commit check catches it.
- Zed sees no path-scoped rules.
- The symlink and the slash commands in Zed with Claude Code must be checked in practice.
