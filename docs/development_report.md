# Development report

## Where we are · 27 December 2026

**Phase 10: Windows CI is green. Only her laptop remains.** On 27 December the repository was made private and Desktop run #3 (manual, `main` at `612cf34`) passed all three jobs: the Windows development check and full smoke, the x64 package build, and the Windows install, packaged smoke, update, rollback and uninstall. The executable stays unsigned because the official Electron Windows runtime is unsigned. The gift is held until the laptop checks in the [Windows sheet](windows-checks.md) pass.

[First-run naming](evidence/phase-9-adoption.png) · [Named settings](evidence/phase-9-named.png) · [Desktop controls](evidence/phase-9-settings.png) · [Personalized card](evidence/phase-9-personalized-card.png) · [Native evidence](evidence/phase-9-adoption.json) · [Developer guide](../DEV.md) · [Plan](plan.md) · [Windows checks](windows-checks.md)

| Milestone | Status | What you can see |
|---|---|---|
| Character design | Reference material ready | One concept board, four pose sheets and two specifications |
| 0 · Foundation | Passed locally | Two desktop windows, a working outline toggle and Quit |
| 1 · Static pet | Implemented, automated checks pass | Approved front/side art, sharp native sprite, tray, corner restoration; manual OS check open |
| 2 · Animation player | Implemented, live clip test passed | Breathing, blinking, ear/tail/clover movements, sitting, looking, walking in place and turning |
| 3 · Autonomous routine | Passed locally | Needs, moods, random quiet routine, sleep/wake and persistence |
| 4 · Desktop movement | Passed locally | Horizontal walking, turns, position reset and display recovery |
| 5 · Cursor play | Passed locally | Directional tracking, clover wiggle, hit/miss pounces and focus controls |
| 6 · Affection | Passed locally | Body hit masks, click reactions, kiss approaches, belly invitations and gesture recovery |
| 7 · Edge behavior | Passed locally | Left, right and bottom peeking, spawn, corner sit, safe recovery and frequency controls |
| 8 · Content | Passed locally | Local reminders, animated cards and curated English facts |
| 9 · Adoption | Passed locally | First-run naming, persistent settings, native controls and recovery |
| 10 · Windows release | Mac and Windows CI passed. Laptop acceptance pending. | Reduced motion, sound cues, x64 ZIP with per-user installer, rollback and keep/remove uninstall |
| Android companion | Later | Separate touch experience after Windows acceptance |

### Decisions to preserve

- Windows laptop first. Android phone later. Her laptop is the only physical Windows test device available.
- English throughout. She chooses the cat’s name at first launch. Mallow and the art label Cloverpounce are working references.
- The first gift includes both kisses and belly rubs as well as local reminders and curated fun facts. The old plan delayed affection. The [updated plan](plan.md) moves it to Phase 6.
- No added personal messages, service accounts or online sync have been approved or built.

### Next three steps

1. **P10.2 close-out** — Download the `Mallow-win32-x64` artifact from Desktop run #3 and record the SHA-256 in its `.sha256` file here and in the Windows sheet.
2. **P10.3** — Check Smart App Control on her laptop. Copy the CI-tested `Mallow-win32-x64` ZIP by USB and run the laptop sections of the [Windows sheet](windows-checks.md), including the two-hour observation.
3. **Hand-over** — Remove test saves with the hand-over reset and record the build hash, OS and results.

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

## Phase 4 · Desktop movement · 20 December 2026

**Deliverable** — Mallow occasionally turns, walks horizontally along the display's usable bottom edge and rests at her destination. Settings includes Reset position and a walking status.

- [Run and land 1×](evidence/phase-4-run-1x.png) · [3× contact sheet](evidence/phase-4-run-3x.png) · [Art preview GIF](evidence/phase-4-run-preview.gif). The six-frame left and right running loops each take 480ms. The five-frame soft landing takes 400ms and returns to idle. The authored airborne frames have explicitly validated ground-relative rows and grounded transition boundaries. The master, idle, walk, turn and sleep sheet bytes match the original assets. The 24 clips reference 132 frames across 77 new cells and the three master cells.
- [Reset position in Settings](evidence/phase-4-settings.png). The corner choice persists in the existing versioned placement file. The primary display is selected at launch, and its ID stays active while available. Reset uses the saved corner on the active display. A missing display falls back to the primary display's preferred corner.

### Movement rules

| Rule | Implementation |
|---|---|
| Safe horizontal range | `src/core/movement/geometry.ts` uses desktop-independent work-area coordinates, 24 DIP padding when both sides fit, reduced symmetric horizontal padding in constrained areas, and the same bottom margin as corner placement. All endpoints are clamped. |
| Target and speed | `MotionController` moves up to 120 DIP at 40 DIP/s and reaches the clamped target exactly. Elapsed time is monotonic and capped at 250ms per step. |
| Autonomous selection | Standing rest and sleep priorities still apply. A walk has a 12% chance at an eligible evaluation and a 60-second cooldown after completion or cancellation. The scheduler chooses only available directions. |
| Native synchronization | The renderer completes `turn_left` or `turn_right` before requesting the matching walk. Main moves the window with one 25ms timer during travel, validating the active display and clamping every step. The sprite pivot stays fixed. |
| Interruption | Hide, suspend, preview, reset, corner change and display events cancel native motion. A revision rejects stale requests. Resume returns to a safe animation boundary. |
| Display recovery | A work-area change clamps the current location and adjusts the square surface if necessary. A removed active display resets placement on an available primary display. |

