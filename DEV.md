# Developer guide

## Start a session

1. Read the top of [the report](docs/development_report.md). Find the next task ID and any blockers. Run `git status --short`. Preserve unrelated work.
2. Read sections 1–3 of [the current plan](docs/plan.md), then just the target phase. Search for the ID, such as `P1.1`. Use [the map](CLAUDE.md) to find implementation files. Read only the cited design sections.
3. Reproduce the starting behavior. Make one scoped change. Verify the phase-specific result and run the checks below. Never turn untested Windows behavior into a pass.
4. Update the checklist and progress report in the same change. Record the command, OS, outcome, remaining issue and next ID. Update the map when adding a path or window. If a check fails, keep it open.

## Copy this into Sol for the next task

> Work only on P2.1a of docs/plan.md. Read docs/development_report.md and assets/sprites/master.md. The approved front and side poses are complete in assets/atlases/master.json. Implement the animation clip manifest and validator exactly as the P2 clip contract specifies, initially using one idle_stand_front frame from the immutable master. Add fixtures for bad IDs, references, durations, unsafe paths, grid/palette and safe indices. Integrate validation into the build. Run npm run check and npm run smoke, and update the progress report. Keep native input permission and Windows acceptance listed as pending.

For later sessions replace the example with the next ID from the report. When splitting work, give each worker one independent output and non-overlapping files. The orchestrator owns the plan, integration, verification and user communication.

## Local commands

Run from the repository root in a graphical desktop session. Use Node 24.x with npm. First install and first launch need internet access for the packages and matching Electron binary. No environment secrets are required.

| Command | Result |
|---|---|
| `npm ci` | Install exactly the locked dependencies |
| `npm run dev` | Compile and launch locally. Quit and rerun after editing. No development server |
| `npm run build` | Validate the master atlas, compile main and preloads, type-check renderer and build both local HTML pages |
| `npm start` | Open the last build without rebuilding |
| `npm test` | Compile desktop code and run the Node unit tests |
| `npm run check` | Lint, build and run all unit tests |
| `npm run smoke` | Launch isolated test profiles, test the sprite, tray, corner restoration, visibility and quit. Write screenshot previews and exit |
| `npm run measure:idle` | Measure CPU and summed process working sets over five minutes, save dist/phase-1-idle.json and quit |
| `npm run format` | Format code and config with Prettier. Review the diff |

A build produces `dist/` for Electron. No installer is produced. Run `npm run check` before smoke to avoid testing stale output. If runtime download fails, restore access to the Electron release host and rerun. Keep the sandbox and checksum verification enabled.

## Window contract

- Electron main owns native windows, position and exit. Closing settings hides the window. The tray can reopen it, hide or show the pet and quit. The pet is 192×192 desktop units with a 24-unit margin on normal displays, ignores mouse events, stays above other windows and does not request focus.
- The accepted `assets/atlases/master.json` identifies 64px cells and a shared (32,59) pivot. Build validates the source atlas. The renderer loads one texture source and renders the neutral front cell at nearest-neighbor integer scale.
- Settings uses `window.companion` for current state, corner selection, visibility, outline, state change subscription and quit. Validate the main frame, local URL and arguments in main. Only the pet preload listens for outline changes. Keep renderer declarations, preloads, handlers and tests synchronized.
- Corner preference is versioned JSON under Electron userData/placement.json, written by the main process. Invalid data falls back to bottom-right on the primary display.
- Pixi’s `pixi.js/unsafe-eval` entry installs no-eval implementations for a strict content security policy. Keep dynamic code evaluation disabled. The static canvas renders only on setup, resize or debug changes.
- Prefer descriptive filenames, `camelCase` TypeScript, `PascalCase` components and `snake_case` sprite IDs. Keep OS access out of future core modules.

## Verification and release

`.github/workflows/desktop.yml` defines a Windows check on push and pull request. This is a local repo with no hosted run recorded. See the [physical checklist](docs/windows-checks.md). Local checks never authorize publishing, distributing a build or contacting the recipient.
