# Developer guide

## Start a session

1. Read the top of [the report](docs/development_report.md). Find the next task ID and any blockers. Run `git status --short`. Preserve unrelated work.
2. Read sections 1–3 of [the current plan](docs/plan.md), then just the target phase. Search for the ID, such as `P1.1`. Use [the map](CLAUDE.md) to find implementation files. Read only the cited design sections.
3. Reproduce the starting behavior. Make one scoped change. Verify the phase-specific result and run the checks below. Never turn untested Windows behavior into a pass.
4. Update the checklist and progress report in the same change. Record the command, OS, outcome, remaining issue and next ID. Update the map when adding a path or window. If a check fails, keep it open.

## Copy this into Sol for the next task

> Continue P10.2/P10.3. Read the latest report and Phase 10 in docs/plan.md. Read the newest Windows CI run of `.github/workflows/desktop.yml` (jobs verify, package, windows-package) and fix any Windows-only failure, then rerun `npm run check` and `npm run smoke` locally. Use the CI-tested `Mallow-win32-x64` artifact for the laptop and record its SHA-256. Walk the owner through the laptop section of docs/windows-checks.md and record each observation. Never mark untested hardware behavior as passed.

For later sessions replace the example with the next ID from the report. When splitting work, give each worker one independent output and non-overlapping files. The orchestrator owns the plan, integration, verification and user communication.

## Local commands

Run from the repository root in a graphical desktop session. Use Node 24.x with npm. First install and first launch need internet access for the packages and matching Electron binary. No environment secrets are required.

| Command | Result |
|---|---|
| `npm ci` | Install exactly the locked dependencies |
| `npm run dev` | Compile and launch locally. Quit and rerun after editing. No development server |
| `npm run build` | Validate the master and clip atlases, compile core/main/preloads, type-check renderer, build local pages and generate alpha hit masks |
| `npm start` | Open the last build without rebuilding |
| `npm test` | Compile core and desktop code and run the Node unit tests |
| `npm run check` | Lint, build and run all unit tests |
| `npm run smoke` | Launch isolated test profiles, play all 76 clips, test native walk/pounce/kiss movement, click gates, belly gestures, edge peeks and entrance, reminder/fact cards, interruption, display recovery, needs and preferences, adoption/rename, preferences, recovery, tray and quit |
| `node tests/smoke.mjs --affection-only` | Run the affection-specific desktop regression on the last built app |
| `node tests/smoke.mjs --edge-only` | Run the three edge sequences, recovery and preferences in isolated native test profiles against the last build |
| `node tests/smoke.mjs --content-only` | Exercise local reminder editor, card actions, synthetic clock and suspend, fact preferences and restart |
| `node tests/smoke.mjs --adoption-only` | Exercise name validation, personalized cards, scale, pause, topmost, tray recovery, restart and malformed settings recovery |
| `npm run measure:idle` | Measure CPU, summed process working sets, quiet routine clip coverage and fixed pivot over five minutes with cursor play and affection disabled in the test profile, save dist/phase-3-idle.json and quit |
| `node tests/smoke.mjs --release-only` | Reduced motion, movement and cursor suppression, reminder card without animation, audible cue output and mute |
| `npm run measure:release` | Two-hour resource run (idle plus a 90-second affection/edge burst every 20 minutes, two synthetic wake checks) saved to dist/phase-10-resources.json. Add `--duration-seconds 60` for a pilot. Do not rebuild `dist/` while it runs |
| `npm run package:windows -- x64 <electron-v45.8.2-win32-x64.zip> <SHASUMS256.txt>` | Build `release/Mallow-<version>-win32-x64.zip` and `.sha256` from the last build and the official Electron archive, after verifying its checksum. Refuses to overwrite an existing ZIP |
| `node tests/packaged-smoke.mjs --executable <packaged binary> --output <json>` | Drive a packaged build on an isolated profile: packaged mode, no dev bridge or DevTools, no network requests, naming, Windows login registry value, tray quit and relaunch |
| `pwsh -NoProfile -File tests/windows-installer.test.ps1` | Install, update, rollback and uninstall synthetic packages with temporary profile folders (Windows PowerShell 5.1 in CI, PowerShell 7 elsewhere) |
| `npm run format` | Format code and config with Prettier. Review the diff |

