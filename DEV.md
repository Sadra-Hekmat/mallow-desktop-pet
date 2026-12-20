# Developer guide

## Start a session

1. Read the top of [the report](docs/development_report.md). Find the next task ID and any blockers. Run `git status --short`. Preserve unrelated work.
2. Read sections 1–3 of [the current plan](docs/plan.md), then just the target phase. Search for the ID, such as `P1.1`. Use [the map](CLAUDE.md) to find implementation files. Read only the cited design sections.
3. Reproduce the starting behavior. Make one scoped change. Verify the phase-specific result and run the checks below. Never turn untested Windows behavior into a pass.
4. Update the checklist and progress report in the same change. Record the command, OS, outcome, remaining issue and next ID. Update the map when adding a path or window. If a check fails, keep it open.

## Copy this into Sol for the next task

> Work only on P1.1 of docs/plan.md. Read docs/development_report.md first. Use assets/source/references/Mallow.png and docs/design/full-character-spec-v1-Mallow.md §§3–7. Create a proposed transparent 64×64 neutral front sprite and native and 3× nearest-neighbor proofs on contrasting backgrounds. Preserve both ears, sprout, clover chest mark, striped tail and pink bud. Check pixel dimensions, transparency, silhouette and alignment. Keep the references untouched. Do not animate, integrate, mark approved or start P1.2. Record the proof paths and checks in the report. Ask Sadra to approve the sprite or specify corrections. Return a short summary of files, checks and open issues.

For later sessions replace the example with the next ID from the report. When splitting work, give each worker one independent output and non-overlapping files. The orchestrator owns the plan, integration, verification and user communication.

## Local commands

Run from the repository root in a graphical desktop session. Use Node 24.x with npm. First install and first launch need internet access for the packages and matching Electron binary. No environment secrets are required.

| Command | Result |
|---|---|
| `npm ci` | Install exactly the locked dependencies |
| `npm run dev` | Compile and launch locally. Quit and rerun after editing. No development server |
| `npm run build` | Compile main and preloads, type-check renderer and build both local HTML pages |
| `npm start` | Open the last build without rebuilding |
| `npm test` | Compile desktop code and run the Node unit tests |
| `npm run check` | Lint, build and run all unit tests |
| `npm run smoke` | Launch the last build through Playwright, test the controls, write `dist/settings-preview.png` and exit |
| `npm run format` | Format code and config with Prettier. Review the diff |

A build produces `dist/` for Electron. No installer is produced. Run `npm run check` before smoke to avoid testing stale output. If runtime download fails, restore access to the Electron release host and rerun. Keep the sandbox and checksum verification enabled.

## Window contract

- Electron main owns native windows, position and exit. Until the tray exists, closing settings exits the whole app. The empty pet starts at 192×192 desktop units with a 24-unit margin on normal displays. It ignores mouse events, stays above other windows and does not request focus.
- Settings calls `window.companion.setOutline(boolean)` or `window.companion.quit()`. Validate the main frame, local URL and argument in main. Only the pet preload listens for outline changes. Keep renderer declarations, preloads, handlers and tests synchronized.
- Pixi’s `pixi.js/unsafe-eval` entry installs no-eval implementations for a strict content security policy. Keep dynamic code evaluation disabled. The empty canvas renders once to avoid an idle loop.
- Prefer descriptive filenames, `camelCase` TypeScript, `PascalCase` components and `snake_case` sprite IDs. Keep OS access out of future core modules.

## Verification and release

`.github/workflows/desktop.yml` defines a Windows check on push and pull request. This is a local repo with no hosted run recorded. See the [physical checklist](docs/windows-checks.md). Local checks never authorize publishing, distributing a build or contacting the recipient.
