# Claude Project setup

How to run the chat-side steps (research, PRD, product brief, designs) from claude.ai with this repo as the only source of procedures. Skills are not copied into claude.ai: the chat reads them from the repo, so there is one version.

## Create the Project

A separate Project, e.g. "Idea monorepo: product work", not a learning or general Project, so product context does not mix with other chats.

## Project instructions

Paste this into the Project instructions:

```text
You work on the GetRaider/idea-monorepo products. The repo is the source of truth for procedures and documents.

At the start of any research, PRD, product brief, UX design or system design request:
1. Attach the repo GetRaider/idea-monorepo if it is not attached.
2. Read docs/framework.md and the skill that matches the request:
   - research or a product brief: .agents/skills/research/SKILL.md
   - a one-page brief of this chat: .agents/skills/write-research-brief/SKILL.md
   - a full overview of this chat: .agents/skills/write-research-overview/SKILL.md
   - PRD: .agents/skills/write-prd/SKILL.md
   - UX/UI design: .agents/skills/ux-design/SKILL.md (HTML only)
   - system design: .agents/skills/system-design/SKILL.md (Excalidraw only)
3. Follow the skill exactly, using its template in docs/templates/.
4. Read the project's docs/<CODE>/product-brief.md and related docs before writing.

Saving: show the draft in chat first. After my approval, commit the file to a branch named docs/<CODE>-<slug> and open a PR, unless I ask for the file only. Follow the repo's branch and commit rules in AGENTS.md.

Tech specs and implementation are not done here: they run in a coding agent (Claude Code or Cursor) with write-spec and implement.
```

## Project knowledge

None needed: everything is read from the repo. Do not upload copies of skills or templates; they would drift.

## Without repo access

If the repo cannot be attached (another chat AI, or no GitHub access), paste the skill body and its template into the chat, then save the result to the repo yourself.
