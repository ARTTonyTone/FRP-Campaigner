---
name: git-commit
description: Create a focused Git commit for the current task. Use when the user asks to commit changes or another workflow explicitly requires a commit.
---

# Git Commit

Confirm the working directory is a Git repository, then inspect status and the relevant unstaged and staged diffs. Select only files belonging to the current task and preserve unrelated user changes; ask before staging when ownership is materially ambiguous.

Follow repository verification instructions. Run the narrowest relevant check unless it already passed for the unchanged final state. Documentation-only commits do not require code checks unless repository rules say otherwise.

Stage explicit paths and review the staged diff. Do not include secrets, local environment files, generated output, dependency directories, or unrelated changes. Keep intentional dependency and lockfile changes together.

Create a new commit without bypassing hooks. Do not amend, rewrite history, push, tag, or stage everything indiscriminately unless explicitly requested.

Report the commit hash and subject, committed scope, and verification. If no commit was created, state the blocker.
