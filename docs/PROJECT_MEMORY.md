# Project Memory

## Current state

- FRP Campaigner is a working personal, browser-local GM tool published at `https://arttonytone.github.io/FRP-Campaigner/` through GitHub Pages.
- Stack: React + TypeScript + Vite, Bun (`bun.lock`), native CSS/SVG/IndexedDB/media APIs, and `fflate` ZIP backups. Node 24 and Bun 1.4.2 were available during implementation.
- Commands: `bun run dev`, `typecheck`, `test`, `build`, `preview`, and `test:e2e`. Development and production preview both use `http://127.0.0.1:5173` with strict port selection; run one at a time.
- Hash routes cover the campaign library, each campaign's characters/timeline, and settings. No credentials, accounts, server API, or cloud persistence. `.github/workflows/deploy-pages.yml` tests, builds with the Pages base path, and deploys each push to `main`. Repo Pages source must stay "GitHub Actions". With "Deploy from a branch", GitHub's own branch deploy overwrites the build with raw source and the site loads blank (fixed 2026-12-12).

## Durable decisions

- Dark fantasy defaults; local GM profile; application → page → campaign theme inheritance. Card artwork falls back to original SVG scenery. Sample campaign is opt-in.
- IndexedDB database `frp-campaigner` has campaigns, immutable asset Blobs, and settings stores. Writes report success only after transaction completion. Changing browser/origin changes the visible workspace.
- Whole-campaign duplication remaps entity IDs and connection endpoints while sharing immutable media. In-app clipboard captures a snapshot and survives navigation until refresh/restore. Unreferenced assets remain locally; backups omit them.
- Time is nonnegative integer minutes, displayed as Day 1, 00:00 onward. Default step 10 minutes; GM-controlled steps/direct jumps only. Forward interval `(old,new]` selects the latest crossed music cue, with creation-order ties; backward movement stops audio. Refresh/edit/zoom do not trigger it.
- Event, Music, Weather, Custom cards support unscheduled/scheduled placement and drag/edit rescheduling. Overlapping cards occupy separate rows. Characters and timeline inspectors become dialogs on narrow screens.
- Uploaded audio and visible YouTube video/playlist playback use one controller. Spotify is a manual link only. Leaving the timeline stops playback. Autoplay/network/provider errors have retry controls.
- ZIP format version 1 contains all workspace metadata and referenced media. Restore validates before confirmation and atomically replaces storage. Limits: 15 MB/50 MP image, 100 MB audio, 250 MB backup. See README for details.
- Dice roller (issue #1, v1): global panel mounted in `App.tsx` and kept across navigation. Pure roll logic in `src/features/dice/roll.ts` uses crypto rejection sampling. Roll history is global and unlimited, and it lives in localStorage key `frp-campaigner.dice-history`. History is deliberately outside IndexedDB and ZIP backups. The tray, modifier and position are in memory only. Advantage/disadvantage and character-linked rolls are out of scope.
- Deferred: cloud sync, shared campaigns, connected music libraries, combat automation, custom calendars, and installed/offline PWA behavior.

## Verification

- 2026-12-12 (dice roller): typecheck, `bun run test` (28 tests), build, and `bun run test:e2e` all passed: 10 passed and 1 skipped (the optional live YouTube check). The run included `tests/dice.spec.ts`, which covers desktop and 390×844 keyboard flows.

- 2026-10-13: `bun run typecheck`, `bun run test` (19 tests), and `bun run build` passed.
- `CHECK_YOUTUBE=1 PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/arttonytone/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome bun run test:e2e` passed all 9 scenarios, including live YouTube playback, actual uploaded-audio progression, independent copies, clickable/keyboard relationships, media-inclusive ZIP restore in a fresh context, corrupt/aborted restore preservation, failed-save recovery, theme inheritance, and mobile inspectors.
- Browser evidence is in ignored `test-results/`; tests use isolated profiles. Tested Chromium at 1440×1000 and 390×844; other browsers unverified. Optional `CHECK_YOUTUBE=1` enables live provider checks; normal tests mock provider failures deterministically.
- Only runner warning: `NO_COLOR` ignored in favor of `FORCE_COLOR`. Preview socket/browser access needed sandbox escalation. An existing server for this checkout was reused on port 5173.

## Workflow

- Use `$web-regression-check` for focused app verification and `$update-changelog` for user-visible changes. Read `AGENTS.md` for repository rules.
- Commit/push only when requested. Reuse directories with exact casing, keep dependency/build artifacts ignored, and keep secrets out of source.
