# Developer guide

## Start a session

1. Read the top of [the report](docs/development_report.md). Find the next task ID and any blockers. Run `git status --short`. Preserve unrelated work.
2. Read sections 1–3 of [the current plan](docs/plan.md), then just the target phase. Search for the ID, such as `P1.1`. Use [the map](CLAUDE.md) to find implementation files. Read only the cited design sections.
3. Reproduce the starting behavior. Make one scoped change. Verify the phase-specific result and run the checks below. Never turn untested Windows behavior into a pass.
4. Update the checklist and progress report in the same change. Record the command, OS, outcome, remaining issue and next ID. Update the map when adding a path or window. If a check fails, keep it open.

## Copy this into Sol for the next task

> Work only on P3.1a of docs/plan.md. Read docs/development_report.md and v1 §9 first. Implement a pure needs model in src/core/behavior/needs.ts with initial bounded values, deterministic elapsed-time updates, mood hysteresis, typed event influences and input validation. Keep the existing animation player untouched. Write fake-clock tests into tests/needs.test.mjs using the dist/core build. Run npm run check and update the report. Record the chosen defaults and test evidence. Keep Phase 1 manual OS checks and Windows release acceptance open.

For later sessions replace the example with the next ID from the report. When splitting work, give each worker one independent output and non-overlapping files. The orchestrator owns the plan, integration, verification and user communication.

## Local commands

Run from the repository root in a graphical desktop session. Use Node 24.x with npm. First install and first launch need internet access for the packages and matching Electron binary. No environment secrets are required.

| Command | Result |
|---|---|
| `npm ci` | Install exactly the locked dependencies |
| `npm run dev` | Compile and launch locally. Quit and rerun after editing. No development server |
| `npm run build` | Validate the master and clip atlases, compile core/main/preloads, type-check renderer and build local pages |
| `npm start` | Open the last build without rebuilding |
| `npm test` | Compile core and desktop code and run the Node unit tests |
| `npm run check` | Lint, build and run all unit tests |
| `npm run smoke` | Launch isolated test profiles, play all clips through Settings, test fixed pivot and hidden pause, tray, restoration and quit |
| `npm run measure:idle` | Measure CPU, summed process working sets, clip coverage and fixed pivot over five minutes, save dist/phase-2-idle.json and quit |
| `npm run format` | Format code and config with Prettier. Review the diff |

A build produces `dist/` for Electron. No installer is produced. Run `npm run check` before smoke to avoid testing stale output. If runtime download fails, restore access to the Electron release host and rerun. Keep the sandbox and checksum verification enabled.

## Window contract

- Electron main owns native windows, position and exit. Closing settings hides the window. The tray can reopen it, hide or show the pet and quit. The pet is 192×192 desktop units with a 24-unit margin on normal displays, ignores mouse events, stays above other windows and does not request focus.
- The accepted `assets/atlases/master.json` identifies 64px cells and a shared (32,59) pivot. The `clips.json` manifest references the immutable master and idle/motion sheets. Build validates both manifests and emits the same clip index for main-process debug authorization. The renderer loads three sheets once and uses nearest-neighbor integer scale.
- Settings uses `window.companion` for state, corner, visibility and quit. In development the bridge exposes preview selection and outline commands. The main process registers these handlers only when unpackaged. The pet preload exposes `petRuntime` for its own visibility and preview state. Validate the intended top-level local sender and argument in main.
- Corner preference is versioned JSON under Electron userData/placement.json, written by the main process. Invalid data falls back to bottom-right on the primary display.
- Pixi’s `pixi.js/unsafe-eval` entry installs no-eval implementations for a strict content security policy. Keep dynamic code evaluation disabled. The player requests frames from monotonic clock deadlines. Draw only when the frame changes or layout/debug requires redraw. Hidden pets pause the player and cancel timers.
- Prefer descriptive filenames, `camelCase` TypeScript, `PascalCase` components and `snake_case` sprite IDs. Keep OS access out of future core modules.

## Animation artwork

Run `python3 -B assets/source/pixel-art/build_clips.py` to regenerate the two clip sheets, manifest and previews. This checks master bytes, per-frame palette, connected alpha silhouette, padding and ground row. Do not change the accepted master sprites. The pure player is compiled separately by tsconfig.core.json and tested with explicit time advances.

## Verification and release

`.github/workflows/desktop.yml` defines a Windows check on push and pull request. This is a local repo with no hosted run recorded. See the [physical checklist](docs/windows-checks.md). Local checks never authorize publishing, distributing a build or contacting the recipient.
