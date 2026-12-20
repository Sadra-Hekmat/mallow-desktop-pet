> Historical design reference. Use [the current development plan](docs/plan.md) for scope, order and acceptance criteria. Original specifications are in [docs/design](docs/design/) and artwork is in [assets/source/references](assets/source/references/).

# Mallow — Desktop Creature Implementation Plan

**Document version:** 1.0  
**Project stage:** Pre-production / implementation planning  
**Primary target:** Desktop companion  
**Future targets:** Website and mobile  
**Character:** Mallow  
**Visual style:** 64×64 pixel-art cat–plant creature  
**Core personality:** Curious, chaotic, sleepy, optimistic, affectionate, and slightly annoying

---

## 1. Project Goal

Build Mallow as a small, animated desktop creature that appears to live around the edges of the user’s screen.

Mallow should:

- Feel like a playful pet rather than a formal assistant
- Walk along screen edges
- Sit and sleep in corners
- Watch and follow the cursor
- React to clicks and gentle petting
- Wiggle before pouncing
- Approach the cursor for affection
- Roll onto its back for belly rubs
- Hide behind screen and application-window edges
- Show reminders through character-driven animations
- Occasionally share short fun facts
- Change behavior and expression according to mood
- Stay lightweight, unobtrusive, and easy to disable

The first release should prove that Mallow feels alive and enjoyable. It should not attempt to implement every designed animation at once.

---

## 2. Existing Project Material

The implementation must use the project material already created.

### Character specification

Source file:

```text
full-character-spec-v1-Mallow.md
```

This document defines:

- Character silhouette and body proportions
- Two normal cat ears
- Clover sprout
- Clover chest mark
- Striped tail with a pink flower bud
- Color palette
- Pixel-art rules
- Personality and dialogue style
- Mood system
- Interaction principles
- Required visual consistency rules

### Animation and state specification

Source file:

```text
animation-state-list-v1-Mallow.md
```

This document defines:

- State categories
- State priorities
- Idle, movement, play, affection, sleep, and reminder states
- Frame-count guidance
- Transition rules
- Naming conventions
- MVP, Phase Two, and optional-polish state groups

### Visual references

Existing concept and animation sheets should be treated as **design references**, not production-ready sprite sheets.

Relevant files include:

```text
Mallow_character_concept_sheet.png
a_clean_pixel_art_character_sheet_concept_board.png
Mallow_pixel_animation_reference_sheet.png
Mallow_pixel_cat_reference_sheet.png
Mallow_pixel_cat_sprite_sheet.png
Mallow_pixel_sprite_guide.png
pixel_cat_animation_reference_sheet.png
```

The production sprites must be redrawn and normalized on a consistent pixel grid before they are used in the application.

---

## 3. Product Strategy

## 3.1 Desktop First

The first production target should be desktop.

Recommended platform order:

1. Build and test on one primary desktop operating system
2. Add the second desktop operating system
3. Stabilize multi-monitor and display-scaling behavior
4. Create the website version using the shared character engine
5. Design a mobile-specific experience instead of copying desktop behavior directly

A desktop creature depends on features that websites do not have, such as:

- Transparent native windows
- Always-on-top behavior
- Global cursor coordinates
- System tray controls
- Launch-at-login behavior
- Multi-monitor coordinates
- Native window positioning
- Interaction with other application windows

The desktop version should therefore define the project architecture.

---

## 3.2 Recommended Technology Stack

### Desktop shell

**Electron + TypeScript**

Electron is recommended for the first working version because it provides direct desktop-window and cursor APIs from JavaScript.

The desktop shell will manage:

- Transparent frameless window
- Always-on-top behavior
- Window position
- Global cursor position
- Click-through behavior
- Display and work-area information
- Multi-monitor handling
- System tray menu
- Application lifecycle
- Local persistence
- Native notifications when required

### Renderer

**PixiJS + TypeScript**

PixiJS will render:

- Mallow sprite animations
- Pixel particles
- Reminder cards
- Speech bubbles
- Hearts, sparkles, pollen, and `Z` effects
- Cursor-target indicators used during development

Use nearest-neighbor rendering and integer scaling so that the pixel art remains sharp.

### UI framework

**React**

React should be used only for:

- Settings panel
- Reminder editor
- Debug panel
- Developer state inspector
- Content-management screens

The pet itself should be rendered by PixiJS rather than through React DOM elements.

### State management

Use a dedicated hierarchical finite-state machine.

Recommended approach:

- A small custom state-machine package for the first version
- Pure TypeScript state definitions
- Event-driven transitions
- Deterministic behavior tests
- State configuration stored in structured objects

A large general-purpose application state library is not required for the pet brain.

### Build tooling

```text
TypeScript
Vite
Electron
PixiJS
React
Vitest
Playwright
ESLint
Prettier
```

### Art tooling

Recommended production-art workflow:

```text
Aseprite or equivalent pixel-art editor
TexturePacker or a small custom atlas script
PNG sprite sheets
JSON animation metadata
```

---

## 3.3 Alternative Shell

Tauri can be considered later if application size and memory usage become higher priorities.

Do not begin by maintaining both Electron and Tauri shells. Build one reliable desktop version first. The shared core architecture described in this plan will make a future shell replacement possible without rewriting Mallow’s personality and animation systems.

---

## 4. Scope Decisions

## 4.1 MVP Definition

The MVP should demonstrate that Mallow feels alive.

It must include:

- Transparent frameless desktop window
- Always-on-top mode
- System tray menu
- Idle standing and sitting
- Blinking
- Ear twitch
- Tail flick
- Clover sway
- Walking left and right
- Turning
- Cursor tracking
- Single-click reaction
- Repeated-click annoyed reaction
- Cursor hunting
- Rear wiggle
- Pounce left and right
- Sitting in screen corners
- Peeking from the left, right, and bottom screen edges
- Sleep preparation
- Curled sleeping loop
- Gentle wake-up
- One reminder presentation style
- One fun-fact presentation style
- Local settings and saved position
- Pause and hide controls
- Basic mood values
- Basic cooldown system

### MVP success test

A user should be able to run Mallow for ten minutes and observe:

1. Multiple natural idle behaviors
2. Cursor awareness
3. A complete pounce sequence
4. A click response
5. A sleep sequence
6. One reminder
7. One fun fact
8. No constant obstruction of normal computer use

---

## 4.2 Not Included in MVP

Do not include these in the first release:

- Every animation in the full state list
- Full active-window geometry detection
- Complex climbing on arbitrary application windows
- Cloud accounts
- Online synchronization
- AI-generated facts
- Voice recognition
- Camera access
- Complex mini-games
- Character customization shop
- Multiple pets
- Mobile release
- Full Linux Wayland support
- Procedural sprite generation
- User-authored animation scripting
- Multiplayer or social features

These can be evaluated after the core pet experience works.

---

## 5. Core Architecture

```mermaid
flowchart TD
    OS[Desktop Operating System] --> Shell[Electron Main Process]
    Shell --> Platform[Platform Adapter]
    Shell --> IPC[Secure IPC Bridge]

    IPC --> App[Renderer Application]
    App --> Brain[Mallow Brain]
    App --> Renderer[PixiJS Renderer]
    App --> UI[React UI]

    Brain --> StateMachine[Hierarchical State Machine]
    Brain --> Mood[Mood and Needs Model]
    Brain --> Scheduler[Behavior Scheduler]
    Brain --> Events[Event Bus]

    StateMachine --> Animation[Animation Controller]
    Animation --> Renderer

    Scheduler --> Reminders[Reminder Service]
    Scheduler --> Facts[Fun-Fact Service]

    Platform --> Cursor[Global Cursor]
    Platform --> Displays[Display Geometry]
    Platform --> Windows[Window Positioning]
    Platform --> Storage[Local Storage]

    Storage --> Brain
    Storage --> Reminders
    Storage --> UI
```

---

## 6. Application Layers

## 6.1 Electron Main Process

Responsibilities:

- Create the pet window
- Configure transparency and frameless display
- Set always-on-top behavior
- Read global cursor coordinates
- Read monitor bounds and work areas
- Move and resize the native pet window
- Control click-through mode
- Create the system tray menu
- Start and stop the application
- Save local settings
- Schedule native reminders if required
- Provide a secure IPC interface
- Detect display changes
- Handle sleep, resume, lock, and unlock events
- Open the settings window

The main process must not contain character-state logic.

---

## 6.2 Preload Bridge

The preload bridge should expose a small typed API.

Example:

```ts
export interface CloverDesktopApi {
  getDisplays(): Promise<DisplayInfo[]>;
  getCursorPosition(): Promise<Point>;
  getPetWindowBounds(): Promise<Rectangle>;
  setPetWindowBounds(bounds: Rectangle): Promise<void>;
  setAlwaysOnTop(enabled: boolean): Promise<void>;
  setClickThrough(enabled: boolean): Promise<void>;
  openSettings(): Promise<void>;
  saveSettings(settings: AppSettings): Promise<void>;
  loadSettings(): Promise<AppSettings>;
  onDisplayChanged(callback: (displays: DisplayInfo[]) => void): () => void;
  onSystemResume(callback: () => void): () => void;
}
```

Security rules:

- Keep Node integration disabled in the renderer
- Enable context isolation
- Expose only explicit methods
- Validate all IPC payloads
- Do not allow arbitrary filesystem paths
- Do not allow arbitrary shell commands
- Do not load remote web content in the pet window

---

## 6.3 Shared Core

The shared core contains everything that defines Mallow as a character.

It must not depend directly on Electron, React, or PixiJS.

Modules:

```text
brain
state-machine
behavior-scheduler
mood-model
needs-model
event-types
animation-types
content-types
random
time
geometry
configuration
```

This package should later run inside:

- Electron desktop app
- Website demo
- Mobile app
- Automated tests
- Debug simulation tool

---

## 6.4 PixiJS Renderer

The renderer receives an abstract character state and draws it.

Responsibilities:

- Load sprite atlases
- Play frame animations
- Flip supported sprites
- Apply integer scaling
- Render particles and effects
- Render reminder cards
- Render fact bubbles
- Report local sprite hit regions
- Expose animation-complete events
- Pause when application rendering is disabled

The renderer must not decide which behavior occurs next.

---

## 6.5 React Interface

React should manage non-character interface surfaces.

Recommended windows or panels:

- Settings
- Reminder editor
- Fact preferences
- Debug inspector
- About page
- Permission explanations

Do not place the pet animation inside normal React component rerender cycles.

---

## 7. Native Window Strategy

## 7.1 Use a Small Moving Pet Window

Do not use a permanent full-screen transparent overlay for the MVP.

Use one small transparent native window that moves with Mallow.

Recommended initial size:

```text
Logical sprite: 64×64 px
Render scale: 3×
Visible sprite: 192×192 DIP
Pet window: approximately 240×240 DIP
```

The extra space allows:

- Tail movement
- Clover movement
- Jump anticipation
- Hearts and sparkles
- Small reminder bubbles
- Safe sprite padding

Benefits:

- Lower rendering cost
- Fewer input conflicts
- Easier window movement
- Smaller obstruction area
- Easier debugging
- Better compatibility with normal applications

---

## 7.2 Coordinate Systems

The application must explicitly separate:

```text
Screen coordinates
Display-local coordinates
Window coordinates
Renderer coordinates
Sprite coordinates
```