### Verification evidence

| Check | Evidence | Result |
|---|---|---|
| Phase 3 baseline | `npm run check` passed all 86 existing tests before Phase 4. Prior five-minute observation remains recorded above. | Pass |
| Final build | `npm run check` passed lint, TypeScript, Vite, 24-clip validation and 97 unit tests. | Pass |
| Core geometry and motion | Seven focused fixtures cover negative origins, work-area exclusions, tiny areas, 100/125/150% scale, both directions, exact target, delay cap, changed bounds and cancellation. | Pass |
| Scheduler | The original 30-minute seeded replay still passes. A second 10-minute seeded replay verifies movement selection, no overlapping primary behavior, rest, sleep priority and cooldown. | Pass |
| Native movement | [Trace](evidence/phase-4-movement.json) records left and right turns, 120-DIP real window movement, exact arrival, stable pivot and reset. Hiding an active autonomous walk stops it and showing resumes safely. | Pass on Mac |
| Recovery and security | Native smoke rejects invalid direction and stale revision, exercises preview/suspend/reset during an active motion, simulates work-area shrink/restoration and removal of the selected display. Preview stays in place. | Pass on Mac |
| Earlier live features | All 24 clips and frame references play, fixed pivot and debug preview work, hide suspends frames, needs progress after resume and persist on restart, tray and corner restoration and clean quit pass. | Pass on Mac |
| Physical OS input and Windows | Actual click-through/tray input, physical display disconnection, Windows scaling/taskbar and system suspend remain on the [Windows verification sheet](windows-checks.md). | Pending |

### Operational notes

`npm run dev` opens the new build. Automatic movement is deliberately quiet and short. Development previews play in place. The original sprite assets are intact, and no new dependencies or services were added. The coordinator delegated geometry/controller, artwork and scheduling to three independent workers, integrated the native adapter and renderer, and ran the complete check and smoke. Native smoke uses disposable profiles and cleans up its own app processes. The initial sandboxed launch failed because it lacked native access. The smoke was retried with desktop access, and its cleanup, turn observation and needs-progression waiting were made reliable.

**Ready for P5.1.** All Phase 4 tasks and its local test plan passed. The hardware-specific checks remain open for Windows release acceptance.

## Phase 5 · Cursor play · 20 December 2026

**Deliverable** — A nearby pointer can attract Mallow's attention while the user is idle. She looks toward it, focuses, crouches, wiggles her clover and pounces toward a safe nearby point. She reacts to a successful landing or a playful miss and returns to idle. Settings contains working Cursor play and Focus mode switches.

- [Cursor artwork 1×](evidence/phase-5-cursor-1x.png) · [3× contact sheet](evidence/phase-5-cursor-3x.png) · [Cursor play GIF](evidence/phase-5-cursor-preview.gif). Batch C adds all twelve clips in a separate `cursor.png` atlas. The 36 clips have 200 frame references and 102 unique new cells plus the three master cells. Cursor notice takes 500ms, directional tracks 450–480ms, focus 400ms, crouch 500ms, wiggle 1200ms, pounce 400ms and success/miss landings 600/1000ms. Airborne frames have explicit permitted rows and grounded safe boundaries. Existing master, idle, motion, sleep and run atlas bytes match their previous versions.
- [Settings](evidence/phase-5-settings.png). Cursor play starts enabled and focus mode starts disabled on a fresh profile. Both preferences are stored independently in versioned `userData/play-settings.json`. Invalid or unreadable preferences disable cursor observation until the user enables it.

### Behavior and privacy rules

| Rule | Implementation |
|---|---|
| Pointer proximity | `src/core/movement/cursor.ts` calculates the relative target from the fixed sprite pivot and the native work area in DIP. It recognizes pointers within 200 DIP on the active display. A direction with insufficient clearance can still produce a look-only reaction. |
| Pounce target | Maximum horizontal travel 160 DIP. A successful target leaves 32 DIP clearance when possible and at most 50 DIP horizontally. A seeded quarter of directional attempts intentionally undershoot at 60% of the target distance. |
| Activity and cooldown | Only awake standing idle starts a sequence, with the existing sleep/rest priorities. A 60-second cooldown follows each play sequence. Observation requests are limited to eligible standing/anticipation and 400ms intervals. |
| Idle gate | Main requires at least three seconds of OS inactivity before sampling or pouncing. The OS idle signal conservatively includes all user input. Recent activity interrupts a running pounce. |
| Animation and motion | `CursorPlaySequence` progresses notice, track, focus, crouch, wiggle and the directional pounce. Main revalidates the target at takeoff and moves the click-through window over approximately 380ms using the shared bounded controller. Landing waits for both animation completion and native motion feedback. A successful landing applies the needs event once. |
| Privacy and cancellation | Main reads a global pointer only for the current authorized sample, returns a bounded relative cue and stores no global pointer history. Focus, opt-out, hidden, suspend and preview block observation. Display change, focus or lost target cancel anticipation. Main owns all window movement. The pointer remains under normal OS control and no key hooks are installed. |

### Verification evidence

