# Development report

## Where we are · 20 December 2026

**Phase 1 is in progress. P1.1 has a finished sprite proposal awaiting Sadra’s visual decision.** Phase 0 passed locally on macOS. The proposal is available for inspection at its actual desktop size. Integration and the Windows installer are still ahead.

[Review the 3× sprite](evidence/phase-1-neutral-front-3x.png) · [See the settings window](evidence/phase-0-settings.png) · [Run the app or hand off to Sol](../DEV.md) · [Follow the plan](plan.md) · [Windows checks](windows-checks.md)

| Milestone | Status | What you can see |
|---|---|---|
| Character design | Reference material ready | One concept board, four pose sheets and two specifications |
| 0 · Foundation | Passed locally | Two desktop windows, a working outline toggle and Quit |
| 1 · Static pet | In progress | 64×64 neutral sprite drawn and checked, awaiting visual approval |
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

1. **P1.1** Review the existing neutral-front proposal with Sadra. Revise it if requested, or record approval of the exact PNG. The artwork and technical proofs are ready.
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
| No approved production sprite | High | Empty surface | P1.1 visual review of the completed proposal, then P1.2–P1.3 |
| OS click routing needs manual confirmation | High | Potential blocked input | Check over an editor in P1 and repeat in P6 and on Windows |
| Windows architecture, OS and behavior unverified | High | Installation and compatibility unknown | Record CI when available. Confirm target before P10.2. Require laptop evidence at P10.3 |

### Operational notes and readiness

No credentials, app database migration, hosting or auto-start changes. Debug events go to the launching terminal. To undo a test session use Quit Mallow. For comparison, inspect `8cb573d` in Git without overwriting current work. No installer rollback is needed yet.

**Ready for P1.1.** All local Phase 0 checks passed. The next approval is for the proposed sprite. Windows release remains unverified. Keep this summary current and append later phase entries using [section 5 of the plan](plan.md).

## Phase 1 · Static pet (in progress)

### P1.1 · Neutral-front proposal · 20 December 2026

[64×64 transparent PNG](../assets/sprites/neutral-front-proposal.png) · [1× proof](evidence/phase-1-neutral-front-1x.png) · [3× desktop-size proof](evidence/phase-1-neutral-front-3x.png) · [6× detail proof](evidence/phase-1-neutral-front-6x.png)

The three proofs show checkerboard, cream and dark backgrounds from left to right. The sprite is hand-authored on the pixel grid using the front and main design poses from the original concept board. It has a mostly forward-facing head and slightly turned torso. The warm cream fur, orange tabby stripes, chocolate outlines, two pink inner ears, three-leaf sprout, clover chest mark, dark rounded eyes, cheek blush and closed flower bud are all visible. The 16-color proposal uses the character specification's palette plus dark-brown eyes. It simplifies tiny details for 64×64 readability.

The editable drawing is [neutral_front.py](../assets/source/pixel-art/neutral_front.py). Run it with Python 3 to regenerate the PNG and all three proofs. It uses only Python's standard library. The source reference boards remain untouched.

| Check | Result |
|---|---|
| PNG file and dimensions | Independently decoded 64×64 RGBA PNG with valid chunk checksums |
| Transparency | Alpha values only 0 and 255, transparent one-pixel outer border |
| Silhouette | One connected foreground component (including diagonal adjacency), opaque bounds x=4–60, y=2–58 |
| Native and enlarged proofs | Verified every pixel at 1×, 3× and 6× against the source, using integer nearest-neighbor enlargement |
| Design review | Two ears, clovers, stripes, bud, cream fur and blush visible on all three backgrounds |
| Application regression | npm run check passed (four tests), npm run smoke passed on Mac |
| Owner visual approval | Pending |

Candidate SHA-256: `563505c8eba300a52317dba25edde03a5574251262694e31b38f7b94c66cb635`.

Provisional ground row is y=58, the lowest occupied pixel. Lock the palette, pivot and baseline only once the artwork is accepted.

**Next decision:** Sadra reviews the front sprite and approves it or requests corrections. The plan's P1.1 checkbox stays open until that decision. After approval, P1.2 produces left and right views, then P1.3 loads the atlas into the app.
