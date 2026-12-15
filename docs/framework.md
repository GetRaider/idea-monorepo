# Agentic Development Framework

The process for taking work from an idea to released code with any chat AI and any coding agent.

Status: v0.4 (December 2026). Skills are v0, not yet validated on a real feature.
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

| #   | Step            | Required?                        | How                                                               | Output                                 | Runs                            |
| --- | --------------- | -------------------------------- | ----------------------------------------------------------------- | -------------------------------------- | ------------------------------- |
| 0   | Triage          | Required                         | You decide                                                        | Path                                   | Per request                     |
| 1   | Research        | Required for features            | `research` in any chat AI; the coding agent if it depends on code | `research/<topic>.research.md`         | Per topic                       |
| 2   | PRD             | Skippable                        | `write-prd`                                                       | `prd/<feature>.prd.md`                 | Per feature                     |
| 3   | System Design   | Optional                         | `system-design`                                                   | `system-design/<feature>.excalidraw`   | Per feature or initiative       |
| 4   | UX/UI Design    | Optional, UI only                | `ux-design`                                                       | `design/<feature>.design.html`         | Per feature                     |
| 5   | Tech Spec       | Required for non-trivial work    | `write-spec` in plan mode                                         | `spec/<feature>.spec.md` with slices   | Per feature                     |
| 6   | Implement       | Required                         | `implement` in a fresh session                                    | Code, tests, slice marked done, commit | Per slice                       |
| 7   | Agent Verify    | Required                         | Hooks, verify script, CI                                          | Green checks                           | Per slice and per feature       |
| 8   | Agent Review    | Risky slices; always per feature | `review-changes` in a clean session or subagent                   | Findings                               | Risky slices and per feature    |
| 9   | Human Verify    | Required                         | You, in the running app                                           | Pass or fix list                       | Slice 1, on demand, per feature |
| 10  | Human Review    | Required                         | You, on the PR                                                    | Approve or changes                     | Per PR                          |
| 11  | Release & Learn | Optional                         | Flags, logs, analytics                                            | Findings for the next research         | Per feature                     |

### 0. Triage

Pick the path:

| Request                                                                                                                           | Path                            |
| --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Small task: one area, no contract or data model change, no auth, money, migration or concurrency impact, revertable in one commit | 6 → 10                          |
| Technical change with a known solution                                                                                            | 1 (short) → 5 → 10              |
| Feature with product decisions                                                                                                    | 1 → 2 → 3, 4 if needed → 5 → 11 |
| Question, no intent to build now                                                                                                  | 1 only                          |

### Gates: when a step is done

- **Research:** every decision has a reason and rejected alternatives; open questions are written down, not guessed. The skill asks for the scale (feature, initiative or product). Product-scale findings update the product brief; anything agents do not need goes to the external store.
- **PRD:** Scope Out is concrete, requirements are testable, non-functional requirements have numbers where they matter, no open question blocks the spec. Skip the PRD when there are no product decisions; the spec then carries Scope In, Scope Out and acceptance.
- **System Design:** needed when the work adds a service, a boundary or a datastore, touches several systems, is critical for scale, security or performance, or the approach would not fit in about ten lines of the spec. One Excalidraw file: components, labeled data flow, and a Decisions text block (chosen and rejected options, constraints, accepted risks) that agents read. Shared for comments, it is the RFC.
- **UX/UI Design:** one self-contained HTML file with the target app's tokens: every screen with its states (default, empty, loading, error, success) and interaction notes. No Figma or image generation.
- **Tech Spec:** every slice is a user-visible result, fits one session, has testable acceptance and exact verify commands, and you approved the draft. If the code contradicts the PRD, the PRD is updated.
- **Implement:** the slice acceptance holds and the checks pass. Anything outside the slice is reported, not built.
- **Human Verify:** always for slice 1, because it validates the approach.
- **Human Review:** one PR per slice if there are more than three slices or the diff cannot be read in one sitting. Run the ADR test on decisions made during the feature.
- **Release & Learn:** risky changes behind a flag, migrations in backward-compatible steps, results compared with the PRD success measures, findings fed into the product brief or the next research.

## Documents: when to create

| Document                    | Trigger                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Product Brief               | Required once per project, before its first PRD, then kept current. Created or updated by `research` at product scale |
| Architecture overview       | More than one app or service; updated with ADRs                                                                       |
| Glossary                    | Agents confuse domain terms                                                                                           |
| Research Brief              | Every feature; can be ten lines                                                                                       |
| PRD                         | Features with product decisions                                                                                       |
| System Design, UX/UI Design | See the gates above                                                                                                   |
| Tech Spec                   | All non-trivial work                                                                                                  |
| ADR                         | After implementation, two or more "yes" in the ADR test                                                               |

Not separate documents: acceptance criteria and non-functional requirements (sections of the PRD and spec), RFC (a System Design shared for comments).

**ADR test:** Is it expensive to reverse in six months? Does it constrain future features? Would someone, or an agent, be tempted to "fix" it without knowing why? ADRs are never edited later; a changed decision gets a new ADR that supersedes the old one.

## Verification levels

| Step         | Per slice                 | Per feature                                                         |
| ------------ | ------------------------- | ------------------------------------------------------------------- |
| Agent Verify | Always                    | Always: full build, end-to-end, PRD acceptance, Scope Out respected |
| Agent Review | Risky slices only         | Always                                                              |
| Human Verify | Slice 1, others on demand | Always                                                              |
| Human Review | If split into PRs         | Always                                                              |

## Toolkit

Every procedure is a skill in `.agents/skills/` (ADR 0003). Templates are in `docs/templates/`.

| Step          | Skill                                        | Template                                            | Status                                            |
| ------------- | -------------------------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| Research      | `research`                                   | `research.template.md`, `product-brief.template.md` | v0                                                |
| PRD           | `write-prd`                                  | `prd.template.md`                                   | v0                                                |
| System Design | `system-design`                              | `system-design.template.excalidraw`                 | v0                                                |
| UX/UI Design  | `ux-design`                                  | `design.template.html`                              | v0                                                |
| Tech Spec     | `write-spec`                                 | `spec.template.md`                                  | v0                                                |
| Implement     | `implement`                                  | none                                                | v0                                                |
| Agent Review  | `review-changes`                             | none                                                | Extended for spec and PRD checks                  |
| ADR           | none                                         | `adr.template.md`                                   | Ready                                             |
| Git helpers   | `new-branch`, `commit-msg`, `pr-description` | none                                                | Moved from Cursor commands                        |
| Legacy        | `own-task`                                   | none                                                | Remove after the first successful `implement` run |

## Open items

1. Validate on one small real feature in both setups: run every skill once, then move v0 to v1. Measure how often lost context had to be restored by hand and how often the agent left the slice boundaries.
2. Open the Excalidraw template in Excalidraw and the HTML template in a browser.
3. Check in practice: the `.claude/skills` symlink, skills as slash commands in Zed with Claude Code, and whether `review-changes` should run as a Claude Code subagent.
4. Create the Claude Project from `docs/claude-project.md`.
5. Review the drafted product briefs for TDX, TMP and EVL.
