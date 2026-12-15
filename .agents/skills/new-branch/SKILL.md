---
name: new-branch
description: Generate a valid branch name for a task using the repo's branch rules. Does not create the branch.
disable-model-invocation: true
---

Generate a Git branch name for the user's task.

Read `.husky/pre-commit`, `.husky/pre-push`, and `.agents/rules/git-conventions.md` for current branch constraints and scopes. Use the relevant type and scope, and a short descriptive slug.

Return **only** a valid branch name. Do not create or check out a branch.
