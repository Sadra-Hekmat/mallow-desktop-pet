# Development Plan: Mallow

## 1. Project Overview & Current State

Build an English desktop cat for one person. She names it on first launch. Deliver a private Windows app with cursor play, kisses, belly rubs, reminders and curated fun facts. Android is the next target after Windows acceptance. Website, cloud sync, arbitrary window tracking, a second desktop OS release and personal messages are outside this release.

**Start here.** Read [the latest report](development_report.md) for what actually ran. Use [DEV.md](../DEV.md) for commands. This plan overrides [v1](../plan-v1.md) on scheduling and scope. Keep its useful design detail. Phase 0 passed locally. Phase 1 has approved master artwork, tray controls and restored corner placement on macOS. Phase 2 established the clock-driven player and development clip preview. Phase 3 added needs-driven naps, autonomous idle behavior and versioned needs persistence. Phase 4 introduced bounded native walks, corner reset and display-change recovery. Phase 5 added gated cursor awareness, wiggle, hit/miss pounces and persistent play/focus controls. Phase 6 extends the player to 55 clips and adds precise body input, kiss approaches, belly-rub invitations and independent affection preferences. Phase 7 extends the player to 69 clips and adds simulated desktop edge peeks, safe recovery and persistent frequency controls. Phase 7 native desktop smoke and prior-phase regression passed on macOS. Phase 8 adds offline reminder scheduling, snooze and completion, curated facts and animated native cards, bringing the player to 76 clips. Phase 8 local tests and full native regression passed. Phase 9 adds first-launch naming and renamed UI, tray and cards, persistent companion settings, selectable scale and monitor, pause, opt-in Windows login, and validated local-save recovery. Phase 9 passed local automated and native regression checks. Phase 10 has a locally verified x64 release candidate. The first GitHub run passed both package jobs and failed the Windows development smoke. After the repository was made private, run #3 passed all three jobs on 27 December. Physical input checks remain pending. Windows CI and the physical laptop are separate checks. Only her laptop is available for physical Windows testing.

**How to execute.** Pick the next ID in the report. Work on one unchecked task at a time in order within its phase. Read the indicated source sections. Run the relevant test plus `npm run check` and `npm run smoke` for desktop changes. Add missing automated cases with the feature. Mark a task only when it works. Stop at failed checks or missing owner decisions, record evidence, then fix or ask. Report what changed, what passed, what remains and one next ID. S means one small change. M means a focused session with tests.

**Milestones.** Phases 0–1 deliver the first static pet and the v1 Sprint 1 controls. Phase 2 starts animation only after Sadra approves the master sprite. Phase 3 adds autonomous behavior. Phases 4–7 make it move and interact. Phases 8–9 complete content and adoption. Phase 10 is the gift release. V1 effort estimates exclude the expanded affection work and animation production.

## 2. Architecture & Scalability Principles

- Keep one npm project. Electron in `src/desktop` owns OS work. React settings and Pixi in `src/renderer` consume narrow, typed messages. Add pure TypeScript `src/core` for behavior and geometry, with injected time and randomness. No Electron, DOM or file imports in core. Android can reuse its rules and assets through a touch adapter.
- Use [character design](design/full-character-spec-v1-Mallow.md) §§3–7 and 29 for appearance. Use [state list](design/animation-state-list-v1-Mallow.md) §§21–23 for transitions. Use v1 §12 batches A–G for sprite production plus Phase 6 affection. Screen edges are in scope. Real window geometry is deferred. Do not treat every reference pose as a release requirement.
- Canonical IDs use `snake_case`. Commands and events must map to existing clips or explicit nonvisual actions. Keep original pixel coordinates, sprite pivots and desktop device-independent pixels distinct. Add atlas validation before animation work.
- Store versioned local JSON under Electron userData. One main-process writer validates, writes a temporary file then replaces the prior file. Preserve the last good copy. No hosted services. Use capped queues, idle timers and local content.

## 3. Security Principles