Use device-independent pixels for application logic.

Convert only at the native boundary when required.

Key rules:

- Never assume the primary display starts at `(0, 0)`
- Support monitors positioned left or above the primary display
- Use the active display’s work area, not its full physical bounds
- Keep Mallow above the taskbar or dock unless performing a special edge animation
- Recalculate valid movement regions after display changes
- Snap to integer render positions to preserve pixel clarity

---

## 7.3 Click-Through Behavior

A transparent window can still block mouse input.

The pet window should switch between two modes:

### Interactive mode

Use when:

- Cursor is over Mallow’s hit region
- Cursor is over a reminder card
- Cursor is over a fact bubble
- User is dragging the pet
- A menu is open

### Click-through mode

Use when:

- Cursor is over transparent window padding
- Mallow is sleeping and interaction is disabled
- Pet is moving through an area where it should not block applications
- Window is showing only noninteractive particles

Use a simplified hit mask for the first version.

Recommended MVP hit regions:

```text
body
head
tail
belly
reminder-card
fact-card
```

Pixel-perfect alpha hit testing can be added later.

---

## 7.4 Always-On-Top Modes

Provide three user-selectable options:

```text
Always on top
Normal window level
Focus mode: temporarily hidden
```

The default should be always-on-top, but the user must be able to disable it.

---

## 8. Character State System

## 8.1 Hierarchical State Machine

Use top-level states:

```text
hidden
spawning
idle
moving
tracking
playing
interacting
presenting
sleeping
recovering
```

Each top-level state contains child states.

Example:

```text
playing
├── hunt_notice
├── hunt_focus
├── hunt_crouch
├── hunt_wiggle
├── pounce
├── pounce_land_success
└── pounce_land_miss
```

This structure prevents invalid transitions and simplifies interruption rules.

---

## 8.2 State Definition

Each animation state should be defined as data.

```ts
export interface PetStateDefinition {
  id: PetStateId;
  category: PetStateCategory;
  priority: number;
  animationId: AnimationId;
  loop: boolean;
  interruptible: boolean;
  durationMs?: number;
  minLoops?: number;
  maxLoops?: number;
  cooldownMs?: number;
  allowedMoods?: MoodId[];
  blockedBy?: PetStateId[];
  next?: PetStateId | PetStateId[];
  enterActions?: PetAction[];
  exitActions?: PetAction[];
}
```

Example:

```ts
export const huntWiggle: PetStateDefinition = {
  id: "hunt_wiggle",
  category: "play",
  priority: 70,
  animationId: "Mallow_hunt_wiggle_right_01",
  loop: true,
  interruptible: false,
  minLoops: 2,
  maxLoops: 4,
  cooldownMs: 12_000,
  allowedMoods: ["curious", "playful"],
  next: ["pounce_left", "pounce_right"]
};
```

---

## 8.3 Events

All behavior should be driven by typed events.

Core events:

```text
APP_STARTED
APP_HIDDEN
APP_SHOWN
DISPLAY_CHANGED
SYSTEM_SLEEP
SYSTEM_RESUME

CURSOR_MOVED
CURSOR_ENTERED_PET
CURSOR_LEFT_PET
CURSOR_CIRCLED
CURSOR_STOPPED

PET_CLICKED
PET_DOUBLE_CLICKED
PET_DRAG_STARTED
PET_DRAGGED
PET_DRAG_ENDED
PET_BELLY_PETTED

IDLE_TIMER
BOREDOM_THRESHOLD
SLEEPINESS_THRESHOLD
AFFECTION_THRESHOLD

REMINDER_DUE
REMINDER_ACKNOWLEDGED
REMINDER_SNOOZED
REMINDER_DISMISSED

FACT_AVAILABLE
FACT_OPENED
FACT_DISMISSED

ANIMATION_COMPLETED
MOVEMENT_COMPLETED
COOLDOWN_COMPLETED
```

---

## 8.4 Priority and Interruption

Use the priority system already defined in the animation document.

When a new state is requested:

1. Compare requested-state priority with current-state priority
2. Check whether the current state is interruptible
3. Check whether the current animation has reached a safe interrupt point
4. Check requested-state cooldown
5. Validate mood and context requirements
6. Queue or reject the request
7. Log the decision in development mode

The system should never cut directly from a stretched jump frame into a seated idle frame.

---

## 9. Mood and Needs Model

Mallow should not choose actions entirely at random.

Use a small set of internal values from `0` to `100`.

```ts
export interface PetNeeds {
  energy: number;
  curiosity: number;
  affection: number;
  boredom: number;
  playfulness: number;
  sleepiness: number;
  annoyance: number;
}
```

### Example influences

| Event | Effect |
|---|---|
| User gently clicks | Affection +4 |
| User rapidly clicks repeatedly | Annoyance +8 |
| Cursor moves nearby | Curiosity +3 |
| Cursor remains still | Curiosity −1 |
| Long inactivity | Boredom +2 |
| Successful pounce | Playfulness −8, happiness +4 |
| Sleep loop | Energy +1 per interval |
| Reminder acknowledged | Pride +10 |
| Belly rub | Affection +1 per interval |
| Excessive belly rub | Overstimulation +1 |

### Mood selection

Mood should be derived from needs and context.

Example:

```text
sleepiness > 75 → sleepy
annoyance > 65 → annoyed
affection > 70 and cursor nearby → affectionate
curiosity > 60 → curious
playfulness > 70 → playful
otherwise → neutral/content
```

Avoid rapid mood switching.

Use:

- Minimum mood duration
- Hysteresis thresholds
- Cooldowns
- Transition animations

---

## 10. Behavior Scheduler

The scheduler decides which optional action Mallow performs.