| Check | Evidence | Result |
|---|---|---|
| Phase 4 baseline | `npm run check` passed all 97 existing tests before Phase 5. | Pass |
| Final build | `npm run check` passed lint, TypeScript, Vite, 36-clip validation and 109 unit tests. | Pass |
| Targeting and sampling policy | Five pure tests cover coordinate conversion, scaling, bounds, same/cross-display cues, intentional hits/misses, recent activity and suppression. | Pass |
| Play sequence and scheduler | Four tests verify hit/miss animation order, one-shot launch/completion, interrupted and vertical cues, sleep/rest priority, cooldown and pause. Previous seeded behavior tests also pass. | Pass |
| Preferences | Two tests verify independent controls, local persistence, schema validation and fail-closed loading. Live restart restores both switches. | Pass |
| Native cursor play | [Trace](evidence/phase-5-cursor.json) records the full notice-to-landing sequences with a fixed synthetic pointer fed into the real Electron adapter. Native left hit traveled 98 DIP, right intentional miss traveled 59 DIP, both landed and returned to idle. Observation stopped for the cooldown. | Pass on Mac |
| Suppression | Native smoke counts actual adapter pointer reads. Recent activity, opt-out, focus, hide, simulated suspend and preview block reads. Focus during wiggle and simulated cross-display departure end anticipation without a pounce. | Pass on Mac |
| Earlier live features | All 36 clips play in the selector, the pivot is fixed, both native walks and all Phase 4 recovery paths pass, needs persist on restart and tray/quit behavior passes. | Pass on Mac |
| Physical OS input and Windows | Real pointer and typing behavior, Windows scaling/taskbar, physical suspend/display changes and the earlier physical click-through and tray checks remain on the [Windows verification sheet](windows-checks.md). | Pending |

### Operational notes

`npm run dev` opens the current pet. Leave the pointer nearby while the pet is awake and idle to see play, or choose an individual clip in the development selector. The three workers implemented batch C artwork, pure targeting and pure scheduling/sequence. The coordinator integrated native sampling and motion, the settings and persistence, and independently ran the entire build and native smoke using isolated profiles. The synthetic pointer test does not move the real OS pointer. No dependencies or paid services were added. The quiet-routine benchmark now disables cursor play in its isolated test profile to preserve the earlier measurement conditions.

**Ready for P6.1.** All Phase 5 tasks and its local test plan passed. Physical Windows acceptance remains open.

## Phase 6 · Clicks, kisses and belly rubs · 21 December 2026

**Deliverable** — A gentle body click produces a friendly response. Repeated clicking warns Mallow and eventually releases capture. A calm hover can invite a kiss with a short bounded approach, or a later belly invitation. She rolls onto her back, responds to strokes on the pale belly and safely rolls away after exit, timeout or overstimulation.

- [Click and kiss art 1×](evidence/phase-6-affection-1x.png) · [3× sheet](evidence/phase-6-affection-3x.png) · [Animation GIF](evidence/phase-6-affection-preview.gif). Batch D and all six kiss clips use `affection.png`.
- [Belly art 1×](evidence/phase-6-belly-1x.png) · [3× sheet](evidence/phase-6-belly-3x.png) · [Animation GIF](evidence/phase-6-belly-preview.gif). All nine belly clips use `belly.png`. The 55 total clips reference 335 frames, with 156 unique new cells plus the three master cells. Existing artwork remains byte-identical. All belly loop frames preserve the pale interactive rectangle at x36–45, y43–50 in the 64px cell. Visual review found incomplete roll poses in the initial artwork, which were repaired and covered by the new foreground-size validation.
- [Settings](evidence/phase-6-settings.png). Affection interactions defaults on. The existing play-settings record loads the new preference backward compatibly. Focus pauses all pointer play and affection. Cursor play off still allows direct intentional clicks and disables automatic hover invitations. Development-only buttons trigger either kiss direction and the belly invitation from Automatic routine.

### Interaction and native input rules

| Rule | Implementation |
|---|---|
| Body and padding | Build derives binary alpha hit masks directly from the validated frame atlas. Main validates the authorized renderer's current clip/frame and permitted hit mode. Pure `hit-regions.ts` shares sprite-cell conversion with the future touch adapter. Windows uses native opaque-run window shapes when available and uses dynamic gating for the development outline. The dynamic adapter uses forwarded local mouse motion and the native click-through switch. |
| Input release | `NativeHitGate` defaults to ignored input. A 50ms watchdog checks a dynamic capture only while active. Frame heartbeats renew a two-second lease and stale or invalid input fails through. Hide, focus, opt-out, preview, suspend, native movement, reset and quit release capture. The pet stays unfocusable. No global pointer coordinates are stored. |
| Clicks | The rolling window is three seconds. One or two clicks play notice and happy, three to five startle, and six or more warn. Nine clicks block capture for three seconds. Click needs events apply once to each accepted click and annoyance naturally decays. An eligible sleeping click uses startled wake. |
| Kiss | A steady local hover of 1.8 seconds can start a kiss. The shared invitation tracker alternates kiss and belly with a 45-second cooldown and reentry requirement. Directional motion is clamped to the active work area and limited to 64 DIP at 90 DIP/s. Notice, optional trot, prepare, heart contact and recover complete in order. The contact grants affection once. |
| Belly | Invite, side roll and back roll open the exposed rectangle. The window stays click-through during belly strokes. Valid movement of at least 6 DIP, spaced at least 180ms apart, progresses through light, happy and bliss after 1, 4 and 9 strokes, respectively. Fifteen strokes produce overstimulation and roll-away. Five seconds without valid activity or leaving mid-rub ends the invitation. Each accepted stroke applies the existing affection event. The purr reaction is animated, with sound work scheduled in Phase 10. |
| Behavior | Active affection suppresses other primary actions, establishes a rest and clears the nearby-cursor mood signal on completion or pause. Clicks during moving or incompatible poses pass through. The native movement controller remains the only owner of screen position. Cancellation invalidates old requests and restores a safe idle state. |

