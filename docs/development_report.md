# Development report

## Where we are · 20 December 2026

**Phase 3 passed locally.** Mallow now chooses her own quiet actions, sits, looks around, gets sleepy, curls up and wakes. Her local needs persist between sessions. The 30-minute deterministic replay and live 21-clip smoke passed. The five-minute autonomous observation passed, covering awake, sit, look, sleep and wake. Phase 1 physical native input and tray checks, plus Windows verification, remain open.

[Sleep and wake preview](evidence/phase-3-sleep-preview.gif) · [Settings with mood/activity](evidence/phase-3-settings.png) · [Developer guide](../DEV.md) · [Plan](plan.md) · [Windows checks](windows-checks.md)

| Milestone | Status | What you can see |
|---|---|---|
| Character design | Reference material ready | One concept board, four pose sheets and two specifications |
| 0 · Foundation | Passed locally | Two desktop windows, a working outline toggle and Quit |
| 1 · Static pet | Implemented, automated checks pass | Approved front/side art, sharp native sprite, tray, corner restoration; manual OS check open |
| 2 · Animation player | Implemented, live clip test passed | Breathing, blinking, ear/tail/clover movements, sitting, looking, walking in place and turning |
| 3 · Autonomous routine | Passed locally | Needs, moods, random quiet routine, sleep/wake and persistence |
| 4–7 · Movement and interaction | Phase 4 next | Walking, pouncing, clicks, kisses, belly rubs and peeking |
| 8–9 · Content and adoption | Planned | English reminders, facts, naming and settings |
| 10 · Windows release | Pending | A tested private package for her laptop |
| Android companion | Later | Separate touch experience after Windows acceptance |

### Decisions to preserve

- Windows laptop first. Android phone later. Her laptop is the only physical Windows test device available.
- English throughout. She chooses the cat’s name at first launch. Mallow and the art label Cloverpounce are working references.
- The first gift includes both kisses and belly rubs as well as local reminders and curated fun facts. The old plan delayed affection. The [updated plan](plan.md) moves it to Phase 6.
- No added personal messages, service accounts or online sync have been approved or built.

### Next three steps

1. **P4.1a** Build pure desktop work-area and horizontal walking geometry with negative-origin, small-display and scale fixtures.
2. **P4.1b–P4.1c** Complete run and landing clips, implement target motion using the monotonic clock and bounded movement.
3. **P4.2a–P4.2b** Wire native horizontal movement and recovery on display changes, with reset position and live smoke.

Keep the manual click-through and real tray checks open. They require a graphical desktop with computer-use permission or a direct physical test. Repeat them on Windows before release.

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

## Phase 1 · Static pet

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
| Owner visual approval | Passed — Sadra approved the proposal in the conversation on 20 December 2026 |

Candidate SHA-256: `563505c8eba300a52317dba25edde03a5574251262694e31b38f7b94c66cb635`.

The ground row is y=58, the lowest occupied pixel. Following approval, the master pivot is (32,59) and the palette is recorded in master.md.

**P1.1 complete.** The approved PNG has remained byte-for-byte unchanged.

### P1.2–P1.4 · Static desktop companion · 20 December 2026

**Deliverable** — A 3× static sprite in a native transparent, click-through, always-on-top, non-focusable window, with separate Settings, working tray menu and local corner restore.

- [Approved master contract](../assets/sprites/master.md), [atlas manifest](../assets/atlases/master.json) and [directional artwork proof](evidence/phase-1-directional-3x.png). Palette, pivot (32,59), baseline 58 and directional lighting are fixed. The approved front is untouched. The other poses and tray icon are reproducible from the artwork source.
- [Pet render](evidence/phase-1-pet-window.png), [debug overlay](evidence/phase-1-pet-debug.png) and [Settings](evidence/phase-1-settings.png) captured from the actual application.
- Atlas validator is part of the build. Pixi uses one decoded local texture with nearest-neighbor filtering and renders on setup, resize and debug changes. Sprite position uses the fixed pivot. Image is bundled as a data URL so the renderer needs no file or network requests.
- Settings now selects either lower corner, toggles visibility and toggles the outline/anchor/body bounds. Closing Settings hides its window while the tray remains active. Quit explicitly closes the app. The native tray exposes Show, Hide, Settings and Quit. A single main process writes versioned placement data; unknown corner or malformed saved data falls back to bottom-right on the primary display.
- One worker implemented the settings controls and one implemented the validator and its fixtures; the coordinator reviewed and integrated both. No dependency was added.

