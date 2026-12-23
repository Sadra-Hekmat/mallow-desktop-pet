# Mallow workspace

A private Windows-first desktop pet for Sadra’s girlfriend. See [DEV.md](DEV.md) for the execution loop. Minimum supported Windows version and architecture await device confirmation.

## Stack and commands

Node 24, npm, TypeScript, Electron, Vite, PixiJS, React. Local only. `npm ci` then `npm run dev`. Verify with `npm run check` and `npm run smoke`. `npm run package:windows` builds the private x64 ZIP (see DEV.md).

## Project map
<!-- SOURCE OF TRUTH for layout. Update in the same session as any structural change. -->

| Path | Purpose |
|---|---|
| `src/desktop/` | Main process, native display/movement, cursor and hit-mask input gate, versioned settings/needs/content storage, legacy migration and profile cleanup, local reminder/fact delivery, power events, tray menu and IPC bridges |
| `src/renderer/` | Local HTML, React controls, Pixi animation renderer, synthesized audio cues, styles and bridge declarations |
| `src/core/settings.ts` | Shared settings schema, name validation and preference validation |
| `src/core/animation/` | Pure TypeScript clip registry and monotonic clock player |
| `src/core/behavior/` | Pure bounded needs, mood hysteresis, seeded scheduler, cursor-play, affection and edge-peek sequences, sound cue selection |
| `src/core/movement/` | Pure desktop work-area geometry, clock-driven target movement, relative cursor targeting, sampling policy, integer sprite layout and edge placement |
| `src/core/content/` | Pure local reminder occurrence scheduling, fact selection/settings and card action mapping |
| `src/core/interaction/` | Pure alpha-mask hit regions and scaled local coordinate conversion |
| `tests/` | Node atlas/clip/player/needs/behavior/storage/geometry/movement/play/affection/input/edge/content/sound/package tests, simulated and packaged IPC, Electron smoke, release smoke, packaged-app smoke, installer test script, idle and two-hour resource measurement |
| `assets/source/references/` | Five original design boards |
| `assets/source/pixel-art/` | Editable master, idle, motion, sleep, run/landing, cursor-play, kisses, belly, edge and content artwork, atlas and proof generator |
| `assets/sprites/` | Approved master contract and three directional sprite PNGs |
| `assets/atlases/` | Immutable three-pose master plus idle, motion, sleep, run/landing, cursor-play, affection, belly, edges and content sheets and manifest |
| `assets/content/` | Reviewed offline English facts with category and source metadata |
| `assets/desktop/` | Native tray icon copied into the renderer build |
| `tools/` | Master and animation validation, generated alpha hit masks, clean build, Windows packager, per-user installer script and its instructions |
| `docs/` | Current plan, report and Windows checklist |
| `docs/design/` | Original character and animation specifications |
| `docs/evidence/` | Screenshots and sprite proofs |
| `.github/workflows/` | Windows CI: development check and smoke, x64 package build, package install/update/rollback/uninstall and packaged smoke |
| Root | npm, build configs, developer guides, historical plan-v1.md |
| `dist/`, `release/` and `node_modules/` | Ignored build output, local Windows packages and dependencies |

## Routes / Screens
<!-- SOURCE OF TRUTH. Update in the same session as any change — same commit. -->

| Entry | Renderer | Native owner | Actions |
|---|---|---|---|
| `pet.html` | pet.ts | main.ts / pet-preload.ts | Animated sprite with autonomous behavior, walking, cursor play, precise body clicks, kisses, belly strokes, edge peeks, content reactions, sleep/wake, optional sound cues and debug preview |
| `settings.html` | settings.tsx | main.ts / preload.ts | First-launch naming/rename, mood/activity, pause/show/hide, size/monitor/corner, topmost, cursor play/pounce/focus/affection/edge frequency, reminders/facts, reduced motion, mute/volume with chime preview and login preferences, development-only animation, affection and edge triggers, quit |
| `content.html` | content.tsx | main.ts / content-preload.ts | Local reminder and fun-fact card actions |

## Standing orders

Use docs/plan.md for scope and docs/development_report.md for status. Keep secret files and local profiles out of Git. Update this map and screen table with structure changes. Preserve source art. Only Sadra approves the master sprite.

## Before saying done

- [ ] Compare `git ls-files` and `git status --short` with the map. Compare the HTML entries in vite.config.ts and src/desktop/main.ts with the screen table.
- [ ] Run check and smoke, inspect the changed behavior and document outstanding hardware checks.
- [ ] Update the report and affected phase checklist. No release without target evidence.