### Verification evidence

| Check | Evidence | Result |
|---|---|---|
| Phase 5 baseline | `npm run check` passed all 109 tests before Phase 6. | Pass |
| Build and art | `npm run check` passed lint, TypeScript, Vite, 55-clip validation and 125 unit tests. Deterministic alpha masks are generated at build time. Foreground-size regression and exposed belly region tests verify the corrected art. | Pass |
| Core interaction rules | Click tiers, cooldown, hover stability/reentry, kiss completion and cancellation, belly gesture thresholds, timeout, overstimulation, scheduler ownership and prior needs tests pass. | Pass |
| Input geometry and gate | Seven focused tests cover binary alpha, local scaling, belly classification, Windows native shape rectangles and outline fallback through fixtures, dynamic release, stationary mouse capture and lease expiration. | Pass |
| Native local click flow | The Mac smoke opens a disposable editor beneath the companion, sends local input to the renderer, checks the real native gate's ignored/captured transitions, confirms padding rejection, gentle and repeated reactions, recovery, unfocusable state and hide/focus release. | Pass with synthetic input |
| Native kiss flow | [Interaction trace](evidence/phase-6-affection.json) records natural calm hover left approach (26 DIP) and deterministic right approach (48 DIP), notice to recovery and interruption. | Pass on Mac |
| Native belly flow | The same trace records outside-region rejection, light/happy/bliss, overstimulation, leaving mid-rub, inactivity timeout, hide recovery and control release. | Pass on Mac |
| Prior phases | Complete native smoke plays every clip, verifies fixed pivot, needs restore, native walks, cursor hit/miss, display recovery, focus/opt-out and quit. | Pass on Mac |
| Physical click routing and Windows | Mac accessibility trust and synthetic OS event access checks both returned false. The native smoke uses synthetic local events and verifies the actual Electron gate, with physical cross-window click routing, Windows shape behavior, taskbar/scaling, actual suspend, tray click and target laptop acceptance open on the [Windows verification sheet](windows-checks.md). | Pending |

### Operational notes

`npm run dev` launches the current pet. Click the body, rest the pointer calmly over the awake sprite or use the three development affection buttons. `npm run smoke` exercises all prior and current flows. `node tests/smoke.mjs --affection-only` runs the focused interaction suite against the last build. The coordinator delegated click/kiss artwork, belly artwork, pure interaction scheduling and hit-mask input gate work, integrated the files, reviewed the artwork and independently ran verification. Test profiles and the editor are disposable. No user pointer was moved by the test fixture, and no new dependencies or paid services were added.

**Ready for P7.1.** Phase 6 implementation and local automated/native-adapter test plan passed. Physical input and Windows acceptance remain open and must be observed before release.


## Phase 7 · Desktop edge behavior · 22 December 2026

**Deliverable** — Left, right and bottom peeks, desktop entrances, retreat and corner rest. Mallow has a persistent Off, Occasional or Frequent setting and stops edge behavior in Focus mode.

- [Edge art 1×](evidence/phase-7-edges-1x.png) · [3× sheet](evidence/phase-7-edges-3x.png) · [Animated preview](evidence/phase-7-edges-preview.gif). Batch E adds 14 clips on `edges.png`. The manifest now has 69 clips, 485 frame references and 201 unique new cells plus the three master poses. Previous artwork is preserved. The validator permits intentional clipping only on the designated edge of the corresponding edge frame.
- The window remains fully inside its display work area. It sits flush with the selected boundary while the art simulates offscreen hiding. Natural left/right peeks are eligible within 48 DIP of the respective corner; the bottom edge is eligible along the usable horizontal range. Normal recovery uses the 24-DIP margin, shrunk for constrained displays.
- A peek runs hide, emergence, a 1.2-second hold, retreat, a 250ms hidden interval and a full spawn. At a corner, the pet returns to safe bounds and sits for 1.6 seconds. Startup and show entrances use the bottom spawn when the frequency permits. Off disables those automatic entrances. Occasional is the default for new and existing valid profiles, with a 120-second minimum autonomous cooldown; Frequent uses 60 seconds. Development-only explicit triggers support all three directions.
- Main owns display geometry and validates the edge, request kind, revision and optional one-time trigger. The native edge session releases input capture, blocks walking and cursor sampling, and has a 12-second recovery watchdog. Reset, hide, focus, frequency changes, suspend and display removal cancel active motion and restore safe bounds. If the selected display disappears, recovery uses the preferred corner on the available primary display. Edge behavior reads the companion position and screen work area. No other-window inspection or tracking is present.

### Verification

