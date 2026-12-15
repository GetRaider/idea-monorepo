# Agent Setup

How rules and skills are organized so every coding agent reads the same thing (ADR 0003).

## Files

```
AGENTS.md                            # shared rules for every agent
CLAUDE.md                            # @AGENTS.md import, then Claude-only additions
.agents/skills/<skill>/SKILL.md      # the only place for skills, flat (no nested folders)
.claude/skills -> ../.agents/skills  # symlink so Claude Code sees the same skills
```

## Rules

- **`AGENTS.md`** holds universal rules only: repo map, project codes (`GEN` general, `TAD` Take&Do, `DVN` Devinity, `PRT` personal website, `TMP` Tempo, `TDX` Todex, `EVL` Evolin, `ARV` Airove (same as the commit scopes)), verify commands, conventions, where docs live, "read the ADRs before changing area X". It loads in full into every session, so keep it short.
- **Procedures are skills, not rules.** There are no separate commands: every command is a skill. Skills that change code or write files set `disable-model-invocation: true`, so they run only when called.
- **Package-specific rules** go into a nested `AGENTS.md` in that package, or become a skill. Nested support per tool is not yet verified.
- **`CLAUDE.md`** is the `@AGENTS.md` import plus Claude-only additions (hooks, subagents). Claude Code asks once to approve the import.
- **`.cursor/rules`** is migrated into `AGENTS.md` and skills, then removed.

## Tool compatibility

Verified against tool documentation in December 2026. Re-check when versions change.

| Capability      | Claude Code                                                                    | Cursor                                                       | Zed agent                           |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------ | ----------------------------------- |
| Skills location | `.claude/skills/` (does not read `.agents/`, hence the symlink)                | `.agents/skills/`, `.cursor/skills/`, also `.claude/skills/` | `.agents/skills/` only, flat layout |
| Invoke a skill  | `/skill-name`                                                                  | `/skill-name`                                                | `/skill-name`                       |
| Commands        | Merged into skills                                                             | Being migrated to skills                                     | Not available                       |
| Always-on rules | `CLAUDE.md`; reads `AGENTS.md` only when there is no `CLAUDE.md`, so import it | `AGENTS.md`, `.cursor/rules`                                 | `AGENTS.md`, `.rules`, `CLAUDE.md`  |
| Hooks           | Yes                                                                            | No                                                           | No                                  |
| Subagents       | Yes                                                                            | Partial                                                      | No                                  |

Not verified:

- Whether Claude Code skills appear as slash commands when Claude Code runs inside Zed as an external agent. If not, ask in plain text: "Follow `.agents/skills/implement/SKILL.md` for TDX `<feature>` slice 1".
- Whether Claude Code picks up the directory symlink. If not, symlink each skill folder instead.

## Two setups

**A. Claude stack.** Research and PRD in the Claude Project; designs in a Claude design artifact or Figma; spec and implementation in Claude Code (terminal or any IDE); review by a subagent; hooks for checks.

**B. Mixed stack.** Research in ChatGPT, Claude or Perplexity with the `research` skill body, the Research Brief template and the product brief pasted in; PRD with the `write-prd` skill body pasted in, then saved to the repo; spec and implementation in Cursor or Claude Code with the same skills; review in a fresh session; checks in the verify script and CI.

Without hooks and subagents, deterministic checks live in scripts and CI, and independent review means a new session with clean context.

## Subagents and models

No custom orchestrator (ADR 0004). Subagents are used where a clean or parallel context is the point: the reviewer, broad codebase exploration inside `write-spec`, and later independent slices in parallel worktrees.

A model is chosen at session start or in a subagent definition file (`.claude/agents/<name>.md`, `model` field), never by a sentence in `AGENTS.md` or `CLAUDE.md`.
