# 0001. The repo is the source of truth for development docs

Status: Accepted (December 2026)

## Context

Work moves between several AI tools: chat AIs for research, coding agents for implementation. Coding agents read only the repo. Chat history, claude.ai artifacts and Claude Project knowledge are invisible to them.

## Decision

Everything an agent needs to build or verify a product lives in the repo under `docs/`. Everything else (market, users, marketing, roadmap) lives in the external docs store: Notion now, Todex later. The Claude Project holds only templates and context for research chats.

## Rejected alternatives

- **Notion as the single store:** coding agents cannot read it without a connector, and it drifts from the code.
- **Claude Project knowledge:** invisible to Claude Code, Cursor and Zed.
- **Everything in the repo:** noise for agents and extra context cost for documents no agent uses.

## Consequences

- The handoff between tools is always a file. Research that feeds a PRD or spec must be compressed into a Research Brief and committed.
- Repo docs must stay current: an outdated brief or spec misleads agents more than a missing one.