- A01/A05. Only local packaged pages, no Node in renderers, sandbox and isolate them. Deny navigation, new windows and permissions by default. Allow IPC only from its intended top-level page. Validate types, sizes and allowed values before acting.
- A03/A09. Treat names, facts and reminders as plain text. Never log text, screen contents, keys or cursor trails. No telemetry. No need for accounts or app secrets.
- A06/A08. Pin dependencies with the lockfile. Review changes and run `npm audit` before packaging. Keep credentials and signing files outside Git. Record checks per platform. Never publish or contact the recipient as part of a build.

## 4. Phases

### Phase 0: Desktop foundation

**Goal** — Make the smallest local app that can host Mallow.

**MVP definition** — Settings opens alongside an empty, transparent pet window.

**Test plan** — Run `npm ci`, `npm run check`, then `npm run smoke`. Expect two visible windows, one canvas, outline on/off and exit code 0. Check the screenshot in `dist/`. Record the OS.

**Tasks**

- [x] (S) **P0.1** Preserve original art and specs in Git. Ignore local secrets, generated files and dependencies. Put the reference PNGs under `assets/source/references` and specs under `docs/design`.
- [x] (M) **P0.2** Build two local Vite entries and strict TypeScript Electron main and preload scripts. Open an unfocusable click-through surface and separate settings. Close both on quit.
- [x] (M) **P0.3** Mount an idle transparent Pixi canvas. Wire the React outline switch and Quit to validated IPC. Log lifecycle events only.
- [x] (S) **P0.4** Configure lint, format, unit tests, Playwright Electron smoke and a Windows CI workflow. Document local runs separately from remote results.

**Scalability notes** — One build serves both windows. Keep preview diagnostics separate from future pet behavior.

**Security checklist**

- [x] (S) A01/A05. Verify sender checks, boolean rejection, sandbox, no renderer Node and no settings bridge on the pet.

**Definition of Done**

- [x] (S) Verify each P0 task and the security check.
- [x] (S) Pass the Phase 0 test plan locally and record pending Windows validation.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 1: Approved art and static pet

**Goal** — Complete v1 Sprint 1 with the first real sprite.

**MVP definition** — A sharp 3× pet can move to either lower corner and survive restart.

**Test plan** — Confirm a transparent, frameless window stays above an editor and passes background clicks through. Inspect the native and 3× sprite on checkerboard, light and dark. Run `node tools/validate-atlas.mjs assets/atlases/master.json` and expect exit 0. Move to each corner, restart after each move and verify restore. Hide, show and quit from the tray. Record idle CPU and memory over five minutes.

**Tasks**

- [x] (S) **P1.1** Create a proposed transparent 64×64 neutral front PNG under `assets/sprites` from the references. Supply native and nearest-neighbor 3× proofs. Check ears, clovers, stripes and bud against character §3. Stop for Sadra’s approval.
  - Sadra approved the exact PNG on 20 December 2026. See [master details](../assets/sprites/master.md) and [directional proof](evidence/phase-1-directional-3x.png).
- [x] (S) **P1.2** Record approval, palette, pixel pivot and ground line in `assets/sprites/master.md`. Export matching left and right PNGs. Check stripe order and highlight direction.
- [x] (M) **P1.3** Create the atlas described below. Build `tools/validate-atlas.mjs` per v1 §§12–13. Check transparent edges, grid, dimensions, unique IDs, pivots and bounds with invalid fixtures. Load the validated front in Pixi at 3× nearest filtering. Add debug anchor and body bounds.
- [x] (M) **P1.4** Add tray Show, Hide, Settings and Quit in Electron. Add two settings buttons for lower corners. Save a validated corner and safely restore it within the current work area. Update smoke for the new close behavior.

**P1.3 atlas contract** — Place front, left and right in that order on a 192×64 transparent `assets/atlases/master.png`. Write `master.json` beside it with fields `version: 1`, `image: "master.png"`, `cell: 64` and a `frames` array. Each record contains `id` (idle_stand_front, idle_stand_left or idle_stand_right), integer `x` (0, 64 or 128), `y` (0), `pivot` ([32,59] in cell pixels from top left) and `baseline` (58). Require unique cells and IDs. Test fixtures must include one good sheet and failures for duplicates, missing poses, out-of-bounds pivots, unexpected image paths, partial edge alpha and drift from the approved ground row. Phase 2 clips reference these IDs. Convert pivots to normalized anchors at render time only.