| Check | Evidence | Result |
|---|---|---|
| Approved artwork preserved | RGBA cells compare exactly to pose PNGs. Both side silhouettes are connected. Regeneration produces identical hashes for poses, atlas, manifest and tray icon | Pass |
| Atlas CLI | node tools/validate-atlas.mjs assets/atlases/master.json | Pass (three poses; 192×64; 64px cells; row 58) |
| Renderer pixel scaling | 384×384 Retina screenshot, 6×6 physical blocks per source pixel (3× desktop units at 2× backing scale). All blocks flat, transparency mask exact and all 16 colors mapped one-to-one. The embedded display profile changes RGB encoding | Pass |
| npm run check | Lint, TypeScript, Vite, 24 unit tests including 18 atlas cases, placement and registry checks | Pass |
| npm run smoke | Actual native menu callbacks, debug on/off, settings visibility, corner moves, separate restarts for both corners, malformed placement fallback, bridge check, clean quit | Pass on Mac |
| Five-minute idle measurement | [20 samples over 300s](evidence/phase-1-idle.json), average CPU 0.31%, peak 0.34%. Summed working set first 366.3 MiB, peak 366.9 MiB, last 253.4 MiB | Measured on Mac |
| Native frameless always-on-top and background input | BrowserWindow configured frameless, non-focusable, ignore-mouse and always-on-top. Automated top/focus checks and settings interactions passed. Physical click-through test could not run because computer-use permission was unavailable | Manual check open |
| Physical system tray/menu click | Menu creation and real menu callbacks exercised in main process; direct physical interaction unavailable | Manual check open |
| Windows CI/physical Windows | Workflow present; no hosted or physical run | Pending |

**Idle observation** — The visible static pet with Settings hidden averaged 0.31% CPU (Electron process metrics). The summed working sets dropped to 243.5 MiB at 60 seconds, then rose to 253.4 MiB by 300 seconds. This is a sum across Electron processes and can double-count shared memory. The five-minute run does not establish long-term memory stability. Repeat with animated idle in P2 and the longer physical Windows run in P10.

**Deviation and readiness** — macOS moved the restored pet on the first show in an initial smoke run. Explicitly reapply the display-clamped bounds after showing the windows. The complete restart test passed on rerun. Physical interaction on the local Mac remains unverified. Phase 1 tasks and security checks are implemented, automated checks pass, and the next animation task P2.1a is ready. Phase 1's full test-plan checkbox stays open until the native click checks are observed; Windows release requires its own evidence.

## Phase 2 · Animation player · 20 December 2026

**Deliverable** — A native animated pet with reproducible 64×64 sprite frames, safe timing and development controls.

- [Idle 1× proof](evidence/phase-2-idle-1x.png) · [Idle 3× proof](evidence/phase-2-idle-3x.png) · [Idle GIF preview](evidence/phase-2-idle-preview.gif).
- [Posture/motion 1× proof](evidence/phase-2-motion-1x.png) · [Posture/motion 3× proof](evidence/phase-2-motion-3x.png) · [Motion GIF preview](evidence/phase-2-motion-preview.gif).
- [Running app walk frame](evidence/phase-2-live-walk.png) and [development selector](evidence/phase-2-selector.png). The GIFs are exact-scale artwork previews with frame durations rounded to centiseconds. Walking is animated in place because actual desktop movement belongs to Phase 4.
- The accepted front and side master images remain unchanged. The source generator in `assets/source/pixel-art/build_clips.py` reproduces both new PNG sheets, the manifest and the proofs. Identical pixel frames are shared across clips. All artwork retains the approved 16-color palette, transparent border, alpha values of 0 or 255, connected silhouette and grounded row 58. The fixed (32,59) pivot is applied at render time.

