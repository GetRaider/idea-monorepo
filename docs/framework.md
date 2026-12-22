# Agentic Development Framework

The process for taking work from an idea to released code with any chat AI and any coding agent.

Status: v0.5 (December 2026). Skills are v0, not yet validated on a real feature.
Agent and tool setup: `docs/agent-setup.md`. Templates: `docs/templates/`. Decisions behind this framework: `docs/adr/0001` to `0004`.

## Principles

1. **The repo is the source of truth for development** (ADR 0001).
2. **Files are the interface between tools.** Any chat AI can research, any agent can implement, as long as the handoff is a file in the agreed format.
3. **You decide at the gates, the agent does the rest.**
4. **One slice per session,** with fresh context each time.
5. **Done means verified,** not "the code looks complete".

## Where docs live

- `docs/`: general. Framework, agent setup, templates, repo-wide ADRs, architecture overview, research that spans projects.
- `docs/<CODE>/`: one folder per project, using the commit scope as the code: `GEN` for monorepo-wide features, `TAD`, `DVN`, `PRT`, `TMP`, `TDX`, `EVL`, `ARV`. Product brief, research, PRDs, designs, specs, project ADRs.
- External docs store (Notion now, Todex later): everything no agent needs to build the product, such as market, users, marketing, roadmap.

```
docs/
  framework.md
  agent-setup.md
  architecture.md                    # optional, monorepo-wide
  templates/
  adr/NNNN-<title>.md
  research/<topic>.research.md       # research spanning several projects
  <CODE>/
    product-brief.md
    glossary.md                      # optional
    research/<topic>.research.md
    prd/<feature>.prd.md
    design/<feature>.design.html       # UX/UI: HTML only
    system-design/<feature>.excalidraw # System Design: Excalidraw only
    spec/<feature>.spec.md
    adr/NNNN-<title>.md
```

The `<feature>` slug is identical across all documents of a feature; it is the only link between them (ADR 0002).

## Workflow

Every step uses the same fields:

- **Required:** `Always`, `Features` (not for small tasks), or `If` + condition.
- **Who:** `You`, `Chat AI` (any chat assistant) or `Coding agent` (Claude Code, Cursor, Zed).
- **Skill:** the skill to run, or `none`.
- **Input / Output:** files, by their path under `docs/<CODE>/`.
- **Done when:** the gate that must hold before the next step.
- **Runs:** `per request`, `per topic`, `per feature`, `per slice` or `per PR`.

| #   | Step            | Required                      | Who          | Skill            | Output                               | Runs                   |
| --- | --------------- | ----------------------------- | ------------ | ---------------- | ------------------------------------ | ---------------------- |
| 0   | Triage          | Always                        | You          | none             | Path                                 | per request            |
| 1   | Research        | Features                      | Chat AI      | `research`       | `research/<topic>.research.md`       | per topic              |
| 2   | PRD             | If product decisions          | Chat AI      | `write-prd`      | `prd/<feature>.prd.md`               | per feature            |
| 3   | System Design   | If new boundary or high risk  | Chat AI      | `system-design`  | `system-design/<feature>.excalidraw` | per feature            |
| 4   | UX/UI Design    | If UI changes                 | Chat AI      | `ux-design`      | `design/<feature>.design.html`       | per feature            |
| 5   | Tech Spec       | Features                      | Coding agent | `write-spec`     | `spec/<feature>.spec.md`             | per feature            |
| 6   | Implement       | Always                        | Coding agent | `implement`      | Code, tests, commit                  | per slice              |
| 7   | Agent Verify    | Always                        | Coding agent | none             | Green checks                         | per slice, per feature |
| 8   | Agent Review    | If risky slice; every feature | Coding agent | `review-changes` | Findings                             | per slice, per feature |
| 9   | Human Verify    | Always                        | You          | none             | Pass or fix list                     | per slice, per feature |
| 10  | Human Review    | Always                        | You          | none             | Approved PR                          | per PR                 |
| 11  | Release & Learn | If the feature has measures   | You          | none             | Findings for the next research       | per feature            |