**Scalability notes** — Reuse an immutable master and one placement helper. Keep static rendering asleep until changed.

**Security checklist**

- [x] (S) A08. Reject unknown atlas paths and malformed positions. Fall back to the primary work area.

**Definition of Done**

- [x] (S) Verify each P1 task and the security check.
- [ ] (S) Pass the full Phase 1 test plan. Local automated checks passed. Native click-through and physical tray menu interaction remain unverified because computer-use permission is unavailable. Keep this item open until observed. This does not block development of the animation player.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 2: Animation player

**Goal** — Make timing and transitions independently testable.

**MVP definition** — A debug selector can play each completed clip. The idle demo runs five minutes.

**Test plan** — Use a fake clock for loop, interrupt, finish-once and missing-ID tests. Select every clip. Leave the idle preview for five minutes and check it returns to neutral with no moving baseline.

**Tasks**

- [x] (S) **P2.1a** Establish the clip manifest below and the validator in `tools/validate-clips.mjs`, plus bad-fixture tests. Keep `master.json` immutable. Add the clip check to the build. Start with the one-frame clip `idle_stand` referencing the accepted frame `idle_stand_front`.
- [x] (M) **P2.1b** Draw `idle_stand` and `idle_breathe` (four shared frames, 1600ms loops) and `idle_blink` (5 frames, 250ms one-shot). Reuse the master for open eyes, ground row 58 and pivot (32,59); draw the half-closed and closed eyes. Preview at 1× and 3×. Use the existing palette and no interpolation.
- [x] (M) **P2.1c** Draw the left and right ear twitch (4 frames each, 320ms), tail flick (5 frames, 600ms) and clover sway (6 frames, 1200ms) as one-shot clips. The first and last poses must match the neutral standing master. Validate the artwork and timings.
- [x] (M) **P2.1d** Draw seated idle (4 frames, 1800ms loop), stand-to-sit and sit-to-stand (6 frames, 660ms each) and look around (8 frames, 1600ms). Start/end at the correct posture, keep ground contact and fix the pivot throughout.
- [x] (M) **P2.1e** Draw 6–8 frames each for walk left/right (800ms loop) and 4–6 frames each for turn left/right (400ms one-shot) using the side masters. Preserve lighting and stripe order. The preview walks in place. Actual native movement comes in P4.
- [x] (M) **P2.2a** Implement a pure TypeScript clip registry and player in `src/core/animation`. Inject monotonic milliseconds into `advance(nowMs)`, yield the active frame ID, support loop wrap, one-shot completion exactly once, delayed ticks and missing-ID rejection. Create unit tests with direct fake-time advances.
- [x] (M) **P2.2b** Implement interruptions only on safe frame boundaries. Keep one pending request, with the latest replacing an older one, including an exact safe-boundary tie. Reject invalid external requests without changing the valid state and fall back to idle_stand for an unexpected internal clip ID. Test before/at/after a safe boundary, completion when a delayed tick crosses several frames, and pause/resume without a catch-up burst.
- [x] (S) **P2.3a** Load validated animation textures once in the Pixi renderer. Swap frames from the player, keep the same pivot, render only when needed. Add a development-only clip selector in Settings through a narrow, validated IPC channel. Remove the selector and debug commands from packaged release builds.
- [x] (M) **P2.3b** Implement a deterministic development idle preview alternating breathing, blink, ear twitch and clover sway, returning to stand. Keep autonomous needs and moods for P3. Update smoke to select each available clip and verify frame transitions. Observe the preview for five minutes and capture CPU/memory, screenshot evidence and any baseline drift.

