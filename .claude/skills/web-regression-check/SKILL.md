---
name: web-regression-check
description: Select and run focused checks after changes to web application code, routes, styles, configuration, dependencies, APIs, or tests. Do not use for documentation-only changes.
---

# Web Regression Check

Inspect `package.json`, the lockfile, and relevant configuration before choosing commands. Use the package manager established by the lockfile: `pnpm-lock.yaml`, `yarn.lock`, `bun.lock` or `bun.lockb`, then `package-lock.json`. If none exists, use documented repository commands and do not guess or create a lockfile.

Run the narrowest available script that exercises the changed behavior. Prefer a focused test when one exists; add type-checking, linting, or a production build only when the change can affect those boundaries. Do not run every command by default.

For visible UI work, also exercise the affected route in the available preview or browser tooling. Check the requested interaction, keyboard use, console errors, and responsive layout at representative narrow and wide widths. If browser tooling or dependencies are unavailable, state what remains manually unverified.

Do not install dependencies, rewrite snapshots, update lockfiles, or use fix flags merely to make checks pass unless that action belongs to the requested change. Fix failures caused by authorized implementation, then rerun the affected check.

Report exact commands, exit status, useful warnings, and any unverified behavior.
