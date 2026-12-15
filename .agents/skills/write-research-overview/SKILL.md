---
name: write-research-overview
description: At the end of a chat, write the full, detailed record of the research discussion into one Research Overview file, keeping findings, options, reasoning and how decisions changed. No new research. Use only when the user asks for a research overview. For the one-page version, use write-research-brief.
disable-model-invocation: true
---

# Write research overview

Turn the current conversation into one complete file: `<topic>.research-overview.md`. It keeps everything worth keeping, so the user can take the whole picture to another tool, a knowledge base or a person. The short version for `write-prd` and `write-spec` is `write-research-brief`.

Input: `$ARGUMENTS` is optional: a project code (`TDX`, `TMP`, ... or `GEN`), a topic slug, a scale.

## Step 1. Settle the header

Infer from the conversation; ask only what you cannot infer, in one message:

- **Topic slug:** kebab-case, the same slug a brief or PRD would use.
- **Project code:** the commit scope, or `GEN` when it spans projects.
- **Scale:** feature, initiative or product.

## Step 2. Extract everything, invent nothing

- Use only what is in this conversation. No new searches, no new facts, no filling gaps from general knowledge.
- Keep the detail: numbers, examples, code and commands, links, and the arguments for and against each option. Detail is the point of this document; remove only repetition and small talk.
- Organize by theme, not by the order of messages. Record how the thinking changed in its own section.
- **Decisions are what the user decided.** A user statement that commits to an option is a decision. An assistant suggestion the user did not clearly accept is an option or an open question. Say who made each decision.
- Later statements override earlier ones; keep the earlier version under "How the thinking changed".
- Rejected options stay, with the reason they were rejected.
- Mark every finding with its source and confidence. A claim with no source in the chat is "stated in chat", low confidence.
- Brainstorms and hypotheticals stay labeled as such.
- Conflicts the chat never resolved go to open questions.

## Step 3. Write the file

Use `docs/templates/research-overview.template.md` when the repo is available. Otherwise use these sections in this order: Summary; Context and question; Findings (by theme, with source and confidence); Options considered (each with how it works, pros, cons, cost, outcome); Decisions and reasoning (who decided, why, trade-off, when it would flip); How the thinking changed; Risks and edge cases; Open questions; Artifacts; Sources; Next steps.

Leave a section with "none" rather than padding it. Length follows the conversation: no page limit, but no filler.

## Step 4. Deliver

- Give the user the file as a download (or the full Markdown in one block if the tool cannot attach files). Name it `<topic>.research-overview.md`.
- Default destination is outside the repo (the external docs store), because agents need only the brief. Save it to the repo only if the user asks: `docs/<CODE>/research/<topic>.research-overview.md` (`docs/research/` for `GEN`), following the repo's branch and commit rules.
- End with one line: whether a brief should follow (`write-research-brief`) and the next step.