Inputs:

- Current state
- Mood
- Needs
- User activity
- Cursor position
- Time since last interaction
- Current display
- Active cooldowns
- Reminder queue
- Fact queue
- Obstruction map
- User settings

Output:

```ts
interface BehaviorRequest {
  state: PetStateId;
  priority: number;
  reason: string;
  target?: Point | Rectangle;
}
```

### Scheduler intervals

Use separate timing loops:

```text
Animation render: requestAnimationFrame
Cursor sampling: 15–30 Hz
Movement update: 30–60 Hz
Behavior evaluation: 2–4 times per second
Needs update: once per second
Persistence flush: event-driven or every 30 seconds
```

Do not reevaluate random behavior every render frame.

---

## 11. Movement System

## 11.1 Movement Model

Mallow movement should use simple 2D target-based motion.

Required movement types:

```text
walk
trot
run
hop
jump
pounce
reposition
edge-attach
```

Each movement command should define:

```ts
interface MovementCommand {
  type: MovementType;
  start: Point;
  target: Point;
  speed: number;
  easing: EasingId;
  facing: "left" | "right";
  keepInsideWorkArea: boolean;
  animationId: AnimationId;
}
```

---

## 11.2 Valid Movement Area

For each display, calculate:

```text
workArea
safeMargin
taskbar/dock exclusion
pet window size
reminder bubble expansion
```

Mallow should normally remain inside:

```text
safeArea = display.workArea - petWindowBounds - margin
```

Special edge animations may temporarily place part of the pet outside the safe area.

---

## 11.3 Cursor Pounce Target

Do not make the pet jump exactly onto the pointer.

Use a nearby target offset.

```text
target.x = cursor.x ± 20–50 DIP
target.y = bottom walking surface
```

Rules:

- Cancel if the cursor crosses to another display during anticipation
- Miss intentionally some of the time
- Limit pounce distance
- Do not pounce during typing-focused mode
- Add a long cooldown
- Allow user to disable cursor chasing

---

## 12. Sprite Production Pipeline

## 12.1 Production Master

Create one canonical 64×64 Mallow sprite.

The master sprite must lock:

- Head width and height
- Ear position
- Eye spacing
- Clover position
- Chest-mark position
- Body volume
- Paw size
- Tail thickness
- Flower-bud size
- Palette
- Outline thickness
- Ground-contact line

Do not animate until this master sprite is approved.

---

## 12.2 Directional Reference

Create these clean reference poses:

```text
front
left
right
back
front-left
front-right
```

For the MVP, only these are required:

```text
front
left
right
```

Mirroring is acceptable for some locomotion states, but manually verify:

- Tail stripe order
- Flower-bud shading
- Clover lighting
- Chest marking
- Facial highlights

---

## 12.3 MVP Sprite List

Produce sprites in this order.

### Batch A — Core idle

```text
idle_stand
idle_sit
idle_breathe
idle_blink
idle_ear_twitch_left
idle_ear_twitch_right
idle_tail_flick
idle_clover_sway
idle_look_around
stand_to_sit
sit_to_stand
```

### Batch B — Movement

```text
walk_left
walk_right
run_left
run_right
turn_left
turn_right
land_soft
```

### Batch C — Cursor play

```text
cursor_notice
cursor_track_left
cursor_track_right
cursor_track_up
cursor_track_down
hunt_focus
hunt_crouch
hunt_wiggle
pounce_left
pounce_right
pounce_land_success
pounce_land_miss
```

### Batch D — Direct reactions

```text
click_notice
click_happy
click_annoyed_01
emotion_startled
```

### Batch E — Edge behavior

```text
edge_peek_left
edge_peek_right
edge_peek_bottom
edge_sit_left_corner
edge_sit_right_corner
```

### Batch F — Sleep

```text
sleepy_yawn
sleep_prepare
sleep_curl
sleep_breathe
wake_gentle
wake_startled
```

### Batch G — Content

```text
reminder_hold_sign
reminder_wait
reminder_acknowledged
reminder_dismissed
fact_present
fact_wait
fact_close
```

---

## 12.4 Atlas Format

Use one or more PNG atlases with JSON metadata.

Example:

```json
{
  "animations": {
    "Mallow_idle_blink_front_01": {
      "frames": ["idle_blink_00", "idle_blink_01", "idle_blink_02"],
      "fps": 10,
      "loop": false,
      "anchor": [0.5, 1.0],
      "hitboxes": ["body", "head"]
    }
  }
}
```

Every frame must have:

- Stable canvas dimensions
- Consistent anchor
- Consistent ground baseline
- No accidental semi-transparent edge pixels
- Integer coordinates
- Transparent background

---

## 12.5 Animation Validation

Before adding an animation to the app:

1. Preview it at 1×
2. Preview it at 3× nearest-neighbor scale
3. Check silhouette consistency
4. Check baseline stability
5. Check tail and clover follow-through
6. Check first-to-last frame transition
7. Test looping
8. Test left/right mirroring
9. Verify hitboxes
10. Verify exact animation ID

---

## 13. Rendering Rules

PixiJS configuration should enforce:

- Transparent canvas
- Nearest-neighbor texture scaling
- Integer sprite scale
- Rounded renderer positions disabled
- No CSS blur
- No fractional animation anchors
- No automatic image smoothing
- Stable frame timing

Recommended rendering hierarchy:

```text
root
├── world
│   ├── shadow
│   ├── pet
│   ├── foreground-paw-effects
│   └── particles
├── content
│   ├── reminder-card
│   └── fact-card
└── debug
    ├── hitboxes
    ├── anchors
    ├── state-label
    └── target-point
```

---

## 14. Cursor Interaction

## 14.1 Tracking

Cursor tracking should happen in layers:

1. Pupils move
2. Head turns
3. Ears rotate
4. Clover tilts
5. Body turns only after a delay

Use dead zones so Mallow does not twitch continuously.

Example:

```text
Cursor movement under 3 DIP: ignore
Cursor inside near zone: eyes only
Cursor inside medium zone: eyes + head
Cursor inside far zone: body may turn
```

---

## 14.2 Click Logic

### Single click

Possible response pool:

```text
click_notice
click_happy
head_tilt
small_bounce
slow_blink
```

### Double click

Phase Two response pool:

```text
double_click_excited
small_spin
happy_hop
```

### Repeated clicking

Track clicks in a rolling time window.

Example:

```text
0–2 clicks in 3 seconds → friendly
3–5 clicks → uncertain
6–8 clicks → annoyed
9+ clicks → move away or hide
```

Reset annoyance gradually.

---

## 14.3 Dragging

Dragging is Phase Two.

When added:

- Require a short press before drag starts
- Suspend normal state scheduling
- Use a pickup animation
- Preserve global cursor offset
- Keep the window within valid display bounds
- Use delayed tail and clover motion
- Land on release
- Save the new preferred area

---

## 15. Screen-Edge Behavior

## 15.1 Bottom Walking Surface

For the MVP, Mallow walks on a virtual baseline near the bottom of the current display’s work area.

The pet does not need to detect the physical desktop wallpaper or taskbar image.

The baseline is:

```text
display.workArea.bottom - petGroundOffset
```

---

## 15.2 Corners

Mallow may select:

```text
bottom-left
bottom-right
```

Corner selection should consider:

- Current cursor location
- Previous corner
- User-defined excluded areas
- Reminder-card space
- Time since last move

---

## 15.3 Screen Peeking

Screen-edge peeking can be implemented by moving part of the pet window beyond the display work-area boundary.

Peek sequence:

```text
hidden outside edge
→ clover visible
→ ears visible
→ eyes visible
→ face and paws visible
→ hold
→ retreat or climb out
```

---

## 15.4 Application-Window Hiding

True hiding behind arbitrary application windows is not an MVP feature.

It requires a platform adapter that can read native window bounds and stacking order.

Implement it in stages:

### Stage 1

Simulate hiding behind Mallow’s own reminder and fact cards.

### Stage 2

Hide behind screen edges and the settings window.

### Stage 3

Read active-window bounds and use only its outside edges.

### Stage 4

Support multiple visible windows where platform APIs permit it.

The feature must degrade gracefully when operating-system permissions or APIs are unavailable.

---

## 16. Reminder System

## 16.1 MVP Reminder Types

Support:

```text
One-time reminder
Daily reminder
Simple snooze
```

Reminder data:

```ts
export interface Reminder {
  id: string;
  title: string;
  note?: string;
  dueAt: string;
  repeat?: "none" | "daily";
  status: "scheduled" | "shown" | "snoozed" | "completed";
  createdAt: string;
}
```

---

## 16.2 Reminder Presentation

MVP sequence:

```text
reminder_prepare
→ reminder_hold_sign
→ reminder_wait
→ acknowledged / snoozed / dismissed
→ recover_to_idle
```

User actions:

```text
Done
Snooze
Dismiss
```

The reminder should not repeatedly interrupt the user.

Recommended rules:

- One presentation animation
- One optional quiet retry
- Native notification fallback if the pet is hidden
- Do not play loud audio by default
- Respect focus mode
- Store actions immediately

---

## 17. Fun-Fact System

## 17.1 Content Source

Use a curated local JSON file for the MVP.

Do not generate facts dynamically.

Example:

```json
{
  "id": "plants_001",
  "category": "plants",
  "text": "Some clover leaves fold slightly at night.",
  "sourceLabel": "Curated project fact",
  "enabled": true
}
```

Benefits:

- Factual quality can be reviewed
- No network dependency
- No API cost
- Fast loading
- Predictable content length
- Safe offline behavior

---

## 17.2 Presentation Rules

- Facts must be short
- Do not show a fact while the user is typing
- Do not show more than the configured daily limit
- Avoid repeating recently viewed facts
- Allow category controls
- Allow complete disabling
- Keep the fact bubble outside critical screen areas

---

## 18. Settings

MVP settings:

```text
Enable Mallow
Launch at login
Always on top
Allow cursor chasing
Allow pouncing
Allow click reactions
Allow reminders
Allow fun facts
Daily fun-fact limit
Sound volume
Mute sounds
Pet scale: 2× / 3× / 4×
Preferred monitor
Preferred corner
Focus mode shortcut
Reset pet position
Open debug panel
```

Phase Two settings:

```text
Affection sensitivity
Activity level
Sleep frequency
Annoyance sensitivity
Reminder animation style
Fact categories
Reduced-motion mode
Animation frame-rate cap
```

---

## 19. Persistence

Store locally:

```text
settings
pet position
preferred display
mood values
needs values
reminders
recent facts
cooldowns
last clean shutdown
```

Use a versioned data format.

```ts
interface SaveDataV1 {
  schemaVersion: 1;
  settings: AppSettings;
  pet: PetPersistentState;
  reminders: Reminder[];
  recentFactIds: string[];
}
```

Rules:

- Write atomically
- Validate on startup
- Keep a backup of the previous valid file
- Fall back to defaults when data is corrupt
- Never block animation while saving
- Do not save on every animation frame

---

## 20. Suggested Repository Structure

