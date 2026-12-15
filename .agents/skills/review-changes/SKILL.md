---
name: review-changes
description: Independently review a Git diff, a spec slice or a whole feature against its spec and PRD for correctness, scope, regressions, security and maintainability. Use for risky slices, for every feature before merge, or when the user asks for a review; ideally from a separate session or subagent.
disable-model-invocation: true
---

# Independent review (read-only)

Input: `$ARGUMENTS` is a base ref, a PR, or a project code, feature slug and optional slice (`TDX execution-queue 2`). Without a slice, review the whole feature.

0. **Find the contract.** When a spec exists (`docs/<CODE>/spec/<feature>.spec.md`), read it and the related PRD, design and system design. The review checks the diff against: the slice's Acceptance and Out of scope (or every slice for a feature review), the PRD's Scope Out, Requirements and non-functional requirements, and the ADRs of the touched areas. Report anything built outside the slice or against Scope Out as a finding, even if the code is good. Without a spec, use the acceptance criteria the user gives.

1. Read the actual diff against the stated base (usually `main`), acceptance criteria, relevant code and tests. Do not modify files or claim to be independent when reviewing your own changes in the same conversation.
2. Prioritize correctness, state/async races, data integrity, auth/permissions, input validation, error paths, backward compatibility and missing behavioral tests. Review architectural choices only where they create actual risk.
3. Report actionable findings with exact file and line, scenario, why it matters, and suggested direction.
4. Severity: **blocker** (must fix before merge), **should-fix** (meaningful risk), **nit** (optional). Do not pad a report with hypothetical issues.
5. If no material findings, say so and state the review's limitations. Do not treat passing tests as proof of correctness.
6. **Feature review only:** check that the slices work together end to end, that every PRD acceptance item is covered by a test or a manual check, and list decisions made during the feature that pass the ADR test (expensive to reverse, constrain future work, tempting to "fix" without context).