| Check | Evidence | Result |
|---|---|---|
| Phase 6 baseline | `npm run check` passed 125 tests before edge work. | Pass |
| Art and build | Manifest validation, source art review, lint, TypeScript, Vite and all 139 automated tests (`npm run check`). | Pass |
| Core behavior | Geometry tests cover constrained displays, negative origins, edge alignment and safe recovery. Clock-driven playback completes each authored hide/peek/retreat/spawn sequence. Scheduler tests cover priority, cooldown and opt-out. | Pass |
| Simulated main integration | `tests/edge-native-adapter.test.mjs` runs the compiled Electron main's real handlers against simulated windows and screen events. Checks all three flush bounds, recovery, stale and unauthorized requests, input release, no pointer observations, reset, focus, display removal and metrics change, frequency and watchdog recovery. | Pass, simulated |
| Native desktop smoke | `node tests/smoke.mjs --edge-only` passed on macOS after fixing a native inward window shift at the screen boundary. All three peeks, retreat, safe recovery, focus/reset, simulated display removal, show/startup entrances and frequency preferences passed. [Trace](evidence/phase-7-edges.json) · [Settings](evidence/phase-7-settings.png). `npm run smoke` also passed all 69 clips and prior-phase native regression. | Pass |
| Windows and physical input | Actual native interaction, Windows work-area behavior, physical suspend, click routing and laptop acceptance require a graphical session and target device evidence. | Pending |

The coordinator delegated edge artwork, geometry and preference work, and core scheduling to independent workers. Integrated the native session and renderer, reviewed artwork, and ran the automated checks. No new dependencies or external services were added.

**Phase 7 passed locally on macOS 15.8.3.** Native smoke initially detected an asynchronous 57-DIP inward shift after a flush left placement. The pet now enables Electron’s macOS larger-than-screen geometry option while main continues to bound all requested positions to the work area. Both the focused and prior-phase native smoke passed. Physical click routing, tray interaction and Windows hardware acceptance remain open.

## Phase 8 · Reminders and fun facts · 22 December 2026

**Deliverable** — A local editor for one-time and daily reminders and a small native card displayed beside Mallow. The cat holds a sign, waits, acknowledges Done, and recovers after Dismiss or Snooze. A separate fact preference enables short English content from the reviewed local library.

- [Content animation preview](evidence/phase-8-content-preview.gif) · [3× art](evidence/phase-8-content-3x.png). Batch G adds seven clips on `content.png`. The manifest contains 76 clips, 532 frame references, and 226 unique new cells plus the three master poses. The approved pivot, palette and master sprites are preserved.
- The editor supports up to 100 reminders, 100-character titles and 500-character optional notes. One-time dates and daily times use local wall time. Daily occurrence identity uses the local date. A missing spring-forward time advances through the gap, and a repeated fall-back hour is delivered once. Done and Dismiss consume the occurrence. Snooze retains the same occurrence ID and schedules five minutes later from the card. Actions and schedule edits are saved atomically before UI confirmation.
- The main process uses one next-due timer with a maximum 60-second recheck for wall-clock or time-zone changes. On restart or resume, overdue occurrences coalesce into one quiet prompt. Other missed occurrences are recorded as dismissed and their future daily schedules resume. If the app exits with an unacted card, it can retry that occurrence quietly once on restart. A hidden reminder can use a silent native notification with generic text. Focus mode defers reminders and suppresses facts.
- Facts default to enabled, three per local day and 30-minute spacing, with no repeats within seven days. The local [fact library](../assets/content/facts.json) has 12 reviewed facts across animals, nature, science and space with source names and URLs. Category, cap, off switch and bounded history persist. Facts wait for at least 10 seconds of OS inactivity, yield to reminders, and close after 30 seconds if unattended. Fact history and settings are versioned and backed up.
- Reminders, facts and card actions are validated in the main process. The isolated local React cards render text literally and use a strict CSP. The card appears without requesting focus and hides on action. Content pauses competing pet actions and releases body capture. Logs contain generic failure messages. Personal reminder titles or notes are excluded from native notifications; no runtime network requests or services were added.

### Verification

| Check | Evidence | Result |
|---|---|---|
| Phase 7 baseline | `npm run check` passed 139 tests; focused native edge and prior-phase full smoke passed. | Pass |
| Build and art | Validated 76 clips. Inspected authored content poses and preview. `npm run check` passed lint, TypeScript, Vite and all 152 automated tests. | Pass |
| Reminder clock and storage | Fake time validates one-time delivery, snooze, restart retry, quiet coalescing, invalid input, daily recurrence, local time-zone change and both DST transitions. | Pass |
| Fact rules and storage | Tests cover the reviewed library schema, initial delay, category filter, focus, activity, reminder priority, off switch, cap across local midnight, one-fact library, malformed data and restart. | Pass |
| Card reactions | Player tests traverse presentation into wait loops, every action into idle and reject invalid card/action combinations. | Pass |
| Native content | Focused `node tests/smoke.mjs --content-only` and the expanded content test in `npm run smoke` passed editor, literal text, native cards, snooze, Done, Dismiss, synthetic suspend/resume, focus and recent input suppression, reminder priority, category filter, fact opt-out and restart. [Trace](evidence/phase-8-content.json) · [Reminder](evidence/phase-8-reminder.png) · [Fact](evidence/phase-8-fact.png) · [Settings](evidence/phase-8-settings.png). | Pass |
| Full regression | `npm run smoke` exited 0 on macOS 15.8.3, playing every frame of 76 clips and exercising prior native movement, cursor play, affection, edge peeks, content, settings and restart. | Pass |
| Windows and physical input | Actual hardware suspend, desktop click routing, tray, native notification display and keyboard focus with external apps remain to be observed. | Pending |