**P2 clip contract** — Write `assets/atlases/clips.json` containing `version: 1`, `cell: 64`, `pivot: [32,59]`, a `frames` array and a `clips` array. The master IDs are reserved and loaded unchanged from master.json. Every new frame record has unique `id` (clip_name_00, clip_name_01, etc.), `image` (idle.png or motion.png next to clips.json), integer `x`/`y` on the 64px grid. The sheets use binary-alpha RGBA PNGs with widths/heights divisible by 64 and transparent padding inside each cell. New standing, sitting and walking frames retain a paw or body contact on ground row 58, and every frame shares the master pivot. A clip record has `id`, `loop` (boolean), `frames` (nonempty array of {id, durationMs}), `safeAfter` (zero-based frame indices safe to interrupt), and `next` (clip ID or null). Durations are integer 16–5000ms, total clip length <= 15000ms. Validate all references, unique IDs, grid bounds, nonempty alpha, palette and safe indices. Completed one-shots may transition via next, otherwise hold last frame until the caller requests a valid clip. Use the durations from the manifest, not per-frame counters. Never synthesize missing art. Preserve the existing master validator.

**Scalability notes** — Cache textures once. Share the player between preview and autonomous behavior. The debug preview uses frame-deadline timers rather than a continuous render loop. The atlas generator deduplicates identical artwork, so 82 frame references use 44 new cells and the three immutable master poses.

**Security checklist**

- [x] (S) A05/A08. Reject unbounded timings and out-of-range frames. Guard debug controls and IPC in packaged builds.

**Definition of Done**

- [x] (S) Verify each P2 task and the security check.
- [x] (S) Pass the Phase 2 test plan locally. See the [five-minute evidence](evidence/phase-2-idle.json) and final smoke results in the report.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 3: Autonomous behavior

**Goal** — Give the cat a varied routine with quiet periods.

**MVP definition** — Idle, sit, look, sleep and gentle wake run without manual triggers.

**Test plan** — Replay a seeded 30-minute schedule twice. Expect identical events, cooldowns, no overlapping primary states and successful wake after sleep. Observe five minutes of real idle.

**Tasks**

- [x] (S) **P3.1a** Implement a pure TypeScript needs model in `src/core/behavior/needs.ts` per v1 §9, with bounded values 0–100, default needs, deterministic 1-second updates and mood hysteresis. Accept elapsed time and typed events as inputs. Cover clamping, sleep recovery, reproducible updates and invalid saved values. Do not query Electron, DOM, mouse or files.
- [x] (M) **P3.1b** Implement seeded behavior selection and cooldowns in `src/core/behavior/scheduler.ts` per v1 §§8–10. Define the standing, seated, transition, sleeping, waking and hidden primary states with priorities, required clip IDs and safe transition rules. Select optional actions only at scheduled evaluation times. Test a 30-minute fake-clock replay with two identical seeds, no overlapping primary states and no unbounded backlog on resume.
- [x] (M) **P3.2a** Draw and export batch F of v1 §12 (sleepy_yawn, sleep_prepare, sleep_curl, sleep_breathe, wake_gentle, wake_startled). Use the master palette, binary alpha, fixed pivot and row 58 contact. Extend the clip packer, validator and Pixi sheet registry to a specifically allowed sleep.png. Verify sleep begins from the appropriate seated/standing pose and wake returns correctly. Add 1×/3× proofs.
- [x] (M) **P3.2b** Replace the development-only fixed idle sequence with the shared scheduler in the pet runtime. Consume player completion events exactly once. Route hide/show and sleep/resume through the scheduler and animation player, pausing timers while hidden and avoiding catch-up. Keep development clip selection for isolated playback. Verify autonomous sitting, looking, sleep and wake on a seeded fast-clock scenario and a five-minute real idle observation.
- [x] (M) **P3.2c** Persist needs with versioned local JSON under userData through a main-process-only writer. Validate every field, clamp valid finite values and fall back safely for malformed schemas without overwriting the failed file. Keep a last good copy, test interrupted write and restart, and do not store cursor or private activity history.

