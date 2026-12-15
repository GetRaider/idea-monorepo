# Repo instructions

@AGENTS.md

## Claude Code only

- Path-scoped rules in `.claude/rules/` and `AGENTS.md` are generated from `.agents/rules/`. Edit the source and run `pnpm agents:sync`.
- `.claude/skills` is a symlink to `.agents/skills`.
- Hooks: `.claude/settings.json` runs `.agents/hooks/format-after-edit.cjs` after edits.
- Never add `Co-Authored-By` lines to commits.
