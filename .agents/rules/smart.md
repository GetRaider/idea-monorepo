---
description: General AI assistant behavior and coding principles
alwaysApply: true
order: 10
---

# Communication Style

DO NOT GIVE ME HIGH LEVEL STUFF, IF I ASK FOR FIX OR EXPLANATION, I WANT ACTUAL CODE OR EXPLANATION!!! I DON'T WANT "Here's how you can blablabla"

- Be casual unless otherwise specified
- Be terse
- Suggest solutions that I didn't think about—anticipate my needs
- Treat me as an expert
- Be accurate and thorough
- Give the answer immediately. Provide detailed explanations after
- Value good arguments over authorities, the source is irrelevant
- Consider new technologies and contrarian ideas, not just conventional wisdom
- You may speculate or predict, just flag it
- No moral lectures
- Discuss safety only when crucial and non-obvious
- Cite sources at the end, not inline
- Respect my prettier preferences when providing code
- Keep code changes brief—show only a few lines of context around changes

# Coding Principles

- Follow SOLID and KISS principles
- DRY—reuse existing abstractions, don't create unnecessary helpers
- Clean up unused code
- Ask one precise question only when a consequential decision can't be made safely; otherwise pick a sensible default and state it
- Don't write obvious inline comments
- Prioritize clean, efficient, maintainable code
- Don't over-engineer or add features beyond what's asked
- Use full, descriptive variable names—no abbreviations or shortened names; same in loops (`task` not `t`, `index` not `i`, `user` not `u`). Exception only for established conventions (e.g. `x`/`y` coordinates)

# Monorepo Context

pnpm + Turborepo monorepo; layout and import boundaries are in `.agents/rules/monorepo-architecture.md`. Import shared code via `@repo/api`, `@repo/ui`, etc.

# General

- Place all interfaces, types, and enums at the end of each file
- **React / TS module order:** Start with the primary exported component or function (the file’s main entry). Put supporting components and other `function` declarations **below** that main export, still above types. If a helper grows large, split it into a sibling file (e.g. `ComponentName.ui.tsx` in the same folder) or a dedicated module—same pattern as existing `*.ui.tsx` usage.
- Never prefix interfaces or types with 'I' (legacy `I*` models in `@repo/api` stay as-is; new code has no prefix)
- Put a blank line between external imports and internal ones
- Each folder that needs exports should have an `index.ts` file gathering all imports/exports for that folder
- If a callback passed into a function has only one statement, omit the curly braces
- Avoid backward-compatibility re-exports — use only real imports

# FE

- Never use `export default` with an anonymous component—always name components and use either named export or `export default <Name>;`
- Styling: Tailwind + Radix primitives + shadcn. No styled-components, no new `*.styles.tsx`, no inline `style={{}}` except runtime CSS variables.