**Integration contract** — The pure core takes monotonic timestamps and typed events; it returns one current behavior and optional requested clip ID. The renderer owns the animation player and sends its completed clip IDs to the behavior core. Use the existing safe frame boundaries instead of overriding textures. The main process owns OS sleep/resume and local save events. The default routine must be quiet, with several seconds of rest between optional actions and sleepiness-driven naps. Document initial needs, rates, thresholds and cooldowns in the implementation tests.

**Scalability notes** — One scheduler per pet. Evaluate at most once per second, cap delayed needs updates at five seconds, pause while hidden/manual preview/suspended and rebase the animation clock after resume. Main caches snapshots and writes only when changed every 30 seconds or at hide/suspend/quit.

**Security checklist**

- [x] (S) A08. Reject corrupt saves, preserve a backup and never replay an unlimited backlog.

**Definition of Done**

- [x] (S) Verify each P3 task and the security check.
- [x] (S) Pass the Phase 3 test plan locally. See [autonomous observation](evidence/phase-3-idle.json) and replay evidence in the report.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 4: Desktop movement

**Goal** — Walk along usable screen edges without getting lost.

**MVP definition** — The pet walks, turns and rests inside the active display.

**Test plan** — Test left and right turns, small work areas, negative monitor origins, 100/125/150% scale fixtures and removal of the selected display. Verify reset returns the pet to a visible corner.

**Tasks**

- [x] (S) **P4.1a** Implement pure movement geometry in `src/core/movement/geometry.ts` per v1 §11.2. Given a display work area, sprite-window size and margin, compute a legal horizontal range and walking baseline in desktop units. Keep the existing 24-DIP margin when it fits. Clamp both endpoints. Test negative origins, tiny displays, fractional scale fixtures and taskbar/dock work areas.
- [x] (M) **P4.1b** Produce the remaining batch B clips (run_left, run_right and land_soft), preserving the master pivot and palette. Extend the allowed sheet registry only if needed. Validate foreground bounds and use explicit airborne/contact rules for landing frames. Verify existing idle, walk and turn artwork remains unchanged.
- [x] (M) **P4.1c** Add a pure target-motion controller in `src/core/movement/controller.ts` with start/target desktop positions, speed (walk 30–50 DIP/s), facing, animation ID and monotonic timestamp. Cap elapsed motion after long delays, stop precisely at a target, handle interrupted or changed work areas and avoid overshoot. Fake-clock tests must cover both directions and cancellation.
- [x] (M) **P4.2a** Connect movement to the existing scheduler/player via typed requests and completion. Choose occasional horizontal walks from standing only, respect cooldowns and sleep transitions, play the correct turn clip first, then move the actual window through a narrow main-process adapter. Stop motion when hidden, paused, suspended, in debug preview or when the target is reached. The main process validates every proposed position and clamps to the active display's real work area.
- [x] (M) **P4.2b** Handle display-added/removed and work-area changes in Electron, preserving valid position or resetting to the preferred corner on an available display. Add Reset position in Settings and verify both directions, corner restoration, small/negative-origin/scale fixtures and safe fallback on display disconnect. Extend the live smoke and document real Windows checks separately.

**P4 coordinate contract** — Window top-left and work-area bounds use Electron desktop-independent pixels. Renderer sprite cells and pivots remain unscaled pixel coordinates until layout. Keep the static fixed sprite pivot and the native walking surface consistent; changing orientation never changes the native window size. The trusted main process is the only owner of BrowserWindow position. The core is platform-independent and can propose only finite bounded coordinates.

**Scalability notes** — One display adapter feeds pure geometry. Move only while changing position.

**Security checklist**

- [x] (S) A01. Accept only known displays and bounded coordinates from settings.

**Definition of Done**

- [x] (S) Verify each P4 task and the security check.
- [x] (S) Pass the Phase 4 test plan locally. See the [movement trace](evidence/phase-4-movement.json) and report. Physical Windows display and input checks remain pending.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 5: Cursor play

**Goal** — Bring the clover wiggle and pounce to life.

**MVP definition** — The pet notices a nearby pointer, crouches, wiggles, pounces and recovers.

