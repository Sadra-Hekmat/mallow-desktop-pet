# Mallow workspace

A private Windows-first desktop pet for Sadra’s girlfriend. See [DEV.md](DEV.md) for the execution loop. Minimum supported Windows version and architecture await device confirmation.

## Stack and commands

Node 24, npm, TypeScript, Electron, Vite, PixiJS, React. Local only. `npm ci` then `npm run dev`. Verify with `npm run check` and `npm run smoke`. Packaging comes in Phase 10.

## Project map
<!-- SOURCE OF TRUTH for layout. Update in the same session as any structural change. -->

| Path | Purpose |
|---|---|
| `src/desktop/` | Main process, geometry, versioned corner placement, tray menu and IPC bridges |
| `src/renderer/` | Local HTML, React controls, Pixi animation renderer, styles and bridge declarations |
| `src/core/animation/` | Pure TypeScript clip registry and monotonic clock player |
| `tests/` | Node atlas/clip/player/geometry/placement tests, Electron smoke and idle measurement |
| `assets/source/references/` | Five original design boards |
| `assets/source/pixel-art/` | Editable master, idle and motion pixel artwork, atlas and proof generator |
| `assets/sprites/` | Approved master contract and three directional sprite PNGs |
| `assets/atlases/` | Immutable three-pose master plus idle and motion clip atlas and manifest |
| `assets/desktop/` | Native tray icon copied into the renderer build |
| `tools/` | Master and animation clip validation commands |
| `docs/` | Current plan, report and Windows checklist |
| `docs/design/` | Original character and animation specifications |
| `docs/evidence/` | Screenshots and sprite proofs |
| `.github/workflows/` | Windows CI definition |
| Root | npm, build configs, developer guides, historical plan-v1.md |
| `dist/` and `node_modules/` | Ignored build output and dependencies |

## Routes / Screens
<!-- SOURCE OF TRUTH. Update in the same session as any change — same commit. -->

| Entry | Renderer | Native owner | Actions |
|---|---|---|---|
| `pet.html` | pet.ts | main.ts / pet-preload.ts | Animated click-through sprite with deterministic idle preview and debug bounds |
| `settings.html` | settings.tsx | main.ts / preload.ts | Show/hide, corner placement, development-only animation/debug controls, quit |

## Standing orders

Use docs/plan.md for scope and docs/development_report.md for status. Keep secret files and local profiles out of Git. Update this map and screen table with structure changes. Preserve source art. Only Sadra approves the master sprite.

## Before saying done

- [ ] Compare `git ls-files` and `git status --short` with the map. Compare the HTML entries in vite.config.ts and src/desktop/main.ts with the screen table.
- [ ] Run check and smoke, inspect the changed behavior and document outstanding hardware checks.
- [ ] Update the report and affected phase checklist. No release without target evidence.
