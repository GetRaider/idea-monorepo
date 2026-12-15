---
name: research
description: Research a question before building. Scale code answers a question about this repo in chat; scale feature, initiative or product produces a Research Brief that feeds a PRD, a design or a spec. Use when the user asks to research, investigate, compare options or understand something before deciding.
---

# Research

Turn a question into a decision, or into clearly written open questions. Never guess to fill a gap.

Input: `$ARGUMENTS` is the question, optionally with a project code and a scale.

## Step 1. Frame the question

Agree on these before searching. Ask at most three questions, one at a time, each with your proposed default; skip any the user already answered:

1. **Decision:** what will be decided with this research, in one sentence.
2. **Scale:**
   - `code`: a question about this repo. Answer in chat, no file.
   - `feature`: feeds one PRD or spec.
   - `initiative`: feeds several features, often a System Design.
   - `product`: changes the product brief.
3. **Constraints and a good answer:** what the answer must respect, and what would make it good enough.

## Step 2. Gather evidence

- Split the question into research axes (e.g. "existing code", "user need", "options in the market", "cost"). Work one axis at a time, in parallel if your tool supports it.
- Use the source that has the data: the codebase for anything about this repo (trace imports, call sites, data flow, tests, config), the product brief and existing docs in `docs/<CODE>/`, the web for anything outside.
- For each finding record its source (link, file path, or how it was measured) and a confidence: high, medium or low.
- Prefer primary sources. Treat a single source as low confidence. Do not smooth over conflicts between sources: write them down.

## Step 3. Compare and decide

- Find the problem before the solution: what is known for certain, what is really going on, what could be done, why anyone would care.
- Compare at least two options with trade-offs and rough cost.
- Reconcile conflicting evidence before recommending. If the decision is expensive to reverse, say that a second model or a person should check it.
- Decide, or write the question down as open. Separate verified facts from assumptions.

## Step 4. Output

**Scale `code`:** answer in chat. Conclusion first, then evidence with file paths, then caveats only if real. No file. If something looks broken, mention it in one line; do not fix it.

**Scale `feature` or `initiative`:** write `docs/<CODE>/research/<topic>.research.md` from `docs/templates/research.template.md` (`docs/research/` when it spans several projects). Show the draft in chat first and write the file after the user's approval.

**Scale `product`:** propose the exact changes to `docs/<CODE>/product-brief.md` (create it from `docs/templates/product-brief.template.md` if missing). Material that no agent needs to build the product (market, competitors, marketing) goes to the external docs store, not the repo: give it to the user in chat.

End with the next documents this research feeds (`write-prd`, `system-design`, `ux-design`, `write-spec`) or "none".

## Rules

- Read-only for application code.
- No invented facts, numbers or quotes. If a source cannot be reached, say so.
- Keep the brief short: a one-page brief is better than a complete one nobody reads.