The coordinator split the reminder domain and persistence, content artwork, and fact library/selection into independent jobs. It integrated the settings editor, main-process delivery and card renderer, reviewed sources and art, added integration checks and reran the local build and desktop tests.

**Ready for P9.1.** All Phase 8 local requirements passed. Reminder saves preserve damaged files and use atomic replacement; a last-good reminder recovery policy and cross-version migration remain part of P9.3. Physical input, notification delivery, Windows CI and laptop acceptance remain open.

## Phase 9 · Adoption, settings and recovery · 22 December 2026

**Deliverable** — A fresh profile offers English naming in Settings. The recipient can rename the pet at any time. The name is trimmed, limited to 32 graphemes, and used in Settings, tray and content cards as literal text. The internal product identity, file paths and operation IDs stay stable.

- The settings schema holds name, 2×/3×/4× size, preferred monitor/corner, always-on-top, visibility, pause, cursor play, pounce, click interactions, edge frequency, focus, reminders, mute, volume and launch at login. Facts retain their independent content preferences. Default scale is 3×, sound muted at 50%, login off and the adoption name unset. A user-triggered chime previews volume in Settings; regular sound tuning and device audibility are P10.1.
- Main owns `settings.json`, migration from earlier placement and play-preference files, bounded validation, atomic writes and a previous-valid backup. Damaged files are archived before replacement. If neither canonical copy is valid, conservative settings disable direct interactions, peeks and reminders. Needs and fact state restore a good backup; reminder backup recovery preserves the latest committed occurrence actions and avoids resurrection of deleted entries.
- The sprite layout is shared by the renderer, native hit masks, cursor pivot and edge offsets. The chosen scale is clamped to the available work area. Preferred monitor removal safely falls back to primary, and reattachment restores the preferred display. Pause resets a clipped or airborne pose to visible idle, blocks native movement, pointer sampling and content, and survives restart.
- Tray controls include show/hide, pause/resume, Focus, Reset position, Settings and Quit. The Focus accelerator is registered when available and released on exit. The app writes a Windows login item only on explicit opt-in in a packaged Windows build. The login adapter verifies the operating-system state and rolls back if saving fails. There is no registry write in development smoke. [Electron login-item reference](https://www.electronjs.org/docs/latest/api/app#appsetloginitemsettingssettings-macos-windows) · [Global shortcut reference](https://www.electronjs.org/docs/latest/api/global-shortcut).
- Uninstall choice behavior is implemented as a bounded profile cleanup helper. Keep leaves test data intact. Remove deletes recognized app-owned data, backups, invalid archives and temp saves from the supplied directory, preserving unknown files, symlinks and the directory itself. The actual installer integration and physical Windows acceptance remain in P10.2–P10.3.

### Verification

| Check | Evidence | Result |
|---|---|---|
| Phase 8 baseline | Fresh `npm run check` passed 152 automated tests, and Phase 8 full smoke evidence was present. | Pass |
| Automated checks | `npm run check` passed lint, TypeScript, Vite, 76 atlas clips and 162 tests. | Pass |
| Name and migration | Grapheme/Unicode/markup validation, malformed input, original legacy bytes, interrupted temp writes, canonical restore, corrupt-file archival and conservative fallback. | Pass |
| Geometry and settings | 2×/3×/4× pivots, hit masks, constrained/negative-origin displays, preferred display simulated removal/return, pause, pounce opt-out, Focus callback, login adapter rollback and cleanup policy. | Pass |
| Native adoption | `node tests/smoke.mjs --adoption-only` passed fresh name offer, blank/long rejection, markup-like name, card attribution, rename, native 2× and 4× sizing, pause, topmost, volume sample control, reminder opt-out, tray, restart and corrupt-settings recovery. [Trace](evidence/phase-9-adoption.json) · [Adoption UI](evidence/phase-9-adoption.png) · [Named UI](evidence/phase-9-named.png) · [Controls](evidence/phase-9-settings.png) · [Card](evidence/phase-9-personalized-card.png). | Pass |
| Full native regression | The initial full smoke caught a work-area shrink regression caused by stale primary-display geometry. Main now resolves the selected ID against the latest display list. The automated adapter covers stale geometry. The corrected `npm run smoke` exited 0 on macOS 15.8.3, playing all 76 clips and passing every earlier native interaction plus expanded adoption and content. | Pass |
| Packaged Windows | Actual login item, uninstall, device scaling, audio, physical input and keyboard shortcut behavior on target hardware. | Pending |

The orchestrator delegated settings persistence and recovery, scale geometry, and renderer settings controls independently. Integrated main/IPC, tray, native pause and playback, login adapter, reviewed the UI and ran the test suites personally.

**Ready for P10.1.** All Phase 9 local implementation and verification gates passed. The 162-test automated suite and full 76-clip native smoke passed. Actual login registration and uninstall require the packaged Windows app. Complete physical input, audio and device validation before gift delivery.

## Phase 10 · Windows release candidate · 22–23 December 2026

**Status** — The x64 release candidate is built and verified locally. The two-hour resource run passed on the Mac (idle CPU 0.29% mean, memory flat). The Windows CI workflow is written but has not run, and the laptop acceptance has not started. The release gate stays closed until both pass.

### Decisions · 23 December 2026

- **Target architecture: Windows x64.** Confirmed by Sadra. Only the x64 package is built.
- **Signing: unsigned, with the cat icon.** Sadra first chose to keep Electron’s signature. Inspection then showed the official Electron 45.8.2 Windows binaries carry no Authenticode signature. Only Microsoft’s `d3dcompiler_47.dll` is signed. Stamping the icon therefore loses nothing, so the approved icon stays. A real signature needs a code-signing certificate. Without one, SmartScreen may warn about downloaded copies, and Smart App Control blocks the app if it is on. The laptop sheet checks Smart App Control first and copies the ZIP by USB.
- **Windows verification route: private GitHub repository with Windows CI.** Sadra will create the repository and push. The workflow tests the exact ZIP that goes on the laptop.
- **Git: Sadra commits.** No co-author lines.

### Implementation

- Reduced motion is a persistent opt-in preference migrated from the earlier canonical v1 settings. It cancels native movement and returns safely from a clipped or airborne pose. Autonomous walking, pounces, pointer observation, edge peeks and automatic affection invitations are suppressed. Quiet stationary idle and sleep remain, direct clicks can affect needs without abrupt reaction clips, and reminder/fact cards remain usable without pet presentation animation.
- Five original synthesized short audio cues accompany selected action transitions, with an eight-second minimum cooldown, bounded gain and immediate cancellation on mute, zero volume, hide, pause, suspend, focus, reduced motion or preview. Default sound remains muted. The waveforms are authored procedurally at 24 kHz with smooth tapering, peak below 0.1 full scale and no sampled recordings, external services or third-party audio rights. Each cue’s audio context closes when the cue ends or is cancelled.
- Packaged windows disable DevTools and development-only handlers. All 28 packaged IPC handlers rejected forged window, frame and URL in a test adapter, and malformed names/settings were rejected. A clean build removes only generated core, desktop and renderer trees. The package staging allowlist rejects private fixture JSON/keys, omits the development clip index, preserves Electron licenses and generates production dependency license notices. Pinned packaging-only `resedit@3.1.1` places the approved 16px/64px art in the executable. The runtime input is verified against the official SHA-256 manifest. [Official Electron release](https://github.com/electron/electron/releases/tag/v45.8.2) · [Resource editor](https://github.com/jet2jet/resedit-js).
- The per-user installer (`Mallow.ps1` in the ZIP) verifies every manifest-listed file hash before moving or removing anything. It keeps one previous version for rollback with a profile checkpoint, offers keep/remove data on uninstall, removes the login entry only when it exactly matches, and preserves unrelated files. On 23 December it gained optional `-Data`, `-Saves` and `-NoPause` answers for automation, a readable result that waits for Enter, exit codes, and automatic replacement of an older retained version on a second update. A failed move now restores the old version only when that run moved it.
- `tests/packaged-smoke.mjs` drives a packaged build on an isolated profile. `.github/workflows/desktop.yml` now has three jobs: Windows development check and smoke, an Ubuntu x64 package build, and a Windows job that installs, smoke-tests, updates, rolls back and uninstalls that exact ZIP.

### Verification

| Check | Evidence | Result |
|---|---|---|
| Automated checks | `npm run check` passed lint, build, 76 atlas clips and 172 tests, including reduced-motion migration, cue behavior, package integrity/ICO fixtures and packaged IPC. Rerun after the two-hour run on 23 December: lint, build and 172/172 tests pass, the rebuilt `dist` matches the measured fingerprint `bfd08b3…`, and `npm run smoke` exits 0 with all 21 suites passing. | Pass |
| Full desktop regression | `npm run smoke` on macOS 15 exited 0 on 23 December: all 76 clips, movement, cursor play, affection, edges, content, adoption and release (reduced motion, audible output, mute). This closes the regression row left pending on 22 December. | Pass on Mac |
| Focused release smoke | Reduced-motion interruption, native movement and cursor suppression, reminder accessibility, setting persistence and audible output/mute. [Trace](evidence/phase-10-release-smoke.json) · [Settings](evidence/phase-10-reduced-motion.png). | Pass on Mac |
| Two-hour resource run | `npm run measure:release` on macOS 15.8 (x64) ran for 7,200 s on build `bfd08b3…`, taking 240 samples 30 s apart. Settings: 3× scale, muted, cursor play and content off, with 18 controlled kiss, belly and edge bursts. Idle CPU averaged 0.29% (peak 0.92%) and never exceeded 3%. Active samples averaged 0.41% (peak 0.92%). Memory (working set) peaked at 337 MiB in the first 15 minutes, settled at 276–304 MiB and ended at 301 MiB, so it did not grow continuously. Synthetic suspend/resume at 900 s and 6,900 s kept paused frames stable and resumed within 3 ms. Idle sample responses stayed under 56 ms. The 18 interactions started their reaction clip within 55–1,180 ms, which includes waiting for the current clip to finish. The run played 38 clips and 27 walks with the pivot unchanged. A first attempt stopped at 840 s because the pet was quit by hand. The harness now records the app's exit and no longer hides that cause. [Trace](evidence/phase-10-resources.json). | Pass on Mac |
| Dependency audit | `npm audit` on 23 December: 0 advisories across 188 packages (16 production). [Audit result](evidence/phase-10-dependency-audit.json). | Pass |
| Package contents | `npm run package:windows -- x64 …` from the checksum-verified official runtime (`9955892…be3b3`). 148 entries: Electron runtime and licenses, compiled app, renderer assets, icon, notices, installer and instructions. No source maps, tests, fixtures, keys, evidence or development clip index. Only `file:` URLs are loaded. Local build `release/Mallow-0.1.0-win32-x64.zip`, SHA-256 `d441ca14b4b09e71e0ccfe776eb696facbc323d2c81d4e9e23f0c45fd83db071`. The CI artifact will have its own hash because ZIP timestamps differ. Use the CI hash for the laptop. | Pass |
| Packaged app (macOS packaged-like) | `node tests/packaged-smoke.mjs` against an Electron.app renamed to Mallow with the staged app: packaged mode, isolated profile, no dev bridge, DevTools refused, naming, tray quit with exit 0, relaunch restores the name, 20 local `file:` requests and zero network requests from any session. Ran twice ([trace](evidence/phase-10-packaged-smoke-mac.json)). The first version of the test raced the initial page load. It now reloads Settings after attaching listeners and adds a main-process network guard. | Pass on Mac |
| Installer logic | `tests/windows-installer.test.ps1` under PowerShell 7.4.6 on macOS: 11 of 12 scenarios pass. They cover fresh install, refused tampered and unexpected source files, update with checkpoint, a third install replacing the older previous, rollback with restore and keep, an unknown file blocking uninstall, uninstall keep and remove, and a refused linked path. The registry scenario runs only on Windows. With the hash check deliberately disabled, scenario 2 failed, so the harness detects real defects. The real ZIP also installed (130 hash-verified files), updated, rolled back and uninstalled. Windows PowerShell 5.1 runs in CI. | Pass on Mac |
| Windows CI | Workflow written. No hosted run yet. | Pending |
| Windows laptop | Install, SmartScreen/Smart App Control, offline start, click routing, tray, sound, real login, sleep, scaling and two-hour observation. | Pending |

### Remaining

| Item | Severity | Required action | Owner |
|---|---|---|---|
| No Windows run of any kind yet | High | Push to the private repository and get all three Desktop jobs green | Sadra pushes; next session fixes failures |
| Unsigned executable | Medium | Check Smart App Control on the laptop first. If it is on, decide about a code-signing certificate | Sadra |
| Physical acceptance | High | Laptop sections of the [Windows sheet](windows-checks.md), then the hand-over reset | Sadra on her laptop |
| Uninstall with remove leaves empty owned backup folders and the installer script in `%LOCALAPPDATA%\Mallow-Gift` | Low | Harmless; reinstall reuses the folder. Remove it by hand if wanted | Later |

### Windows CI follow-up · 24 December 2026

| Check | Evidence | Result |
|---|---|---|
| Windows development build | `npm run check` passed. `npm run smoke` played all 76 clips and passed foundation, movement and cursor play. The affection test took the dynamic input branch before the native shape was applied. Its timeout showed the populated Windows shape and disabled ignore flag. The test now waits for either valid padding state and checks that the body point is inside the native shape when active. [Development job](https://github.com/Sadra-Hekmat/Setare-pet/actions/runs/51292669823/job/158447607413) | Failed on first run. Passed in runs #2 and #3. |
| Windows x64 package | Both package jobs passed. Windows confirmed version 0.1.0.0, `NotSigned`, 12/12 installer scenarios, 8/8 packaged smoke groups and real package update, rollback and uninstall. The tested ZIP SHA-256 was `005923572b64f924d908028e53e6134fd5fc5b91a283d4a05a48dac6641e5fd5`. [Windows packaging job](https://github.com/Sadra-Hekmat/Setare-pet/actions/runs/51292669823/job/158448300012) | Passed. Gift candidate still requires private CI. |
| Mac regression | `npm run check` passed all 172 tests. Full `npm run smoke` passed on the starting candidate. All eight hit-region tests passed on rerun. `node tests/smoke.mjs --affection-only` passed the revised input check, kisses, belly rubs and the edge regression. | Passed on Mac. |
| Repository visibility | GitHub reported `Sadra-Hekmat/Setare-pet` as public on 24 December. Run #2 correctly stopped at the private-repository guard while its verify job passed. Sadra made the repository private on 27 December. | Private. |
| Laptop checklist | First fact eligibility is 30 minutes on a fresh profile. The checklist places fact observation in the two-hour run and gives the rollback and uninstall commands for the packaged app. [Windows checks](windows-checks.md) | Laptop test pending. |
| Private rerun | Repository made private on 27 December. Desktop run #3 (manual dispatch, `main` at `612cf34`) passed verify, package and windows-package in 6 min 8 s. The two earlier red runs stay in the history and are superseded. | Pass |

**Next task: record the run #3 ZIP hash, then P10.3 on her laptop.**
