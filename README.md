# FRP Campaigner

A personal tabletop GM workspace for campaigns, characters, relationships, and a manually controlled game timeline. Built with React, TypeScript, Vite, Bun, native IndexedDB/SVG/media APIs, and `fflate` for portable backups.

Live site: **https://arttonytone.github.io/FRP-Campaigner/**

## Run locally

Requires Bun and Node.js 20.19+ or 22.12+ (developed with Bun 1.4.2 and Node 24).

```sh
bun install --frozen-lockfile
bun run dev
```

Open **http://127.0.0.1:5173**. The server uses a fixed port and refuses to silently choose another one. No account, API key, environment variable, or backend is required. The optional sample campaign is added only when you choose **Explore a sample**.

```sh
bun run build
# Stop the development server before starting the production preview:
bun run preview
```

Production files are generated in `dist/`. Every push to `main` also runs the tests, builds with the repository base path, and deploys the result to GitHub Pages. Cloud data synchronization remains outside this version.

## Using the workspace

- **Campaigns:** Create and edit illustrated cards. The card menu provides Duplicate, Copy, and Delete. Copy captures the entire campaign; Paste creates an independent copy. The in-app clipboard survives navigation, but not refresh or backup restore. Ctrl/Cmd+C on a focused campaign card and Ctrl/Cmd+V outside text inputs also work.
- **Characters:** Add PCs and NPCs with portraits, summaries, notes, and tags. Hover/focus previews details; click pins them. Connections opens the relationship mesh. Drag nodes to arrange them; drag empty space to pan. Click a line or its list entry to inspect it. Focus the mesh and use arrows to pan, +/− to zoom, or 0 to fit.
- **Timeline:** Create Event, Music, Weather, and Custom cards. Keep them unscheduled or set a day and time. Drag cards onto the timeline to schedule, within the timeline to reschedule, or back to the tray to unschedule. Editing offers the same controls without dragging.
- **Game time:** Starts at Day 1, 00:00. Change the step value/unit and press Set, then Advance time or step backward. Clicking the clock opens direct time entry. The clock never runs automatically. Forward jumps activate the latest crossed music cue; creation order breaks equal-time ties. Earlier crossed cues are shown but do not play. Backward movement stops playback. Refresh, zoom, and editing do not trigger music.
- **Music:** Upload browser-playable audio or paste a YouTube video/playlist URL. One source plays at a time. Use Play, Pause, Stop, and volume in the soundscape panel; Play now triggers a card directly. YouTube uses its visible embedded player and needs internet access. Buffering, ads, embedding restrictions, or autoplay rules can affect playback; the UI offers retry controls. Spotify cards provide a manual Open Spotify link, with no account connection or automatic playback. Leaving the timeline stops its player.
- **Appearance:** Settings includes the local GM name/avatar, background colors/images, and font choices. Application defaults are overridden by page preferences, then campaign preferences. Reset to inherited removes overrides; Use color only suppresses an inherited background image.

## Data and backups

Campaigns, settings, and media live in IndexedDB in the current browser **at the current origin**. `localhost`, `127.0.0.1`, different ports, private sessions, and different browsers have separate storage. Clearing site data removes this workspace. The local server must be running to open the app; this is not an installed offline PWA.

Export a ZIP backup from Settings regularly, especially before switching devices or clearing storage. A backup includes every campaign, character, relationship, timeline card, profile/theme setting, and referenced media file. Restore validates the complete archive and media before requesting confirmation to replace the workspace. Replacement is atomic: an aborted restore preserves previous data. Export first if you need to keep your current workspace.

Images are limited to **15 MB / 50 megapixels**; audio to **100 MB**; backups to **250 MB** including uncompressed contents. Supported images: PNG, JPEG, WebP, GIF, AVIF, and BMP. Audio formats depend on the browser; MP3 and PCM WAV are good starting points. Files are decoded before saving. Quota/write failures keep editor values available for retry. Persistent storage can be requested from Settings; the browser decides whether to grant it.

Media are immutable and safely shared by duplicated campaigns. Replacing a portrait or deleting the original campaign does not break a copy. Unreferenced uploads remain locally until a workspace restore; exports include referenced media only.

## Checks

```sh
bun run typecheck
bun run test
bun run build
bunx playwright install chromium
bun run test:e2e
```

Unit tests cover model, timeline layout, URL, and backup validation. Browser tests use fresh isolated contexts and do not touch your usual browser profile. They verify CRUD/copying, relationships, real audio progression, cue ordering, save/restore failures, media-inclusive ZIP round trips, themes, and mobile inspectors. Traces/screenshots are written to ignored `test-results/` on failure; representative screenshots are also captured on successful runs.

For an existing compatible Chromium installation, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its absolute executable path. The external YouTube check is opt-in because availability depends on the network and provider:

```sh
CHECK_YOUTUBE=1 bun run test:e2e
```

Verification on 2026-10-13: type check, production build, 19 unit tests, and all 9 browser scenarios passed, including live YouTube playback. Chromium was tested at 1440×1000 and 390×844; other browsers remain unverified. The runner emitted only an environment warning about `NO_COLOR` being superseded by `FORCE_COLOR`.

## Project structure

- `src/types.ts`: campaign, character, relationship, timeline, media, settings, and backup contracts.
- `src/data/`: IndexedDB transactions, immutable uploads, cloning/time/theme helpers, and ZIP validation.
- `src/features/`: campaign library, characters/mesh, timeline/music, and settings.
- `src/components/`: shared accessible dialogs/controls and original SVG landscape artwork.
- `tests/`: browser acceptance and provider playback checks.

This version does not automate D&D combat rules, provide a custom calendar, or support shared/player accounts.
