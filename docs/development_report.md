# Development report

## Where we are · 20 December 2026

**Phase 0 passed locally on macOS. Next task — P1.1, the first sprite proposal.** One of 11 implementation phases has passed its local checks. This count doesn't measure effort. There is no visible cat or Windows installer yet.

[See the settings window](evidence/phase-0-settings.png) · [Run the app or hand off to Sol](../DEV.md) · [Follow the plan](plan.md) · [Windows checks](windows-checks.md)

| Milestone | Status | What you can see |
|---|---|---|
| Character design | Reference material ready | One concept board, four pose sheets and two specifications |
| 0 · Foundation | Passed locally | Two desktop windows, a working outline toggle and Quit |
| 1 · Static pet | Next | Proposed 64×64 neutral sprite needs review before animation |
| 2–3 · Animation and routine | Planned | Breathing, blinking, movement clips, rest and sleep |
| 4–7 · Movement and interaction | Planned | Walking, pouncing, clicks, kisses, belly rubs and peeking |
| 8–9 · Content and adoption | Planned | English reminders, facts, naming and settings |
| 10 · Windows release | Pending | A tested private package for her laptop |
| Android companion | Later | Separate touch experience after Windows acceptance |

### Decisions to preserve

- Windows laptop first. Android phone later. Her laptop is the only physical Windows test device available.
- English throughout. She chooses the cat’s name at first launch. Mallow and the art label Cloverpounce are working references.
- The first gift includes both kisses and belly rubs as well as local reminders and curated fun facts. The old plan delayed affection. The [updated plan](plan.md) moves it to Phase 6.
- No added personal messages, service accounts or online sync have been approved or built.

### Next three steps

1. **P1.1** Prepare a neutral front sprite and native and 3× proofs from the references. Get Sadra’s visual approval. No animation yet.
2. **P1.2** Record approved colors, pivot and baseline, then export left and right.
3. **P1.3** Validate the sprite sheet, load it in the transparent window and check sharpness. P1.4 then adds tray controls, corner placement and restore.

## Phase 0 · Desktop foundation

### Project snapshot

20 December 2026 · main · implementation commit `5472f7b` · original snapshot `8cb573d` · local Intel Mac · Node 24.14.0, npm 11.9.0. No remote, distribution or release.

### Work completed

- Preserved the original design files and moved them unchanged into [source references](../assets/source/references/) and [design documents](design/).
- Built two local windows with Electron, strict TypeScript and Vite. The empty Pixi canvas draws once. The React settings switch highlights its location. Quitting exits the app.
- Added a lockfile, linting, formatting, unit tests, Electron smoke test, Windows CI definition and the [developer map](../CLAUDE.md).
- Reconciled the 11 phases with the agreed gift. Added task IDs, acceptance tests, the sprite approval stop and a Windows evidence sheet.

### Architecture and security decisions

One npm project keeps setup small while desktop and renderer code stay separate. Electron owns placement. Sandboxed pages receive only allowed operations. Reviewed the local settings frame and URL checks, blocked navigation and permissions, and boolean validation. A temporary outline locates an otherwise invisible window. Until P1.4 adds a tray, closing either window ends the session.

### Verification evidence

| Check | Expected | Observed | Result |
|---|---|---|---|
| `npm ci` | Clean install from lockfile | 136 packages installed, npm reported zero known vulnerabilities at install | Pass |
| `npm run check` | Clean lint, TypeScript, Vite and unit tests | Both HTML pages built. Four tests passed for geometry, argument validation and screen registry | Pass |
| `npm run smoke` | Launch, interact, exit | Two visible windows, unfocusable always-on-top pet, canvas, transparent page background, isolated bridge, switch by mouse and keyboard, exit 0 | Pass on Mac |
| Settings screenshot | Readable labels and visible controls | Reviewed [captured window](evidence/phase-0-settings.png) | Pass |
| Git and ignore rules | Source preserved, sensitive files ignored | Seven identical file moves, secret examples ignored and original snapshot retained | Pass |
| Windows CI | Check and smoke on Windows | Workflow written, no hosted run | Pending |
| Real desktop input | Click passes through native pet padding | Ignore-mouse flag set. Physical editor test outstanding | Pending |
| Windows laptop | Installer, scaling, interaction and sleep | No physical run or installer | Pending |

### Deviations and remaining work

The original repository tree was a suggestion. The first implementation uses two source directories in one npm project. Pure behavior modules arrive with the player. Sprint 1 crosses the first two phases. Local Phase 0 completion does not close Sprint 1.

| Issue | Severity | User impact | Follow-up |
|---|---|---|---|
| No approved production sprite | High | Empty surface | P1.1–P1.2 approval and P1.3 integration |
| OS click routing needs manual confirmation | High | Potential blocked input | Check over an editor in P1 and repeat in P6 and on Windows |
| Windows architecture, OS and behavior unverified | High | Installation and compatibility unknown | Record CI when available. Confirm target before P10.2. Require laptop evidence at P10.3 |

### Operational notes and readiness

No credentials, app database migration, hosting or auto-start changes. Debug events go to the launching terminal. To undo a test session use Quit Mallow. For comparison, inspect `8cb573d` in Git without overwriting current work. No installer rollback is needed yet.

**Ready for P1.1.** All local Phase 0 checks passed. The next approval is for the proposed sprite. Windows release remains unverified. Keep this summary current and append later phase entries using [section 5 of the plan](plan.md).