A build produces `dist/` for Electron. `npm run package:windows` turns the last build into a private per-user Windows ZIP with an installer script; see Verification and release. Run `npm run check` before smoke to avoid testing stale output. If runtime download fails, restore access to the Electron release host and rerun. Keep the sandbox and checksum verification enabled.

## Window contract

- Electron main owns native windows, position and exit. Closing settings hides the window. The tray can reopen it, hide or show the pet and quit. The pet uses 128, 192 or 256 desktop units at the selected 2×, 3× or 4× scale with a 24-unit margin on normal displays. The shared sprite layout preserves pixel grid and hit masks. The topmost preference controls window level. The pet does not request focus. Native input is gated to current opaque body pixels during eligible poses. Work-area geometry bounds travel. Display changes cancel motion, preserve a valid position when possible and fall back to the preferred corner if the display disappears.
- The accepted `assets/atlases/master.json` identifies 64px cells and a shared (32,59) pivot. The `clips.json` manifest references the immutable master and idle/motion/sleep/run/cursor/affection/belly/edges/content sheets. Build validates both manifests and emits the clip index and `hit-masks.json` derived from binary alpha. The renderer loads ten sheets once and uses nearest-neighbor integer scale.
- Settings uses `window.companion` for state, validated `updateSettings` patches, corner, reset, visibility, cursor-play, focus, affection and edge frequency preferences, and quit. The development bridge exposes clip selection, outline and deterministic affection and edge triggers. Main registers these only when unpackaged. The authorized pet frame reports needs, current hit-mask frame and validated local pointer positions, requests bounded movement, and receives relative cursor cues. Main calculates native positions and rejects stale revisions and invalid arguments.
- Versioned `userData/settings.json` is the canonical settings file, with previous-valid `.bak`. It migrates legacy `placement.json` and `play-settings.json` on first load, preserving those files. Needs use userData/needs.json plus a last-good .bak. Main validates seven finite fields, writes atomically, saves changed state every 30 seconds or hide/suspend/quit, and preserves invalid bytes when replacing a broken file. The shared settings schema validates every preference, including Unicode names of up to 32 graphemes. Damaged current settings restore a last-good copy, preserving invalid bytes. If both copies fail, conservative defaults disable interactions and reminders.
- Pixi’s `pixi.js/unsafe-eval` entry installs no-eval implementations for a strict content security policy. Keep dynamic code evaluation disabled. The player requests frames from monotonic clock deadlines. Draw only when the frame changes or layout/debug requires redraw. Hidden and suspended pets pause both player and behavior timers. Manual previews pause needs progression and native movement. The scheduler evaluates at most once per second and returns one clip, walk, play or edge request. Main moves walks up to 120 DIP at 40 DIP/s after turning. Pounces use the same bounded target controller over approximately 380ms. Stops and resets invalidate outstanding requests.
- Cursor play is eligible only during standing or anticipation and after at least three seconds of OS inactivity. Main reads the pointer at most once per 400ms during observation, with an additional fresh check at takeoff. Only a relative cue is returned. Focus, opt-out, hidden, suspend and preview block observation. The sequence waits for both animation and native motion completion before landing, and uses a 60-second cooldown after play. No global pointer coordinates or pointer history are persisted.
- Direct interaction uses the exact current alpha mask at the same integer scale as the renderer. Windows uses opaque-run native window shapes where supported and dynamic gating when the development outline is shown. The dynamic adapter switches click-through using local forwarded mouse events and a 50ms watchdog while body capture is active. A two-second frame lease releases input if updates stop. Hidden, preview, suspend, focus, motion, reset and shutdown release capture. Belly mode forwards motion while preserving click-through and accepts strokes only on the authored exposed region.
- Clicks use a three-second rolling window, with friendly, startled and annoyed reactions. A ninth rapid click blocks capture for three seconds. Calm hovers alternate kiss and belly invitations after a 45-second cooldown. Kiss motion is bounded to 64 DIP. Belly strokes use the 36–45 × 43–50 sprite-pixel region and progress to happy/bliss/overstimulated, then roll away on exit or inactivity. All affection states suppress other primary actions.
- Edge peeks have a 60-second or 120-second minimum autonomous cooldown, with Off disabling automatic peeks and startup/show entrances. Main holds the window inside the work area, flush with the selected edge. Authored clipping creates the appearance of hiding beyond the boundary. The session releases input and blocks competing native movement until a visible return. Main restores the safe bounds on cancellation, display changes or a 12-second watchdog. Side peeks are eligible near corners.
- Main owns reminder and fact content, including the single next-due timer, bounded local reminder/fact state, and lazy `content.html` window. Settings edits via authorized IPC. Main persists occurrence actions before closing cards. Content animation stops movement and releases native sprite input. Focus and suspend defer reminders and suppress facts; recent OS input suppresses new facts. Hidden reminders can produce a generic silent native notification. Only the card and settings receive personal reminder text. The card uses plain React text, a strict CSP and validated actions. The fact library is emitted into the build at `renderer/facts.json`.
- Pause is persistent, stops rendering/motion/content and pointer observation, and can be changed through Settings or tray. Monitor selection recovers to primary if disconnected and restores the preferred display on return. A single global Focus shortcut is registered when available and unregistered on quit. Login is disabled by default and changes the native login item only in the packaged Windows app. Sound is muted by default. Five short original cues play on selected transitions with an eight-second cooldown and stop immediately on mute, zero volume, hide, pause, suspend, focus, reduced motion or preview. Reduced motion keeps the pet stationary and suppresses walks, pounces, pointer observation, peeks and automatic invitations.
- `profile-cleanup.ts` defines which persisted files are app-owned. `tools/windows-install.ps1` applies the same pattern for the installer's keep/remove data choice and never touches other files or links. Test on copies only.
- Prefer descriptive filenames, `camelCase` TypeScript, `PascalCase` components and `snake_case` sprite IDs. Keep OS access out of future core modules.

