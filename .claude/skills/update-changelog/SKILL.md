---
name: update-changelog
description: Update this web project's changelog after user-visible UI, behavior, API contract, browser compatibility, security, or release changes. Also use when the user explicitly requests a changelog entry.
---

# Update Changelog

Read `docs/CHANGELOG_GUIDE.md` before editing the changelog. Inspect only the current task and its relevant diff.

Preserve the existing `CHANGELOG.md` structure. If it does not exist, create a minimal file with `# Changelog`, `## Unreleased`, and only the category needed.

Write one concise, user-facing entry under `Added`, `Changed`, `Fixed`, `Removed`, or `Security`. Describe the observable outcome rather than implementation details. Avoid duplicates and omit routine tests, refactors, formatting, tooling, or documentation.

Do not run code checks solely for a changelog edit. At handoff, quote the entry or state why none was needed.
