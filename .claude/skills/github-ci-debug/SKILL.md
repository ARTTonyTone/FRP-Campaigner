---
name: github-ci-debug
description: Diagnose failing GitHub Actions checks for a branch or pull request. Use when the user asks why CI failed or requests a CI fix.
---

# GitHub CI Debug

Use an available GitHub integration, otherwise authenticated `gh`. If neither is available, report the missing connection and smallest information needed.

Identify the repository, branch or PR, failed run, job, and step. Read only relevant summaries and log sections. Separate current-change failures from infrastructure, flaky, cancelled, or pre-existing failures.

For diagnosis-only requests, do not edit code, rerun jobs, or push. Report evidence, likely cause, and a focused remedy. When a fix is authorized, make the smallest relevant change and run the narrowest local verification.

Do not push, rerun or cancel workflows, or change Actions settings and secrets unless explicitly requested. Report the affected workflow/job, useful error summary, local verification, and blockers.