```text
Mallow/
├── apps/
│   ├── desktop/
│   │   ├── electron/
│   │   │   ├── main/
│   │   │   ├── preload/
│   │   │   └── ipc/
│   │   └── renderer/
│   │       ├── pet/
│   │       ├── settings/
│   │       └── debug/
│   └── web/
│       └── demo/
│
├── packages/
│   ├── core/
│   │   ├── brain/
│   │   ├── state-machine/
│   │   ├── behavior/
│   │   ├── mood/
│   │   ├── events/
│   │   └── geometry/
│   │
│   ├── renderer-pixi/
│   │   ├── animation/
│   │   ├── assets/
│   │   ├── effects/
│   │   ├── hitboxes/
│   │   └── cards/
│   │
│   ├── platform-types/
│   ├── content/
│   │   ├── facts/
│   │   └── dialogue/
│   └── test-utils/
│
├── assets/
│   ├── source/
│   │   ├── aseprite/
│   │   └── references/
│   ├── sprites/
│   ├── atlases/
│   ├── sounds/
│   └── ui/
│
├── tools/
│   ├── build-atlas/
│   ├── validate-sprites/
│   └── generate-manifest/
│
├── docs/
│   ├── full-character-spec-v1-Mallow.md
│   ├── animation-state-list-v1-Mallow.md
│   └── plan-v1.md
│
├── tests/
│   ├── state-machine/
│   ├── behavior/
│   ├── rendering/
│   └── desktop/
│
├── package.json
├── tsconfig.json
└── README.md
```

---

## 21. Development Debug Tools

Create a debug panel early.

Required controls:

```text
Current state
Previous state
Queued state
Mood
Needs values
Cursor position
Pet window bounds
Active display
Current animation
Frame index
Cooldowns
Click-through status
Always-on-top status
Frames per second
Force-state selector
Pause brain
Show hitboxes
Show anchor
Show safe area
Reset state
```

A state-force dropdown will save significant development time.

---

## 22. Testing Strategy

## 22.1 Unit Tests

Test:

- Valid state transitions
- Invalid transition rejection
- Priority handling
- Cooldowns
- Mood selection
- Need changes
- Reminder scheduling
- Fact repetition rules
- Coordinate conversion
- Safe-area calculations
- Save-data migration

Use seeded randomness in tests.

---

## 22.2 Animation Tests

Automated checks:

- Animation ID exists
- Frames exist
- Frame dimensions match
- Anchor remains stable
- Looping animations return cleanly
- Non-looping animations emit completion
- Hitboxes remain inside frame bounds
- No missing textures
- No fractional scale values

---

## 22.3 Visual Regression

Capture reference images for:

```text
idle
walk
pounce anticipation
pounce landing
sleep
reminder
fact card
screen-edge peek
```

Compare future renders against approved images.

Do not use strict pixel comparison for particle effects unless randomness is seeded.

---

## 22.4 Desktop Tests

Test on:

```text
single monitor
multiple monitors
different display scales
dock/taskbar on different edges
screen sleep and wake
display disconnect
application restart
launch at login
full-screen applications
window focus changes
system theme changes
```

---

## 22.5 Interaction Tests

Verify:

- Transparent padding does not block clicks
- Body hitbox receives clicks
- Reminder buttons receive clicks
- Pounce does not trap cursor input
- Repeated clicking triggers annoyance
- Hidden mode releases input
- Dragging cannot lose the pet outside all displays
- Pet reappears after display topology changes

---

## 22.6 Performance Targets

Initial targets:

```text
Idle CPU usage: as low as practical, preferably under 2–3% on a normal laptop
Idle renderer FPS: 30 or adaptive
Active animation FPS: 60 maximum
Cursor sampling: no more than required
No memory growth during multi-hour idle test
Startup: pet visible within a few seconds
No visible pixel smoothing
```

Measure before optimizing.

---

## 23. Accessibility and User Control

Required:

- Immediate hide option
- Pause animations
- Disable cursor chasing
- Disable pouncing
- Disable sounds
- Reduced-motion mode
- Adjustable scale
- Adjustable activity level
- Keyboard-accessible settings
- Clear reminder controls
- No guilt-based reminder language
- No essential information communicated only through color
- No flashing effects
- No rapid repeated notifications

Reduced-motion mode should:

- Replace running with walking
- Remove sudden large jumps
- Reduce particle effects
- Reduce clover shaking
- use fades and short slides for reminder cards
- preserve essential feedback

---

## 24. Development Phases

# Phase 0 — Project Foundation

**Goal:** Create a clean, testable repository.

Tasks:

- Initialize repository
- Configure TypeScript
- Configure Electron
- Configure Vite
- Configure React settings window
- Configure PixiJS renderer
- Add linting and formatting
- Add test runner
- Add CI
- Copy design documents into `/docs`
- Add visual references into `/assets/source/references`
- Define naming conventions
- Create basic debug logger

Deliverable:

```text
A transparent empty desktop window and a separate settings window.
```

Estimated effort:

```text
2–4 developer days
```

---

# Phase 1 — Art Pipeline and Static Pet

**Goal:** Display a production-quality static Mallow.

Tasks:

- Redraw approved 64×64 master sprite
- Lock palette
- Lock anchor and baseline
- Export front, left, and right reference sprites
- Create atlas manifest
- Load assets in PixiJS
- Render at integer scale
- Add shadow
- Add debug anchor and hitbox
- Verify transparent edges

Deliverable:

```text
Mallow appears sharp, correctly scaled, and visually consistent.
```

Estimated effort:

```text
3–7 developer/art days
```

---

# Phase 2 — Animation Player

**Goal:** Reliably play and transition between sprite animations.

Tasks:

- Implement atlas loader
- Implement animation registry
- Implement frame timing
- Implement loops
- Implement completion events
- Implement horizontal mirroring
- Implement safe interrupt markers
- Add forced-animation debug controls
- Add first idle animations
- Add walk cycle
- Add transition animations

Deliverable:

```text
Developer can select any completed animation from the debug panel.
```

