# Project Memory

Use this file as a compact handoff between conversations, not as a transcript. Keep only facts that help future work, replace stale entries, and remove completed items. Detailed workflow belongs in `AGENTS.md` or a relevant skill.

## Current state

- The repository is reserved for a web application.
- The framework, runtime, package manager, product architecture, and deployment target have not been selected yet.
- No application source or build configuration has been added yet.

## Established workflow

- `AGENTS.md` contains the short always-loaded project rules.
- `$web-regression-check` chooses checks from the actual package scripts and lockfile.
- `$update-changelog` records user-visible and release-facing changes.
- `$git-commit` and `$git-push` handle focused publication only when requested.
- `$github-pr` and `$github-ci-debug` cover pull requests and GitHub Actions work.

## Decisions

- Do not choose or assume a web framework until the product requirements or existing repository files establish one.
- Once a lockfile exists, keep using its package manager unless an explicit migration is requested.
- Keep stable rules short and load detailed workflows only when their task applies.
- Reuse existing directories with exact casing and avoid semantic duplicates.

## Open tasks

- Define the product requirements and choose the initial web stack.
- Record the real development, test, lint, type-check, build, and preview commands after project initialization.

## Last verified

- 2026-10-13: Token-efficient repository guidance was prepared; there is no application code to verify yet.
