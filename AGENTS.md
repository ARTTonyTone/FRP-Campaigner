# Project

Web application project. The framework, runtime, and package manager have not been selected yet.

- Treat `package.json`, the lockfile, and existing configuration as the source of truth once they exist.
- Do not edit generated or dependency directories such as `node_modules/`, `dist/`, `build/`, `.next/`, `.nuxt/`, `.svelte-kit/`, `coverage/`, or `.vercel/`.
- Keep secrets out of source control. Use documented environment variables and a safe `.env.example` when needed.

# Working rules

- Make the smallest change that fully solves the request.
- Read only files relevant to the current task; use `rg` or `rg --files` instead of broad scans.
- Preserve the chosen framework, architecture, naming, formatting, and package manager.
- Before creating a directory, inspect the target location and reuse an existing same-purpose directory with its exact casing.
- Do not add a dependency when the existing stack or browser platform already provides a clear solution.
- Keep lockfiles synchronized with intentional dependency changes; do not regenerate them incidentally.
- Preserve responsive behavior and use semantic, keyboard-accessible controls for interactive UI.
- Never expose server credentials, private tokens, or privileged logic to client-side bundles.
- Avoid unrelated refactors and ask only when missing information would materially change the implementation.

# Project memory

- Read `docs/PROJECT_MEMORY.md` only for continuation work, prior decisions, current status, or unresolved tasks.
- Do not load project memory for self-contained requests.
- After non-trivial work changes durable decisions, architecture, project state, or open tasks, replace stale memory facts concisely. Do not append transcripts or raw logs.

# Verification

- Use `$web-regression-check` after changes to application code, routes, styles, configuration, dependencies, APIs, or tests.
- Select commands from the repository's scripts and lockfile; do not invent a package manager command.
- Do not run code checks for documentation-only changes.

# Changelog

- Use `$update-changelog` for user-visible behavior, UI, API contracts, compatibility, or release changes.

# Responses

- Be concise. Report what changed, verification and its result, and remaining risks or blockers.
- Expand only when a decision or trade-off needs explanation.

# Multi-agent

- Use subagents only for independent workstreams that can run in parallel.
- Do not assign multiple agents to edit the same files.
- The main agent must reconcile results and provide one final answer.