**Test plan** — Replay hit and miss paths with a simulated pointer. Disable play and enable focus mode separately. Expect no chase or pointer sampling in either case. Check cooldown and free cursor movement.

**Tasks**

- [x] (M) **P5.1** Validate batch C and implement v1 §§11.3 and 14 coordinate conversion and nearby target selection. Never move or capture the user’s pointer.
- [x] (M) **P5.2** Add opt-out, focus and recent-activity suppression. Use an OS idle signal conservatively when typing cannot be identified. Pause sampling while hidden. Test recovery and cooldown.

**Scalability notes** — Throttle pointer reads to activity and expose only a relative target to core.

**Security checklist**

- [x] (S) A09. No key hooks or stored pointer history. Verify focus mode stops observation.

**Definition of Done**

- [x] (S) Verify each P5 task and the security check.
- [x] (S) Pass the Phase 5 test plan locally. See the [native cursor-play trace](evidence/phase-5-cursor.json) and report. Physical Windows pointer and input checks remain pending.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 6: Clicks, kisses and belly rubs

**Goal** — Make affection part of the Windows gift.

**MVP definition** — She can click the pet, receive a kiss and rub its belly during an invitation. Transparent pixels pass clicks through.

**Test plan** — Click the body and surrounding padding over a text editor. Only the body reacts. Test repeated clicks and recovery. Force a kiss, then a belly invitation. Stroke inside and outside the belly, leave mid-rub and verify return to idle. Test pause during each.

**Tasks**

- [x] (M) **P6.1** Produce batch D and implement v1 §14 body hit regions, single and repeated click reactions. Restore click-through on exit, pause and hide. Cover missed clicks and annoyance recovery.
- [x] (M) **P6.2** Validate the state list’s kiss_notice through kiss_recover clips including both trotting directions. Trigger the approach after a calm hover with cooldown and a small heart at contact. Add a deterministic test trigger.
- [x] (M) **P6.3** Implement belly_invite_notice through belly_roll_away from the state list. Only accept strokes in the exposed belly region during invitation. Test happy purr, overstimulation, timeout and interruption.

**Scalability notes** — Share typed hit regions and gesture events with a future touch adapter.

**Security checklist**

- [x] (S) A01. Release input immediately when hidden. Never trap clicks, move the cursor or steal focus.

**Definition of Done**

- [x] (S) Verify each P6 task and the security check.
- [x] (S) Pass the Phase 6 test plan locally. See the [interaction trace](evidence/phase-6-affection.json) and report. Native gating and reaction logic were tested with synthetic local events. Actual physical cross-window click routing and Windows acceptance remain pending.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 7: Edge behavior

**Goal** — Let the cat peek from the desktop and rest in corners.

**MVP definition** — Left, right and bottom peeks show clover, ears then eyes. The cat can retreat and return.

**Test plan** — Trigger all three peeks, cancel one, disconnect a simulated display during retreat and use Reset position. Check a visible return and frequency limit.

**Tasks**

- [x] (M) **P7.1** Validate batch E. Add v1 §15 edge offsets, spawn, retreat and corner sit. Keep a safe visible recovery position for each display.
- [x] (S) **P7.2** Add peek cooldown and frequency controls. Use the same safe reset path for interruption and display changes.

**Scalability notes** — Compute clipped poses from work-area geometry. Keep simulated hiding independent of other apps.

**Security checklist**

- [x] (S) A01/A09. Do not enumerate, inspect or record other windows. Edge behavior uses screen work areas and the companion bounds only.

**Definition of Done**

- [x] (S) Verify each P7 task and the security check with art validation, animation playback, pure tests and simulated Electron main-process IPC.
- [x] (S) Pass the Phase 7 native desktop test plan locally. See the [native edge trace](evidence/phase-7-edges.json) and report.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 8: Reminders and fun facts

**Goal** — Deliver helpful English content offline.

**MVP definition** — She can schedule one-time or daily reminders, snooze, dismiss or complete them and disable facts.

