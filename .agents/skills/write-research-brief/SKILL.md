---
name: write-research-brief
description: At the end of a chat, compress what was discussed into a one-page Research Brief that write-prd and write-spec use. No new research. Use only when the user asks for a research brief. For the full detailed record, use write-research-overview.
disable-model-invocation: true
---

# Write research brief

Turn the current conversation into one short file: `<topic>.research.md`, in the Research Brief format, so it can go to `write-prd`, `write-spec`, another chat or the repo.

Input: `$ARGUMENTS` is optional: a project code (`TDX`, `TMP`, ... or `GEN`), a topic slug, a scale.

## Step 1. Settle the header

Infer from the conversation; ask only what you cannot infer, in one message:

- **Topic slug:** kebab-case, reused later by the PRD and spec.
- **Project code:** the commit scope, or `GEN` when it spans projects.
- **Scale:** feature, initiative or product.

## Step 2. Extract, do not research

- Use only what is in this conversation. No new searches, no new facts, no filling gaps from general knowledge.
- **Decisions are what the user decided.** A user statement that commits to an option is a decision. An assistant suggestion the user did not clearly accept ("sounds good" to a list of ten points accepts the direction, not every detail) is an option or an open question, not a decision.
- Later statements override earlier ones. Drop options that were explicitly rejected, but keep them under rejected alternatives with the reason given.
- Keep sources that appeared in the chat (links, file paths, measurements). Mark a finding without a source as low confidence.
- Brainstorms and hypotheticals stay hypothetical.
- If two statements conflict and the chat never resolved it, write it as an open question.

## Step 3. Write the file

Use `docs/templates/research.template.md` when the repo is available. Otherwise use this structure:

```markdown
# <Topic>: Research Brief

Code: `<CODE>` | Scale: feature | initiative | product | Status: current | Date: YYYY-MM-DD
Source: chat summary (<tool>, <date>)

## Decision to make

## Findings

Fact, source, confidence (high | medium | low).

## Options

| Option | How it works | Pros | Cons | Cost / effort |

## Decisions

- Decision | Why | Rejected alternatives and why

## Open questions

## Next documents
```

Keep it to about one page. Leave a section with "none" rather than padding it.

## Step 4. Deliver

- Give the user the file as a download (or the full Markdown in one block if the tool cannot attach files). Name it `<topic>.research.md`.
- If the repo is available and the user asks to save it there, write it to `docs/<CODE>/research/<topic>.research.md` (`docs/research/` for `GEN`) and follow the repo's branch and commit rules.
- End with one line: the next step (`write-prd`, `write-spec`, or "none").
