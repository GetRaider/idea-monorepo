# Agent Setup

How rules, skills, hooks and scripts are organized so every coding agent reads the same thing (ADR 0003).

## Layout

```
.agents/                             # source of truth, edit only here
  rules/<name>.md                    # frontmatter: description, alwaysApply + order, or globs
  skills/<skill>/SKILL.md            # every procedure; flat layout
  hooks/format-after-edit.cjs        # shared hook script
  scripts/sync-agents.mjs            # generates the files below
  scripts/verify-affected.mjs        # pnpm verify:affected

AGENTS.md                            # generated: all alwaysApply rules
CLAUDE.md                            # @AGENTS.md import plus Claude-only notes
.cursor/rules/<name>.mdc             # generated: scoped rules for Cursor
.claude/rules/<name>.md              # generated: scoped rules for Claude Code
.claude/skills -> ../.agents/skills  # symlink for Claude Code
.cursor/hooks.json                   # Cursor hook config, calls .agents/hooks/
.claude/settings.json                # Claude Code hook config, calls .agents/hooks/
```

Rule: a tool reads `.agents/` directly where it can (Cursor and Zed read `.agents/skills/`). A symlink is used only for skills in Claude Code, which does not read `.agents/`. Rules are generated, never symlinked: symlinked rules can silently fail to load in both Cursor and Claude Code, and the two tools use different frontmatter (ADR 0003). No `.cursor/skills` symlink either: Cursor already reads `.agents/skills/` and `.claude/skills/`, and a third path could list skills twice.

Tool-specific files exist only where a tool cannot read `.agents/`: the root `AGENTS.md`, scoped rules in each tool's format, and hook configs (each tool has its own hook format).

## Rules

- Add or change a rule in `.agents/rules/`, then run `pnpm agents:sync`. The pre-commit hook runs `pnpm agents:check` when rule files are staged and fails if generated files are out of date.
- `alwaysApply: true` rules go into `AGENTS.md`, ordered by `order`. Keep them short: they load into every session.
- Rules with `globs` become path-scoped rules in Cursor and Claude Code. Zed and Codex do not support path scoping, so they see only `AGENTS.md`.

## Skills

- Every former command is a skill. There is no `.cursor/commands` or `.claude/commands`.
- Skills that change code, commit or write project documents set `disable-model-invocation: true`, so they run only when called (`/skill-name`). `research` may start on its own because it only writes a file after approval.
- Skills reference templates in `docs/templates/` instead of carrying their own copies.

## Verification

`pnpm verify:affected` runs lint, unit tests and available typecheck tasks in changed workspaces and their dependents. Add `--build`, `--e2e` or `--full` when justified.

- It compares against `main` (or `origin/main`) plus staged, unstaged and untracked changes; `--full` skips that. Root tooling changes trigger all workspaces.
- Not every package defines `typecheck` or `test`; Turbo skips missing tasks. Use manual or browser checks for flows without end-to-end tests.
- The format hook runs Prettier after agent edits. It is not a test runner.
- A fresh reviewer agent is a separate reasoning pass, not a security guarantee.

## Tool compatibility

Verified against tool documentation in December 2026. Re-check when versions change.

| Capability        | Claude Code                 | Cursor               | Zed agent                           |
| ----------------- | --------------------------- | -------------------- | ----------------------------------- |
| Skills            | `.claude/skills/` (symlink) | `.agents/skills/`    | `.agents/skills/`, flat layout only |
| Invoke a skill    | `/skill-name`               | `/skill-name`        | `/skill-name`                       |
| Always-on rules   | `CLAUDE.md` → `@AGENTS.md`  | `AGENTS.md`          | `AGENTS.md`                         |
| Path-scoped rules | `.claude/rules/`            | `.cursor/rules/`     | Not supported                       |
| Hooks             | `.claude/settings.json`     | `.cursor/hooks.json` | Not supported                       |
| Subagents         | Yes                         | Partial              | No                                  |

Not verified: whether Claude Code skills appear as slash commands when Claude Code runs inside Zed as an external agent. If not, ask in plain text: "Follow `.agents/skills/implement/SKILL.md` for TDX `<feature>` slice 1".

## Two setups

**A. Claude stack.** Research, PRD and designs in claude.ai with this repo attached (see `docs/claude-project.md`); spec and implementation in Claude Code (terminal or any IDE); review in a subagent or fresh session; hooks for formatting.

**B. Mixed stack.** Research and PRD in ChatGPT, Claude or Perplexity with the skill body and template pasted in, then saved to the repo; spec and implementation in Cursor or Claude Code with the same skills; review in a fresh session; checks in `pnpm verify:affected` and CI.

## Subagents and models

No custom orchestrator (ADR 0004). Subagents are used where a clean or parallel context is the point: `review-changes`, broad codebase exploration inside `write-spec`, later independent slices in parallel worktrees. A model is chosen at session start or in a subagent definition file, never by a sentence in `AGENTS.md` or `CLAUDE.md`.

## Personal agent preferences

Keep these in your own tool settings, not in the repo:

```text
- Be concise, direct, and technically precise.
- Answer questions directly without filler or repetitive summaries.
- Challenge incorrect assumptions and offer better alternatives with reasons.
- Inspect relevant code and investigate uncertainty before asking questions.
- Make reasonable, reversible decisions independently. Ask only when materially blocked.
- When implementing, report what changed, what was actually verified, and remaining risks or work only when present.
```
