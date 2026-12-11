---
name: github-pr
description: Create or update a GitHub pull request for the current branch. Use when the user asks to open, draft, or revise a PR.
---

# GitHub Pull Request

Use an available GitHub integration, otherwise authenticated `gh`. If neither is available, report the missing connection rather than inventing repository data.

Inspect the head and base branches, commits, relevant diff, and verification. Publish the head with the `git-push` skill only when the requested PR requires it. Check for an existing PR with the same head and base and update it instead of duplicating it.

Write a concise title and body covering the observable change, verification, and material risk or follow-up. Preserve user-written content unless replacement was requested. Use draft status only when requested or the work is explicitly incomplete.

Do not merge, change repository settings, assign reviewers, or modify labels and milestones unless requested. Report the PR URL and base/head branches.