Estimated effort:

```text
4–7 developer days plus animation production
```

---

# Phase 3 — Core Brain and Idle Behavior

**Goal:** Make Mallow behave autonomously.

Tasks:

- Implement event bus
- Implement state machine
- Implement behavior scheduler
- Implement cooldowns
- Implement seeded random selector
- Implement basic mood and needs
- Add idle-state pool
- Add sit and sleep scheduling
- Add recovery transitions
- Save basic pet state

Deliverable:

```text
Mallow naturally alternates between idle, sitting, looking around, and sleeping.
```

Estimated effort:

```text
5–8 developer days
```

---

# Phase 4 — Desktop Movement

**Goal:** Move Mallow around the screen safely.

Tasks:

- Read displays and work areas
- Implement coordinate utilities
- Move native pet window
- Add bottom-edge baseline
- Add walking and turning
- Add left and right corner selection
- Add display-change recovery
- Add saved preferred monitor
- Add reposition command
- Test multi-monitor layouts

Deliverable:

```text
Mallow walks along the current display and sits in valid corners.
```

Estimated effort:

```text
5–9 developer days
```

---

# Phase 5 — Cursor Awareness and Play

**Goal:** Build the main playful interaction loop.

Tasks:

- Poll global cursor position
- Convert screen to local coordinates
- Implement layered tracking
- Add cursor notice
- Add hunting eligibility
- Add crouch and wiggle
- Add pounce movement
- Add success and miss outcomes
- Add pounce cooldown
- Add user setting to disable cursor play
- Avoid pouncing during typing or focus mode

Deliverable:

```text
Mallow notices, tracks, hunts, wiggles, and pounces near the cursor.
```

Estimated effort:

```text
6–10 developer days
```

---

# Phase 6 — Direct Input and Click-Through

**Goal:** Make the pet interactive without blocking the desktop.

Tasks:

- Implement body and UI hit regions
- Implement click-through switching
- Add single-click response
- Add repeated-click tracking
- Add annoyed reaction
- Add safe hide behavior
- Add right-click tray or context action
- Test input over transparent areas
- Add debug hitbox overlay

Deliverable:

```text
Users can interact with Mallow while normal desktop clicks continue to work.
```

Estimated effort:

```text
5–9 developer days
```

---

# Phase 7 — Edge Peeking and Hiding

**Goal:** Strengthen the illusion that Mallow lives inside the screen.

Tasks:

- Add left-edge peek
- Add right-edge peek
- Add bottom-edge peek
- Add retreat sequence
- Add corner sit
- Add screen-edge spawn
- Add screen-edge hide
- Add cooldown and frequency settings

Deliverable:

```text
Mallow can enter, leave, and peek from screen boundaries.
```

Estimated effort:

```text
4–7 developer days
```

---

# Phase 8 — Reminders and Fun Facts

**Goal:** Add useful companion behavior.

Tasks:

- Implement reminder data model
- Implement local scheduler
- Build reminder editor
- Implement one-time and daily reminders
- Implement hold-sign animation
- Implement done, snooze, and dismiss actions
- Add local curated fact dataset
- Add fact categories and daily limit
- Implement fact card
- Respect focus mode and cooldowns
- Add optional native-notification fallback

Deliverable:

```text
Mallow can deliver useful reminders and occasional reviewed fun facts.
```

Estimated effort:

```text
7–12 developer days
```

---

# Phase 9 — Persistence, Tray, and Settings

**Goal:** Make Mallow usable as a normal desktop application.

Tasks:

- Add system tray
- Add show, hide, pause, settings, and quit
- Add launch-at-login setting
- Save all settings
- Save reminders
- Save preferred display and corner
- Add reset controls
- Add versioned persistence
- Add corrupted-data recovery
- Add first-run onboarding

Deliverable:

```text
The app behaves predictably across restarts.
```

Estimated effort:

```text
4–7 developer days
```

---

# Phase 10 — Polish and Release Candidate

**Goal:** Prepare a stable first public build.

Tasks:

- Add sounds
- Add reduced-motion mode
- Tune behavior frequencies
- Tune cooldowns
- Reduce CPU use
- Test long sessions
- Test multiple displays
- Test packaging
- Add application icons
- Add signed builds where applicable
- Add privacy statement
- Add crash logging that does not capture personal screen content
- Create release checklist
- Fix high-priority bugs

Deliverable:

```text
A stable desktop MVP release.
```

Estimated effort:

```text
7–14 developer days
```

---

## 25. Phase Two Features

After the MVP is stable, prioritize:

### Affection

```text
slow blink
head rub
purr
kiss approach
kiss
```

### Belly interaction

```text
belly invitation
roll onto back
light belly rub
happy belly rub
overstimulation
roll away
```

### Advanced movement

```text
dragging
hanging from edges
climbing
sliding down
zoomies
tail chasing
```

### Advanced content

```text
more reminder presentation styles
more fact cards
fact categories
user-added facts
custom reminder dialogue
```

### Active-window awareness

```text
active-window bounds
window-edge peeking
window watching
window-side hiding
```

---

## 26. Website Version Plan

The website version should reuse:

```text
packages/core
packages/renderer-pixi
packages/content
sprite atlases
animation metadata
```

Replace the Electron platform adapter with a browser adapter.

Website limitations:

- Cursor tracking is limited to the webpage
- The pet cannot walk over other applications
- The pet cannot access global screen coordinates
- Window hiding becomes hiding behind webpage elements
- Reminders work only while the page or installed web app is active unless browser notification permissions are used

Website behaviors:

```text
walk along viewport edges
hide behind cards and panels
sit near buttons
follow page cursor
react to scroll
peek from browser viewport
display in-page reminders
```

Do not fork the personality engine. Adapt only the platform layer and available behaviors.

