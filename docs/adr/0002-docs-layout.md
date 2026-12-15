# 0002. Docs layout: general in docs/, project docs in docs/<CODE>/ by type

Status: Accepted (December 2026)

## Context

The monorepo holds several products. Documents must be easy for agents and people to find, and a feature's documents must stay linked.

## Decision

- General documents live in `docs/`: framework, agent setup, templates, repo-wide ADRs, architecture overview, research spanning projects.
- Project documents live in `docs/<CODE>/` (e.g. `docs/TDX/` for Todex), grouped by type: `research/`, `prd/`, `design/`, `system-design/`, `spec/`, `adr/`, plus `product-brief.md`.
- Files are named `<feature>.<type>.md`, except designs (`<feature>.design.html`) and system designs (`<feature>.excalidraw`). The `<feature>` slug is identical across all documents of a feature.
- ADRs are numbered `NNNN-<title>.md`, with separate sequences in `docs/adr/` and in each `docs/<CODE>/adr/`.
- Project codes are the commit scopes (`GEN` for monorepo-wide features, `TAD`, `DVN`, `PRT`, `TMP`, `TDX`, `EVL`, `ARV`), listed in the git conventions rule and later in `AGENTS.md`.

## Rejected alternatives

- **One folder per feature:** keeps a feature together, but every folder has a different shape and documents of one type are scattered.
- **Docs next to the code (`apps/<app>/docs/`):** documents spread across the repo and are harder to find from chat tools.
- **A single product brief for the whole repo:** does not fit a monorepo with several products.

## Consequences

- The slug is the only link between a feature's documents. If it drifts, agents miss related files.
- Existing docs were migrated from `docs/prd/<CODE>/` with this decision. Project-wide references (architecture, data model, schema, flows, README) sit in the root of `docs/<CODE>/`.
- Every new project needs a code and a `docs/<CODE>/product-brief.md` before its first PRD.