### 0. Triage

- **Required:** Always
- **Who:** You
- **Skill:** none
- **Input:** the request
- **Output:** the path

  | Request                                                                                                                    | Path                    |
  | -------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
  | Small task: one area, no contract or data model change, no auth, money, migration or concurrency, revertable in one commit | 6 → 10                  |
  | Technical change with a known solution                                                                                     | 1 → 5 → 10              |
  | Feature with product decisions                                                                                             | 1 → 2 → (3, 4) → 5 → 11 |
  | Question, no intent to build now                                                                                           | 1                       |

- **Done when:** the path is chosen.
- **Runs:** per request

### 1. Research

- **Required:** Features
- **Who:** Chat AI; Coding agent when the question depends on code
- **Skill:** `research`; to capture a finished chat, `write-research-brief` (one page, feeds the PRD) and `write-research-overview` (full record, for the external docs store)
- **Input:** the question, `product-brief.md`
- **Output:** `research/<topic>.research.md`; at product scale, changes to `product-brief.md`
- **Done when:** every decision has a reason and rejected alternatives; open questions are written down, not guessed.
- **Runs:** per topic (a feature, an initiative or the whole product)

### 2. PRD

- **Required:** If the feature has product decisions. Otherwise the spec carries Scope In, Scope Out and acceptance.
- **Who:** Chat AI
- **Skill:** `write-prd`
- **Input:** `research/<topic>.research.md`, `product-brief.md`
- **Output:** `prd/<feature>.prd.md`
- **Done when:** Scope Out is concrete, requirements are testable, non-functional requirements have numbers where they matter, no open question blocks the spec.
- **Runs:** per feature

### 3. System Design

- **Required:** If the work adds a service, a boundary or a datastore, touches several systems, or is critical for scale, security or performance.
- **Who:** Chat AI; Coding agent when it depends on code
- **Skill:** `system-design`
- **Input:** `prd/<feature>.prd.md` or the research brief, `architecture.md`, ADRs
- **Output:** `system-design/<feature>.excalidraw` with components, labeled data flow and a Decisions block
- **Done when:** the chosen and rejected options, constraints and accepted risks are in the Decisions block. Shared for comments, it is the RFC.
- **Runs:** per feature

### 4. UX/UI Design

- **Required:** If the interface changes.
- **Who:** Chat AI
- **Skill:** `ux-design`
- **Input:** `prd/<feature>.prd.md` or the research brief, the app's tokens and current screens
- **Output:** `design/<feature>.design.html`
- **Done when:** every screen shows its states (default, empty, loading, error, success) with interaction notes.
- **Runs:** per feature

### 5. Tech Spec

- **Required:** Features
- **Who:** Coding agent, in plan mode
- **Skill:** `write-spec`
- **Input:** PRD or research brief, designs, ADRs, the codebase
- **Output:** `spec/<feature>.spec.md` with slices
- **Done when:** you approved the draft; every slice is a user-visible result that fits one session, with testable acceptance and exact verify commands. If the code contradicts the PRD, the PRD is updated.
- **Runs:** per feature

### 6. Implement

- **Required:** Always
- **Who:** Coding agent, fresh session per slice: `/clear` before each `/implement`. A long session multiplies the cost of every request
- **Skill:** `implement`
- **Input:** one slice of `spec/<feature>.spec.md`, or a small task
- **Output:** code, tests, slice status `done`, a commit
- **Done when:** the slice acceptance holds and the checks pass. Anything outside the slice is reported, not built.
- **Runs:** per slice

### 7. Agent Verify

- **Required:** Always
- **Who:** Coding agent
- **Skill:** none (`pnpm verify:affected`, hooks, CI)
- **Input:** the diff, the slice acceptance
- **Output:** green checks
- **Done when:** per slice, affected checks and the slice's verify commands pass. Per feature, also full build, end-to-end, PRD acceptance and Scope Out respected.
- **Runs:** per slice, per feature

