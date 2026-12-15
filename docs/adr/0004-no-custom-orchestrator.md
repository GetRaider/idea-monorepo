# 0004. No custom agent orchestrator

Status: Accepted (December 2026)

## Context

One option was a custom orchestrator: a strong model as the main session that picks and launches subagents for each task, configured through `AGENTS.md` or `CLAUDE.md`.

## Decision

No custom orchestrator for now. The coding agent's main session orchestrates on its own. Subagents are used only where a clean or parallel context is the point: the reviewer, broad codebase exploration inside `write-spec`, and later independent slices in parallel worktrees.

## Rejected alternatives

- **Orchestrator plus subagents for every step:** the flow is sequential with human gates, so it adds cost and debugging without a gain. Each subagent starts with no context and rebuilds it.
- **Choosing models through instructions in `AGENTS.md` or `CLAUDE.md`:** a sentence does not select a model. Models are set at session start or in a subagent definition file.

## Consequences

- The framework works the same in tools without subagents.
- Revisit when independent slices are common enough to run in parallel, or when model routing (spec on a strong model, implementation on a cheaper one) is tested after v1.