**Test plan** — Advance a fake clock through restart, sleep, time-zone and daylight-saving changes. Check one delivery per occurrence, snooze timing and next daily occurrence. Disable facts and enable focus separately. Test the daily cap and a one-fact library offline.

**Tasks**

- [x] (M) **P8.1** Implement v1 §16 local editor and scheduler. Persist local daily time, occurrence ID and actions. On resume offer at most one quiet overdue prompt. Test deduplication and invalid dates.
- [x] (M) **P8.2** Export batch G with the sign, wait, acknowledge and dismiss reactions. Map snooze to a tested return to idle. Render plain-text cards and accessible Done, Snooze and Dismiss buttons. Release input on close.
- [x] (M) **P8.3** Create a reviewed English JSON fact set with ID, category, short text and source per item. Add daily cap, category filter, recent history and an off switch per v1 §17. Suppress during focus, recent input or reminders.

**Scalability notes** — Use one next-due timer, bounded history and local fixtures for time tests.

**Security checklist**

- [x] (S) A03/A09. Bound text, escape markup, redact logs and keep personal content out of OS notifications by default.

**Definition of Done**

- [x] (S) Verify each P8 task and the security check.
- [x] (S) Pass the Phase 8 test plan locally. See the [native content trace](evidence/phase-8-content.json) and report.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 9: Adoption, settings and recovery

**Goal** — Let her choose the name and control the pet.

**MVP definition** — First launch offers a name. Restart restores it, behavior settings and a valid position.

**Test plan** — Use a fresh profile. Enter blank, long, Unicode and markup-like names. Save a valid name, restart, rename, reset position and test pause, hide and quit. Corrupt a test copy and verify recovery without overwriting the original.

**Tasks**

- [x] (M) **P9.1** Add English first-run naming and rename in React. Trim, reject empty and limit to 32 graphemes. Display the saved name consistently in UI, tray and cards. Preserve IDs and paths.
- [x] (M) **P9.2** Complete the v1 §18 controls including volume, scale, always-on-top, preferred monitor, play, content, focus, pause and opt-in launch at login. Test tray recovery when settings is closed.
- [x] (M) **P9.3** Version and migrate earlier local saves. Validate before applying, preserve failed files and restore the last good copy. Test interrupted writes, restart and uninstall choices on isolated profile copies. Installer integration remains P10.2.

**Scalability notes** — Keep one settings schema shared by UI, tray and storage. Save only changed state.

**Security checklist**

- [x] (S) A03/A08. Never use the chosen name as a path or code. Validate IPC and migrations with malformed fixtures.

**Definition of Done**

- [x] (S) Verify each P9 task and the security check.
- [x] (S) Pass the Phase 9 test plan locally. See the [adoption/recovery evidence](evidence/phase-9-adoption.json). Packaged Windows login and uninstall acceptance remain in Phase 10.
- [x] (S) Record results and next task in `docs/development_report.md`.

### Phase 10: Windows release candidate

**Goal** — Verify the full private gift on its target.

**MVP definition** — A packaged Windows build passes the checklist below, with no developer tools required.

**Test plan** — Repeat the v1 §4 ten-minute test plus naming, kisses and belly rubs. Run [Windows acceptance](windows-checks.md) on the target build. Record OS, build identifier and observations. A Mac pass or CI run cannot substitute for her laptop.

**Tasks**

- [x] (M) **P10.1** Tune animations and sounds. Add mute and reduced motion. Record idle and active CPU, memory, wake behavior and responsiveness during a two-hour run. Investigate sustained idle CPU above 3% or continuous memory growth. *Done on the Mac:* the [two-hour run](evidence/phase-10-resources.json) averaged 0.29% idle CPU, never exceeded 3% and showed no memory growth. Laptop observation stays in P10.3.
- [x] (M) **P10.2** Build a private Windows package for the confirmed architecture. Verify icons, offline startup, uninstall, update and rollback on a test profile. Record signing status, hash and any warnings. Do not bypass OS protections. *Done 27 December:* in the now-private repository, Desktop run #3 at `612cf34` passed all three jobs, including Windows install, packaged smoke, update, rollback and uninstall. The executable is `NotSigned` because the official Electron runtime is unsigned. Record the run #3 ZIP SHA-256 before the laptop test. See the [Windows evidence](windows-checks.md).
- [ ] (M) **P10.3** Run the complete release checklist and record each pass, failure or untested item. Fix and rerun affected checks. Hold the gift release for missing physical validation.