## Animation artwork

Run `python3 -B assets/source/pixel-art/build_clips.py` to regenerate the idle, motion, sleep, run, cursor, affection, belly, edges and content sheets, manifest and previews. This checks master bytes, per-frame palette, connected alpha silhouette, padding, grounded rows, complete affection poses, the exposed belly region, authored airborne poses and intentional edge clipping. Do not change the accepted master sprites. The pure player is compiled separately by tsconfig.core.json and tested with explicit time advances.

The seed is randomized at ordinary startup. Only unpackaged development supports --mallow-seed=42 for repeatable test observations. The live benchmark uses that seed and an isolated fresh profile.

## Verification and release

`.github/workflows/desktop.yml` runs on push, pull request and manual dispatch in a private GitHub repository:

- **verify** (Windows): `npm ci`, `npm run check`, `npm run smoke`.
- **package** (Ubuntu): builds, downloads the official Electron runtime and checksums, and runs the packager for x64.
- **windows-package** (Windows): checks the ZIP hash, runs the installer tests under Windows PowerShell 5.1, installs the real package per user, runs the packaged smoke, then updates, rolls back with restore and uninstalls with remove on synthetic saves.

For the laptop use the `Mallow-win32-x64` artifact of a green run, so the installed bytes are the tested bytes. Copy it with a USB stick or local network share. Files downloaded through a browser on Windows carry a mark that triggers SmartScreen for unsigned apps. The executable is unsigned because the official Electron Windows runtime is itself unsigned; only a code-signing certificate changes that. If Windows blocks the app, stop. Do not disable SmartScreen or Smart App Control.

See the [physical checklist](docs/windows-checks.md). Local checks never authorize publishing, distributing a build or contacting the recipient.