### 8. Agent Review

- **Required:** If the slice touches auth, money, migrations, concurrency or several modules; every feature before merge.
- **Who:** Coding agent, clean session or subagent
- **Skill:** `review-changes`
- **Input:** the diff, the spec, the PRD, ADRs
- **Output:** findings by severity
- **Done when:** no open blockers.
- **Runs:** per slice (risky ones), per feature

### 9. Human Verify

- **Required:** Always
- **Who:** You, in the running app
- **Skill:** none
- **Input:** the built result, "Check by hand" from `implement`
- **Output:** pass or a fix list
- **Done when:** slice 1 passes (it validates the approach); every feature passes its PRD acceptance. Other slices on demand.
- **Runs:** per slice, per feature

### 10. Human Review

- **Required:** Always
- **Who:** You, on the PR
- **Skill:** none
- **Input:** the diff, agent review findings
- **Output:** an approved PR
- **Done when:** approved. One PR per slice if there are more than three slices or the diff cannot be read in one sitting. Decisions that pass the ADR test get an ADR.
- **Runs:** per PR

### 11. Release & Learn

- **Required:** If the PRD has success measures or the change is risky.
- **Who:** You
- **Skill:** none
- **Input:** the merged feature, PRD success measures
- **Output:** findings for the product brief or the next research
- **Done when:** risky changes are behind a flag, migrations are backward compatible, results are compared with the measures.
- **Runs:** per feature

## Supporting documents

Documents that are not the output of a single step:

| Document              | Created when                                                       |
| --------------------- | ------------------------------------------------------------------ |
| `product-brief.md`    | Once per project, before its first PRD; kept current by `research` |
| `architecture.md`     | More than one app or service; updated with ADRs                    |
| `glossary.md`         | Agents confuse domain terms                                        |
| `adr/NNNN-<title>.md` | After implementation, two or more "yes" in the ADR test            |

**ADR test:** Is it expensive to reverse in six months? Does it constrain future features? Would someone, or an agent, be tempted to "fix" it without knowing why? ADRs are never edited later; a changed decision gets a new ADR that supersedes the old one.

## Toolkit

Every procedure is a skill in `.agents/skills/` (ADR 0003). Templates are in `docs/templates/`.

| Step          | Skill                                                         | Template                                                                             | Status                                            |
| ------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Research      | `research`, `write-research-brief`, `write-research-overview` | `research.template.md`, `research-overview.template.md`, `product-brief.template.md` | v0                                                |
| PRD           | `write-prd`                                                   | `prd.template.md`                                                                    | v0                                                |
| System Design | `system-design`                                               | `system-design.template.excalidraw`                                                  | v0                                                |
| UX/UI Design  | `ux-design`                                                   | `design.template.html`                                                               | v0                                                |
| Tech Spec     | `write-spec`                                                  | `spec.template.md`                                                                   | v0                                                |
| Implement     | `implement`                                                   | none                                                                                 | v0                                                |
| Agent Review  | `review-changes`                                              | none                                                                                 | Extended for spec and PRD checks                  |
| ADR           | none                                                          | `adr.template.md`                                                                    | Ready                                             |
| Git helpers   | `new-branch`, `commit-msg`, `pr-description`                  | none                                                                                 | Moved from Cursor commands                        |
| Legacy        | `own-task`                                                    | none                                                                                 | Remove after the first successful `implement` run |

## Open items

1. Validate on one small real feature in both setups: run every skill once, then move v0 to v1. Measure how often lost context had to be restored by hand and how often the agent left the slice boundaries.
2. Open the Excalidraw template in Excalidraw and the HTML template in a browser.
3. Check in practice: the `.claude/skills` symlink, skills as slash commands in Zed with Claude Code, and whether `review-changes` should run as a Claude Code subagent.
4. Create the Claude Project from `docs/claude-project.md`.
5. Review the drafted product briefs for TDX, TMP and EVL.
