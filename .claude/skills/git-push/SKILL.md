---
name: git-push
description: Push the intended Git branch safely. Use when the user asks to push or publish current repository work; commit task changes first only when needed.
---

# Git Push

Confirm the repository, current branch, worktree status, remotes, upstream, and ahead/behind state without changing them.

If completed current-task work is uncommitted, use the `git-commit` skill; never absorb unrelated changes or create an empty commit. Push only the intended current branch, using its upstream or setting one only when the remote and branch are unambiguous.

Never force-push or rewrite history unless explicitly requested and the exact branch is confirmed. If the remote diverged, stop and report it instead of automatically rebasing, merging, or forcing.

Report the remote branch and pushed commit, or explain why nothing was pushed.