### Clip inventory

Rows in the two contact sheets follow this order. Stand and breathe share the same four frames.

| Clip | Frames | Total time | Playback |
|---|---:|---:|---|
| idle_stand | 4 | 1600ms | Loop |
| idle_breathe | 4 | 1600ms | Loop |
| idle_blink | 5 | 250ms | Return to stand |
| idle_ear_twitch_left | 4 | 320ms | Return to stand |
| idle_ear_twitch_right | 4 | 320ms | Return to stand |
| idle_tail_flick | 5 | 600ms | Return to stand |
| idle_clover_sway | 6 | 1200ms | Return to stand |
| idle_sit | 4 | 1800ms | Loop |
| stand_to_sit | 6 | 660ms | Seat |
| sit_to_stand | 6 | 660ms | Return to stand |
| idle_look_around | 8 | 1600ms | Return to stand |
| walk_left | 8 | 800ms | Loop |
| walk_right | 8 | 800ms | Loop |
| turn_left | 5 | 400ms | Hold left-facing end |
| turn_right | 5 | 400ms | Hold right-facing end |

15 clips, 82 frame references, 44 new unique cells plus three master cells. Blink, twitch, flick and sway begin and end at the neutral front. Sitting transitions share exact endpoint artwork. Walking alternates paw contacts. Turns start and end on the matching original side masters.

### Architecture and security

`src/core/animation/player.ts` registers clip IDs and advances with explicit monotonic elapsed milliseconds. It skips whole idle loops when ticks are delayed, emits one-shot completion once, holds clips with no successor and applies the latest pending request at a safe boundary. Pausing suspends timing and prevents catch-up. Invalid IDs are rejected in the main process and player. The main process accepts debug selection only from its settings page and only while unpackaged. The pet renderer requests only its own visibility and preview state. Both selector and outline bridge commands are excluded by the packaged guard. Physical packaged verification remains a P10 task.

Pixi loads one texture source per atlas and caches frame textures. A timer wakes at the next actual frame deadline, with a deterministic sequence of idle actions. Only a changed texture, window layout or debug outline triggers a render. When hidden, the player pauses and clears the timer. The fixed preview is deliberately scoped to animation testing. A needs-driven scheduler comes next in Phase 3.

### Verification evidence

| Check | Evidence | Result |
|---|---|---|
| Master preserved and frame export | Reproduced hashes for master, atlases and previews. Approved front/side PNGs byte-identical; frame geometry/palette/connectivity assertions passed | Pass |
| Clip validator | node tools/validate-clips.mjs assets/atlases/clips.json | Pass (15 clips, 44 new frames) |
| Unit/build/quality checks | npm run check, 70 tests (24 previous, 36 clip fixtures, 10 player tests) | Pass |
| Fake clock | Loop wrap, exact boundary, pending replacement, one completion, chained/held completion, long-delay tick, paused request/resume, invalid state | Pass |
| Native animation smoke | Each of 15 clips selected through Settings and all 82 frame positions observed. Every recorded frame ID matched the manifest and every observed pivot stayed fixed. Automatic preview returned to stand. Hidden draw count remained unchanged and showing resumed rendering | Pass on Mac |
| Desktop regressions | Native menu callbacks, both corner restores, invalid save fallback, debug toggle, quit and narrow bridge | Pass on Mac |
| Preview GIF decode | ffprobe reports both 192×192; 32 idle frames and 58 motion frames. FFmpeg decoded both with no errors | Pass |
| Five-minute animated idle | [20 samples over 300s](evidence/phase-2-idle.json). Six idle behaviors, 65 returns to stand, 910 frame draws, fixed pivot (96,177) in 192×192 window | Pass on Mac |
| Physical native input / tray action and Windows acceptance | See unresolved Phase 1 and Windows checklist | Pending |

