# 0003. Shared agent configuration across tools

Status: Accepted (December 2026)

## Context

The same repo is used from Claude Code, Cursor and Zed. Each tool has its own rule and skill locations, and per-tool copies drift.

## Decision

- `AGENTS.md` is the single file of rules. `CLAUDE.md` imports it with `@AGENTS.md` and adds only Claude-specific parts.
- Skills live only in `.agents/skills/<skill>/SKILL.md`, in a flat layout. `.claude/skills` is a symlink to it.
- There are no separate commands. Every command is a skill; skills with side effects set `disable-model-invocation: true`.
- `.cursor/rules` is migrated into `AGENTS.md` and skills.

## Rejected alternatives

- **Per-tool configuration:** duplicated content that drifts.
- **`CLAUDE.md` as the primary file:** not every tool reads it.
- **Skills in `.claude/skills/` only:** Zed does not read that location.

## Consequences

- One edit applies to every tool.
- Claude-only features (hooks, subagents) stay in `CLAUDE.md` and `.claude/`.
- The symlink and the slash commands in Zed with Claude Code must be checked in practice.