**Scalability notes** — Freeze the verified build and its save schema together. Plan Android touch and in-app behavior separately after acceptance.

**Security checklist**

- [x] (S) A05/A06/A08. Review dependency findings and package contents. Exclude private data, debug actions and signing keys. `npm audit` 0 advisories, ZIP contents reviewed, packaged dev bridge and DevTools absent, packaged IPC spoofing rejected. Recheck the CI artifact in P10.2.

**Definition of Done**

- [ ] (S) Verify each P10 task and the security check.
- [ ] (S) Pass the Phase 10 test plan.
- [ ] (S) Record results and next task in `docs/development_report.md`.

## 5. Development Report Template

Append a dated entry for each phase. Keep the latest summary at the top. Use “Pending” when a check has not run.

```markdown
# Development Report

## Project Snapshot

- **Current phase:** [Phase number and name]
- **Report date:** [YYYY-MM-DD]
- **Branch/commit:** [Branch and commit SHA]
- **Environment:** [Local, staging, or production]

## Work Completed

- [Describe each completed task and the resulting behavior.]

## Architecture and Security Decisions

- **Decision:** [What was decided]
  - **Reason:** [Why this approach was chosen]
  - **Tradeoff or debt:** [Known limitation, or "None"]
  - **Follow-up:** [Future action, owner, and target phase]

## Verification Evidence

| Check | Command or steps | Expected result | Actual result | Status |
|---|---|---|---|---|
| [Test or acceptance check] | `[command or steps]` | [Expected] | [Observed] | Pass/Fail |

## Deviations from Plan

- **Planned:** [Original task or decision]
- **Changed to:** [What was implemented instead]
- **Reason:** [Why it changed]
- **Impact:** [Effect on scope, security, scalability, schedule, or later phases]

## Known Issues and Deliberate Debt

| Issue or debt | Severity | User impact | Workaround | Required fix | Target phase |
|---|---|---|---|---|---|
| [Description] | Critical/High/Medium/Low | [Impact] | [If any] | [Action] | [Phase] |

## Operational Notes

- **Configuration or environment changes:** [New variables, services, migrations, or permissions]
- **Deployment and rollback notes:** [How to deploy and reverse this phase safely]
- **Monitoring or logs:** [Signals added and where to inspect them]

## Next-Phase Readiness

- [ ] Phase Definition of Done is satisfied.
- [ ] All required tests and acceptance checks pass.
- [ ] Security checklist is complete, with evidence recorded above.
- [ ] Data migrations and rollback paths are tested where applicable.
- [ ] Known issues are assigned a severity and target phase.
- [ ] No unresolved blocker prevents the next phase.

**Readiness decision:** Ready / Not ready

**Blocking items:** [List blockers, or "None"]

**Recommended next action:** [Single concrete action for the next session]
```

## 6. Final Production-Readiness Checklist (Pre-Launch)

- [ ] (S) Check all P0–P10 items and the exact build hash against the Windows evidence. No untested critical path or open crash, data-loss or input-blocking defect.
- [ ] (S) Verify an offline fresh install, repeat launch, sleep, restart and safe uninstall. Restore a backed-up profile with the previous build.
- [ ] (S) Confirm permission, dependency and privacy reviews. Document local data removal, third-party notices, artwork and audio rights, and how to inspect redacted failures.
- [ ] (S) Verify two-hour resource results, keyboard controls, reduced motion and mute. Confirm optional facts and reminders can be disabled.
- [ ] (S) Keep release private. There is no domain, server, remote monitoring or account to deploy. Record the approved installer, OS and rollback location before handoff.