---

## 27. Mobile Version Plan

Mobile should not copy desktop interaction literally.

Recommended mobile form:

```text
floating companion inside the app
home-screen widget
lock-screen activity where supported
reminder companion
small pet room
touch-based petting
dragging and feeding interactions
```

Mobile input equivalents:

| Desktop | Mobile |
|---|---|
| Cursor tracking | Finger tracking during touch |
| Hover | Press-and-hold |
| Click | Tap |
| Double click | Double tap |
| Belly cursor movement | Finger stroke |
| Screen-edge walking | App-viewport edge walking |
| Window hiding | Hiding behind cards and panels |

Reuse the core mood, state, content, and renderer packages where practical.

---

## 28. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Generated reference sheets are inconsistent | High | Redraw production master before animation |
| Transparent window blocks user input | High | Small window, dynamic click-through, hitbox tests |
| Pet becomes distracting | High | Cooldowns, focus mode, activity setting |
| Too many animations delay release | High | Strict MVP animation batches |
| Window movement differs by OS | High | Platform adapter and per-OS test matrix |
| Multi-monitor coordinates cause lost pet | High | Safe-area recovery and reset shortcut |
| Pixel art becomes blurry | Medium | Integer scaling and nearest-neighbor rendering |
| State transitions look abrupt | Medium | Safe interrupt points and recovery animations |
| Reminder system feels judgmental | Medium | Friendly copy and complete user control |
| CPU usage is too high | Medium | Lower idle FPS and separate scheduler rates |
| Active-window hiding needs permissions | Medium | Make it optional and post-MVP |
| Linux window systems vary | Medium | Stabilize macOS/Windows before Linux |
| Facts contain errors | Medium | Curated reviewed local dataset |
| Save file becomes corrupt | Low | Atomic writes, validation, backup |
| Pet is lost outside screen | High | Display-change recovery and tray reset command |

---

## 29. Definition of Done for MVP

The MVP is complete only when:

### Character

- Mallow matches the approved design
- Both ears are normal cat ears
- Clover sprout, chest mark, striped tail, and flower bud are consistent
- Pixel art remains sharp at every supported scale

### Behavior

- Idle behaviors feel varied but not constant
- Cursor tracking is smooth
- Pounce sequence has anticipation and recovery
- Sleep and wake sequences work
- Click reactions work
- Annoyance resets naturally

### Desktop integration

- Transparent window works
- Always-on-top can be toggled
- Transparent padding does not block clicks
- Pet cannot become permanently lost
- Multi-monitor changes are handled
- Tray controls work
- Settings persist

### Content

- One-time and daily reminders work
- Snooze, dismiss, and complete work
- Fun facts do not repeat excessively
- Facts and reminders can be disabled

### Quality

- No major memory leak in an extended run
- No repeated crash during sleep and resume
- No broken animation IDs
- No missing textures
- No severe pixel blur
- No constant high CPU usage
- No critical input-blocking bug

---

## 30. First Implementation Sprint

The first sprint should be deliberately small.

### Sprint goal

Show a sharp, static Mallow in a transparent native desktop window and move it safely between two positions.

### Tasks

1. Create repository
2. Configure Electron, Vite, TypeScript, and PixiJS
3. Create transparent frameless window
4. Add always-on-top
5. Add tray with `Show`, `Hide`, and `Quit`
6. Produce approved 64×64 neutral Mallow sprite
7. Load sprite through PixiJS
8. Render at 3× integer scale
9. Add body hitbox debug view
10. Read display work area
11. Move pet window to bottom-left
12. Move pet window to bottom-right
13. Save last corner
14. Restore position on restart
15. Measure idle CPU and memory

### Sprint completion criteria

```text
The pet opens without a background,
looks sharp,
does not show a title bar,
can move between screen corners,
can be hidden from the tray,
and restores its last valid position after restart.
```

Do not start the full state machine before this sprint is complete.

---

## 31. Second Implementation Sprint

### Sprint goal

Add the first living behaviors.

### Tasks

1. Produce idle-breathing frames
2. Produce blink frames
3. Produce ear-twitch frames
4. Produce clover-sway frames
5. Build animation player
6. Add animation registry
7. Add force-state debug selector
8. Add basic idle scheduler
9. Add `idle_stand`
10. Add `idle_blink`
11. Add `idle_ear_twitch_left`
12. Add `idle_ear_twitch_right`
13. Add `idle_clover_sway`
14. Add cooldowns
15. Add deterministic test mode

### Completion criteria

```text
Mallow can remain on screen for five minutes,
perform several natural idle animations,
and return cleanly to the neutral idle loop.
```

---

## 32. Recommended Build Order Summary

```text
1. Repository and desktop window
2. Production master sprite
3. PixiJS rendering
4. Animation player
5. Idle animations
6. State machine
7. Bottom-edge movement
8. Global cursor tracking
9. Hunting, wiggle, and pounce
10. Click-through and click reactions
11. Sleep system
12. Screen-edge peeking
13. Reminder system
14. Fun-fact system
15. Settings and persistence
16. Testing and optimization
17. Packaging and release
18. Affection and belly-rub features
19. Active-window hiding
20. Website and mobile adapters
```

---

## 33. Final Technical Direction

Build Mallow as a desktop-first TypeScript project with:

```text
Electron for native desktop integration
PixiJS for pixel-art animation
React for settings and management UI
A platform-independent character core
A hierarchical finite-state machine
A data-driven animation registry
A small moving transparent pet window
Local reminders and curated facts
Strict MVP scope
```

The most important implementation principle is:

> Build the illusion of life before building a large feature set.

A small number of polished, correctly timed behaviors will make Mallow feel more alive than dozens of disconnected animations.