### Performance and final review

The animated pet averaged **0.37% CPU** (peak 0.46%) using Electron process metrics on the local Intel Mac while visible and Settings was hidden. Twenty samples recorded summed process working sets of 371.2 MiB initially, 380.6 MiB peak and 264.8 MiB final. The summed value can double-count shared memory. It dipped at sample 15, with some growth afterward. Five minutes is not sufficient to establish long-term memory stability. The observation ran before the final exact-boundary correction and developer window height adjustment. The corrected player has dedicated regression tests. The final build passed all 70 tests and the complete native animation and desktop smoke rerun.

The independent code review found that a request landing exactly on a safe one-shot completion boundary could wait unnecessarily through the fallback clip, and a pending request could briefly take precedence over a later request arriving at the same instant. The player now preserves the exact safe-boundary flag across both types of transition. Invalid external preview IDs are rejected without changing the existing mode. Unexpected internal IDs resolve to the validated looping idle_stand fallback, which is now mandatory in the validator. Two player regression tests and one fallback validator fixture were added.

### Operational notes

`npm run dev` opens the animated app; in development Settings offers Automatic idle or a single clip preview. `npm run smoke` uses temporary test profiles and exits. `npm run measure:idle` runs the five-minute performance and animation coverage check and writes `dist/phase-2-idle.json`. No new dependencies, online services or account changes. Three scoped workers delivered validator, core player and motion art. A separate read-only review identified the exact-boundary issue. The coordinator generated the remaining idle art, incorporated the review, integrated and verified the results.

**Ready for P3.1a.** Phase 2 test plan passed locally, all P2 tasks are checked. Maintain the separate outstanding native OS input and Windows validation items.

## Phase 3 · Autonomous behavior · 20 December 2026

**Deliverable** — A quiet independent routine with bounded needs, mood hysteresis, genuine sleeping and waking, local saves and recovery.

- [Sleep artwork 1×](evidence/phase-3-sleep-1x.png) · [3× contact sheet](evidence/phase-3-sleep-3x.png) · [Sleep and wake GIF](evidence/phase-3-sleep-preview.gif). The GIF shows the exact 64px artwork at desktop scale and compressed demonstration timing.
- The six new clips use the original palette, connected alpha silhouette, transparent border, fixed (32,59) pivot and contact row 58. Approved master and Phase 2 sheet bytes remain unchanged. Sleep artwork uses compact hand-drawn pose sequences (7 yawn, 7 preparation, 3 settling, 4 breathing, 7 gentle wake, 5 startled wake). The durations align with the design's intended pace. The sleep_curl clip is a one-shot settling animation that flows to the sleep_breathe loop. The startled-wake clip is available for future interactions; autonomous wake uses the gentle one.
- [Settings](evidence/phase-3-settings.png) displays actual reported mood/activity. Automatic routine is the default in all builds. Manual previews remain development-only and do not evolve needs.

### Behavior rules

| Need | Initial | Awake change per second | Sleeping change per second |
|---|---:|---:|---:|
| Energy | 85 | −0.30 | +1.00 |
| Curiosity | 45 | −0.08 | 0 |
| Affection | 30 | −0.025 | 0 |
| Boredom | 10 | +0.18 | −0.35 |
| Playfulness | 45 | +0.10 | 0 |
| Sleepiness | 22 | +0.65 | −1.65 |
| Annoyance | 0 | −0.35 | −0.50 |

All fields remain in [0,100]. Mood changes use a five-second minimum and separate entry/exit thresholds. Priorities are sleepy (>75, exit 62), annoyed (>65, exit 52), affectionate (>70 and cursor nearby, exit 60), curious (>60, exit 50), playful (>70, exit 60), then content. The pure typed event API supports future click, cursor and pounce influences. Those input features are implemented in later phases.

The scheduler selects optional blink, ear twitch, tail flick, clover sway, look and sit from available choices using a seeded generator and cooldowns. Standing rests 5–9s; seated rests 7–12s; optional actions have 15–30s cooldowns. Sleepiness above 75 takes precedence over optional idle. The scheduler requests sit, then yawn → prepare → settle → sleep breathing. Naps target 36–44s and wake at a safe boundary. Following wake, sit_to_stand restores the standing posture. Normal launches use a fresh random seed, with a development-only fixed seed for deterministic tests.

### Storage and architecture

The pure core lives in src/core/behavior. It receives timestamps and the actual animation clip/completions, issues at most one pending request and evaluates once per second. It never uses Electron, I/O or polling. The animation player applies safe frame boundaries; the renderer draws only changed frames. Hidden, manual-preview and system-suspended states pause needs evaluation. Hidden/suspended states pause frame rendering. On resume, the player rebases its clock, the core pauses/resumes without an unbounded catch-up, and optional decisions resume from the actual posture.

The main process alone writes versioned needs.json under Electron userData. It validates seven finite numeric fields, clamps finite out-of-range values, rejects malformed schemas and maintains an atomic last-good .bak. A corrupt file is kept intact on load and copied to a uniquely named invalid archive before replacement. Interrupted temporary writes are ignored. The main process caches validated snapshots and flushes changed needs every 30 seconds, on hide/suspend and on quit. No cursor position, history or private activity is stored. The pet frame is the only authorized sender for reporting needs.

### Verification evidence

| Check | Evidence | Result |
|---|---|---|
| Clip/atlas generation | 21 clips, 115 frame references, 64 unique new cells plus 3 immutable master cells. Regenerated PNG/GIF hashes identical. FFmpeg decoded the 192×192, 44-frame sleep GIF | Pass |
| npm run check | Lint, TypeScript, build and 86 unit tests | Pass |
| 30-minute pure replay | Same seed 42 produces identical events; seed 43 differs. Independently counted 12 completed naps, 38.4–45.6s each, 23 sit/stand cycles and all optional action types. No overlapping primary states or cooldown violations | Pass |
| Needs and storage | Clamping, hysteresis, typed influences, invalid schema, last-good backup, corrupted primary preserved, interrupted temp ignored, restart, bounded read | Pass |
| Live native smoke | Every one of 21 clips and 115 frame positions through the selector, matching IDs and fixed pivot; automatic mode recovered from preview, hide stopped rendering, simulated suspend/resume paused both needs and frames, malformed needs report rejected, saved needs restored and existing tray/corner/quit checks passed | Pass on Mac |
| Five-minute autonomous observation | [20 samples over 302 seconds](evidence/phase-3-idle.json); all five active primary states, content/sleepy moods, 15 observed clips, 17 returns to stand, 631 frame draws, fixed pivot | Pass on Mac |
| Real OS input / Windows | Physical click-through and tray-menu interaction from P1 remain open; simulated power events do not substitute for actual Windows suspend/resume | Pending |

### Performance observation

A fresh test profile with seed 42, companion visible and Settings hidden, ran for 302 seconds. Average aggregate Electron CPU was 0.71%, peak sample 3.55%. The summed process working sets were 371.1 MiB first, 385.3 MiB peak and 378.0 MiB final. The summed value can double-count shared memory. The five-minute result does not establish long-term memory stability; repeat the longer Windows measurement during release. The first run collected all resource samples but its renderer debugger connection closed before final behavior collection. The retry gathered coverage through the main-process test connection on each sample, so all evidence was retained. No user profile was changed.

### Operational notes

`npm run dev` opens the autonomous pet. `npm run smoke` uses isolated profiles and tests all clips and recovery. `npm run measure:idle` runs the five-minute real-time observation with seed 42 and writes dist/phase-3-idle.json. No new dependencies or paid services. The three independent workers produced pure needs/scheduler, sleep artwork and the storage helper; the coordinator integrated the runtime and verified the app. Next phase is target-based horizontal desktop movement.

**Ready for P4.1a.** Phase 3 test plan passed locally, all P3 tasks checked. Pending physical native input and actual Windows testing remain separate.
