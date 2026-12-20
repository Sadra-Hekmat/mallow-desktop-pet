# Mallow — Animation & State List

**Version:** 1.0  
**Target sprite size:** 64×64 px  
**Primary platforms:** Website, desktop, and mobile  
**Animation style:** Pixel art with strong anticipation, squash, stretch, and secondary motion

---

## 1. State Categories

Mallow’s animation system is divided into these categories:

```text
SYSTEM
SPAWN
IDLE
LOCOMOTION
CURSOR_TRACKING
PLAY
AFFECTION
DIRECT_INTERACTION
SCREEN_EDGE
REMINDER
FUN_FACT
EMOTION
SLEEP
TRANSITION
SPECIAL
```

---

## 2. State Priority

Higher-priority states may interrupt lower-priority states.

| Priority | Category | Examples |
|---:|---|---|
| 100 | System-critical | Disable, hide, reset |
| 90 | Urgent reminder | Time-sensitive reminder |
| 80 | Direct interaction | Click, drag, belly rub |
| 70 | Active sequence | Pounce, kiss, peek |
| 60 | Emotional reaction | Startled, annoyed, excited |
| 50 | Locomotion | Walk, run, climb |
| 40 | Contextual behavior | Follow cursor, inspect window |
| 30 | Mood idle | Curious idle, bored idle |
| 20 | Standard idle | Blink, breathe, tail flick |
| 10 | Ambient behavior | Random tiny reactions |

---

# 3. System States

## `system_hidden`

Mallow is invisible and inactive.

**Triggered by:**

- User disables companion
- Application is minimized
- Unsupported page or screen state
- Full-screen exclusion rule

**Animation:** None  
**Loop:** No  
**Can be interrupted:** Only by `system_show`

---

## `system_show`

Mallow becomes visible.

**Animation ideas:**

- Rises from bottom edge
- Peeks from behind a window
- Drops gently from top edge
- Walks in from left or right

**Frames:** 8–14  
**Duration:** 0.6–1.1 seconds  
**Next state:** `idle_stand` or `idle_sit`

---

## `system_hide`

Mallow leaves the visible area.

**Animation ideas:**

- Walks off-screen
- Hides behind active window
- Slides beneath screen edge
- Jumps into a small leaf portal

**Frames:** 8–16  
**Duration:** 0.7–1.3 seconds  
**Next state:** `system_hidden`

---

## `system_reposition`

Moves Mallow away from important interface content.

**Triggered by:**

- Covering an input field
- Blocking a primary button
- Obstructing selected text
- Window resizing

**Animation:** Short walk, hop, or side-step  
**Next state:** Context-dependent idle

---

# 4. Spawn and Entrance States

## `spawn_peek_bottom`

The clover appears first, followed by the ears, eyes, and paws.

**Frames:** 10–14  
**Duration:** 0.8–1.2 seconds  
**Next state:** `peek_bottom_hold`

---

## `spawn_walk_left`

Mallow enters from the left side.

**Frames:** Uses walk cycle  
**Duration:** Based on destination  
**Next state:** `idle_stand`

---

## `spawn_walk_right`

Mallow enters from the right side.

**Frames:** Uses walk cycle  
**Duration:** Based on destination  
**Next state:** `idle_stand`

---

## `spawn_drop`

Mallow drops gently from above and lands with a soft squash.

**Frames:** 10–16  
**Duration:** 0.7–1.0 seconds  
**Next state:** `land_soft`

---

## `spawn_wake`

Mallow appears already sleeping, then slowly wakes.

**Frames:** 12–20  
**Duration:** 1.5–2.5 seconds  
**Next state:** `idle_sleepy`

---

# 5. Core Idle States

## `idle_stand`

Default standing idle.

**Motion:**

- Subtle breathing
- Clover sway
- Tail-tip movement
- Occasional blink

**Frames:** 4–6  
**Loop:** Yes  
**Loop duration:** 1.2–2.0 seconds

---

## `idle_sit`

Default seated pose.

**Motion:**

- Small breathing movement
- Tail rests beside body
- Clover sways slightly

**Frames:** 4–6  
**Loop:** Yes  
**Loop duration:** 1.4–2.2 seconds

---

## `idle_loaf`

Mallow sits with paws tucked underneath.

**Mood:** Relaxed or sleepy  
**Frames:** 4–6  
**Loop:** Yes

---

## `idle_breathe`

Very subtle body expansion and compression.

**Frames:** 4  
**Loop:** Yes  
**Duration:** 1.4–2.0 seconds

---

## `idle_blink`

Standard eye blink.

**Sequence:**

1. Eyes open
2. Half closed
3. Closed
4. Half open
5. Open

**Frames:** 4–5  
**Duration:** 0.18–0.3 seconds  
**Frequency:** Every 3–7 seconds

---

## `idle_slow_blink`

Affectionate cat-like blink.

**Frames:** 6–8  
**Duration:** 0.8–1.4 seconds  
**Triggered by:** Calm cursor hover or positive interaction

---

## `idle_ear_twitch_left`

Left ear reacts to an imagined sound.

**Frames:** 3–5  
**Duration:** 0.25–0.4 seconds

---

## `idle_ear_twitch_right`

Right ear reacts to an imagined sound.

**Frames:** 3–5  
**Duration:** 0.25–0.4 seconds

---

## `idle_tail_flick`

Tail tip flicks once or twice.

**Frames:** 4–6  
**Duration:** 0.4–0.7 seconds

---

## `idle_clover_sway`

The clover moves gently from side to side.

**Frames:** 6–8  
**Duration:** 1.0–1.6 seconds  
**Loop:** Optional

---

## `idle_paw_shift`

Mallow adjusts one front paw.

**Frames:** 5–7  
**Duration:** 0.5–0.8 seconds

---

## `idle_look_around`

Looks left, right, then returns forward.

**Frames:** 8–12  
**Duration:** 1.2–2.0 seconds

---

## `idle_groom_paw`

Licks one paw and wipes its face.

**Frames:** 12–20  
**Duration:** 2–3 seconds

---

## `idle_groom_tail`

Briefly cleans the flower-bud tail.

**Frames:** 12–18  
**Duration:** 1.8–2.6 seconds

---

## `idle_inspect_clover`

Looks upward at its own clover.

**Frames:** 8–12  
**Duration:** 1.0–1.8 seconds

---

## `idle_sneeze_pollen`

The clover releases a tiny pollen pixel and Mallow sneezes.

**Frames:** 10–14  
**Duration:** 1.0–1.5 seconds  
**Effect:** Two or three tiny pollen pixels

---

## `idle_bored_paw_tap`

Repeatedly taps one paw.

**Frames:** 6–8  
**Loop:** Up to three times  
**Triggered by:** Extended inactivity

---

# 6. Posture Transitions

## `stand_to_sit`

**Frames:** 6–8  
**Duration:** 0.5–0.8 seconds  
**Next state:** `idle_sit`

---

## `sit_to_stand`

**Frames:** 6–8  
**Duration:** 0.5–0.8 seconds  
**Next state:** `idle_stand`

---

## `sit_to_loaf`

**Frames:** 6–10  
**Duration:** 0.7–1.0 seconds  
**Next state:** `idle_loaf`

---

## `loaf_to_sleep`

**Frames:** 8–12  
**Duration:** 1.0–1.5 seconds  
**Next state:** `sleep_loaf`

---

## `stand_to_crouch`

Used before pouncing.

**Frames:** 5–7  
**Duration:** 0.3–0.5 seconds  
**Next state:** `hunt_focus`

---

## `recover_to_idle`

General recovery transition after actions.

**Frames:** 4–8  
**Duration:** 0.3–0.7 seconds  
**Next state:** Appropriate idle

---

# 7. Locomotion States

## `walk_left`

Cheerful walking cycle toward the left.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 30–50 px/sec

**Secondary motion:**

- Small head bounce
- Clover follows body with delay
- Tail counterbalances movement
- Flower bud bounces softly

---

## `walk_right`

Mirrored walking cycle toward the right.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 30–50 px/sec

---

## `trot_left`

Faster, happier walk.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 55–80 px/sec

---

## `trot_right`

Faster movement toward the right.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 55–80 px/sec

---

## `run_left`

Fast chaotic movement.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 90–150 px/sec

---

## `run_right`

Fast chaotic movement.

**Frames:** 6–8  
**Loop:** Yes  
**Speed:** 90–150 px/sec

---

## `turn_left`

Turns from right-facing to left-facing.

**Frames:** 4–6  
**Duration:** 0.3–0.5 seconds

---

## `turn_right`

Turns from left-facing to right-facing.

**Frames:** 4–6  
**Duration:** 0.3–0.5 seconds

---

## `small_hop_left`

Short playful hop.

**Frames:** 6–8  
**Duration:** 0.4–0.6 seconds

---

## `small_hop_right`

Short playful hop.

**Frames:** 6–8  
**Duration:** 0.4–0.6 seconds

---

## `jump_up`

Vertical jump toward a cursor or interface element.

**Frames:** 6–10  
**Duration:** 0.4–0.7 seconds

---

## `land_soft`

Soft landing with body compression.

**Frames:** 4–7  
**Duration:** 0.3–0.5 seconds

---

## `land_hard`

Used after larger jumps.

**Frames:** 6–9  
**Duration:** 0.5–0.8 seconds  
**Effect:** Optional dust pixels

---

## `stop_skid`

Mallow stops suddenly after running.

**Frames:** 6–8  
**Duration:** 0.4–0.7 seconds

---

# 8. Cursor Tracking States

## `cursor_notice`

Mallow notices the cursor.

**Sequence:**

1. Ear turns
2. Eyes move
3. Head rotates slightly
4. Clover tilts

**Frames:** 5–8  
**Duration:** 0.4–0.7 seconds  
**Next state:** `cursor_track`

---

## `cursor_track`

Eyes and head follow the cursor.

**Loop:** Procedural or frame-blended  
**Maximum duration:** 3–8 seconds

**Tracking order:**

1. Pupils
2. Head
3. Ears
4. Body orientation

---

## `cursor_track_up`

Looks upward.

**Frames:** 3–5  
**Loop:** Hold while target remains above

---

## `cursor_track_down`

Looks downward.

**Frames:** 3–5  
**Loop:** Hold while target remains below

---

## `cursor_track_left`

Looks toward the left.

**Frames:** 3–5  
**Loop:** Hold

---

## `cursor_track_right`

Looks toward the right.

**Frames:** 3–5  
**Loop:** Hold

---

## `cursor_confused`

Triggered when the cursor moves rapidly or circles around Mallow.

**Animation:**

- Eyes lag behind
- Head tilts
- Clover rotates slightly
- Small confusion mark appears

**Frames:** 8–12  
**Duration:** 1.0–1.6 seconds

---

## `cursor_dizzy`

Triggered by repeated circles.

**Animation:**

- Spiral eyes
- Wobbly body
- Drooping clover
- Sits down abruptly

**Frames:** 12–18  
**Duration:** 1.5–2.2 seconds  
**Next state:** `idle_sit`

---

## `cursor_lost`

Mallow briefly searches after losing sight of the cursor.

**Frames:** 8–12  
**Duration:** 1.0–1.5 seconds

---

# 9. Hunting and Pounce States

## `hunt_notice`

Detects a slowly moving cursor or target.

**Frames:** 4–6  
**Duration:** 0.3–0.5 seconds  
**Next state:** `hunt_focus`

---

## `hunt_focus`

Freezes and stares at the target.

**Pose:**

- Body low
- Ears forward
- Pupils focused
- Clover leaning toward target
- Tail almost still

**Frames:** 3–4  
**Hold duration:** 0.3–0.8 seconds

---

## `hunt_crouch`

Lowers front body and raises rear body.

**Frames:** 5–7  
**Duration:** 0.4–0.6 seconds

---

## `hunt_wiggle`

Signature rear wiggle before pouncing.

**Motion:**

- Rear body shifts left and right
- Tail and flower bud shake
- Clover bounces in opposite timing
- Eyes remain fixed

**Frames:** 6–8  
**Loops:** 2–4  
**Duration:** 0.8–1.5 seconds

---

## `pounce_left`

Leaps toward a target on the left.

**Frames:** 6–10  
**Duration:** 0.25–0.45 seconds

---

## `pounce_right`

Leaps toward a target on the right.

**Frames:** 6–10  
**Duration:** 0.25–0.45 seconds

---

## `pounce_up`

Leaps upward.

**Frames:** 7–10  
**Duration:** 0.3–0.5 seconds

---

## `pounce_land_success`

Lands close to the cursor.

**Reaction:**

- Proud smile
- Tail raised
- Clover perked
- Optional sparkle

**Frames:** 6–9  
**Duration:** 0.5–0.8 seconds

---

## `pounce_land_miss`

Misses the target.

**Reaction:**

- Looks under paws
- Confused face
- One ear tilted
- Clover leaning sideways

**Frames:** 8–12  
**Duration:** 0.8–1.3 seconds

---

## `bat_cursor_left`

Swats at the cursor with the left paw.

**Frames:** 5–7  
**Duration:** 0.3–0.5 seconds

---

## `bat_cursor_right`

Swats at the cursor with the right paw.

**Frames:** 5–7  
**Duration:** 0.3–0.5 seconds

---

## `paw_grab`

Attempts to trap the cursor between both paws.

**Frames:** 7–10  
**Duration:** 0.5–0.8 seconds

---

# 10. Click-Reaction States

## `click_notice`

Reaction to a single click.

**Possible variations:**

- Blink
- Head tilt
- Look at click point
- Tiny bounce

**Frames:** 4–8  
**Duration:** 0.3–0.7 seconds

---

## `click_happy`

Positive reaction to a gentle click.

**Animation:**

- Eyes close
- Small smile
- Clover bounces
- Tail curls

**Frames:** 6–10  
**Duration:** 0.6–1.0 seconds

---

## `double_click_excited`

Triggered by a double click.

**Animation options:**

- Jump
- Spin
- Two-paw bounce
- Excited clover shake

**Frames:** 10–16  
**Duration:** 0.8–1.3 seconds

---

## `click_annoyed_01`

First repeated-click warning.

**Expression:**

- Half-lidded eyes
- Tail flick
- One ear lowered

**Frames:** 6–8  
**Duration:** 0.6–1.0 seconds

---

## `click_annoyed_02`

Second repeated-click warning.

**Expression:**

- Narrow eyes
- Flat mouth
- Clover stiff
- Moves slightly away

**Frames:** 8–12  
**Duration:** 0.8–1.3 seconds

---

## `click_escape`

Mallow runs away after excessive clicking.

**Frames:** Uses run and hide cycles  
**Next state:** `hidden_annoyed`

---

## `hidden_annoyed`

Mallow remains hidden briefly.

**Duration:** 5–20 seconds  
**Exit animation:** Peeks back cautiously

---

# 11. Dragging States

## `drag_pickup`

Mallow reacts to being picked up.

**Animation:**

- Paws tuck inward
- Eyes widen
- Clover stretches upward
- Tail hangs down

**Frames:** 5–8  
**Duration:** 0.3–0.6 seconds

---

## `drag_hold`

Loop while being dragged.

**Motion:**

- Small suspended sway
- Tail and clover lag behind cursor movement
- Occasional blinking

**Frames:** 4–6  
**Loop:** Yes

---

## `drag_fast`

Used when moved quickly.

**Expression:**

- Wide eyes
- Wind-stretched ears
- Clover trailing behind

**Frames:** 4–6  
**Loop:** Yes

---

## `drag_release`

Released from dragging.

**Frames:** 4–6  
**Duration:** 0.2–0.4 seconds  
**Next state:** `drag_fall`

---

## `drag_fall`

Falls toward the nearest valid surface.

**Frames:** 4–8  
**Duration:** Position-dependent

---

## `drag_land`

Soft squash and recovery.

**Frames:** 6–10  
**Duration:** 0.5–0.8 seconds  
**Next state:** `idle_stand` or `idle_sit`

---

# 12. Affection States

## `affection_notice`

Detects a positive interaction pattern.

**Triggers:**

- Slow cursor movement nearby
- Repeated gentle petting
- Long calm hover
- User completes a task
- High affection level

**Frames:** 5–8  
**Next state:** Affection behavior

---

## `slow_blink_affection`

Cat-like slow blink toward the user.

**Frames:** 6–8  
**Duration:** 1.0–1.5 seconds

---

## `lean_into_cursor`

Mallow leans its cheek toward the cursor.

**Frames:** 8–12  
**Duration:** 0.8–1.3 seconds

---

## `head_rub`

Moves its head beneath the cursor as if requesting pets.

**Frames:** 8–12  
**Loop:** Up to three times

---

## `purr_sit`

Sits and purrs.

**Motion:**

- Tiny body vibration
- Closed eyes
- Clover gently swaying
- Tail wrapped around paws

**Frames:** 4–6  
**Loop:** Yes  
**Maximum duration:** 3–8 seconds

---

## `kiss_notice`

Decides to approach for a kiss.

**Frames:** 4–6  
**Duration:** 0.3–0.5 seconds

---

## `kiss_trot_left`

Trots toward the user or cursor from the right.

**Frames:** 6–8  
**Loop:** Yes

---

## `kiss_trot_right`

Trots toward the user or cursor from the left.

**Frames:** 6–8  
**Loop:** Yes

---

## `kiss_prepare`

Stops near the target and closes its eyes.

**Frames:** 5–7  
**Duration:** 0.4–0.7 seconds

---

## `kiss`

Kissy-face contact animation.

**Effects:**

- Small heart
- Soft pop
- Clover sway
- Stronger blush

**Frames:** 6–10  
**Duration:** 0.6–1.0 seconds

---

## `kiss_recover`

Looks pleased after the kiss.

**Frames:** 5–8  
**Duration:** 0.5–0.8 seconds  
**Next state:** `idle_content`

---

# 13. Belly-Rub States

## `belly_invite_notice`

Mallow looks toward the cursor, then toward its belly.

**Frames:** 6–8  
**Duration:** 0.6–0.9 seconds

---

## `belly_roll_side`

Rolls onto one side.

**Frames:** 6–10  
**Duration:** 0.5–0.8 seconds

---

## `belly_roll_back`

Rolls fully onto its back.

**Frames:** 6–10  
**Duration:** 0.5–0.8 seconds

---

## `belly_wait`

Waits with belly exposed.

**Pose:**

- Front paws curled
- Back paws relaxed
- Clover lying sideways
- Tail tapping occasionally

**Frames:** 4–6  
**Loop:** Yes

---

## `belly_rub_light`

Triggered by slow cursor movement over the belly.

**Reaction:**

- Closed eyes
- Gentle purring
- Small paw movement
- Tail taps

**Frames:** 6–8  
**Loop:** Yes

---

## `belly_rub_happy`

Higher affection reaction.

**Reaction:**

- Back legs kick softly
- Stronger purr
- Clover mark pulses
- Flower bud begins opening

**Frames:** 8–12  
**Loop:** Yes

---

## `belly_rub_bliss`

Maximum positive belly-rub reaction.

**Reaction:**

- Full relaxed smile
- Flower bud partially blooms
- Small hearts or clover particles
- Paws curl tightly

**Frames:** 10–14  
**Loop:** Short loop only

---

## `belly_overstimulated`

Triggered after excessive rubbing.

**Reaction:**

- Eyes open suddenly
- Grabs cursor
- Tiny back-leg kick
- Rolls sideways

**Frames:** 10–14  
**Duration:** 0.8–1.2 seconds

---

## `belly_roll_away`

Ends belly interaction.

**Frames:** 8–12  
**Duration:** 0.7–1.0 seconds  
**Next state:** `idle_sit`

---

# 14. Screen-Edge States

## `edge_walk_bottom_left`

Walks along the bottom edge toward the left.

**Animation:** Standard walk  
**Constraint:** Feet remain aligned with screen edge

---

## `edge_walk_bottom_right`

Walks along the bottom edge toward the right.

---

## `edge_sit_left_corner`

Sits in the bottom-left corner.

**Frames:** Uses corner sit loop

---

## `edge_sit_right_corner`

Sits in the bottom-right corner.

---

## `edge_peek_left`

Peeks from behind the left screen edge.

**Reveal order:**

1. Clover
2. Ear
3. Eye
4. Face
5. Paw

**Frames:** 8–12

---

## `edge_peek_right`

Peeks from behind the right screen edge.

**Frames:** 8–12

---

## `edge_peek_bottom`

Peeks upward from beneath the screen.

**Frames:** 10–14

---

## `edge_peek_top`

Appears upside down from the top edge.

**Frames:** 10–14  
**Use frequency:** Rare

---

## `edge_hang_left`

Hangs from the left edge using both front paws.

**Frames:** 6–8  
**Loop:** Yes

---

## `edge_hang_right`

Hangs from the right edge using both front paws.

**Frames:** 6–8  
**Loop:** Yes

---

## `edge_climb_up`

Climbs vertically along a side edge.

**Frames:** 8–10  
**Loop:** Yes

---

## `edge_slide_down`

Slides down an edge after losing grip.

**Frames:** 8–12  
**Duration:** 0.7–1.1 seconds

---

## `edge_drop`

Drops from an edge and lands.

**Next state:** `land_soft`

---

# 15. Window Interaction States

## `window_notice`

Mallow notices a newly opened or moved window.

**Frames:** 5–8

---

## `window_approach`

Walks toward the nearest window boundary.

**Animation:** Walk or trot

---

## `window_hide_left`

Hides behind the left side of a window.

**Visible parts:**

- Clover
- One ear
- One eye
- Paw

---

## `window_hide_right`

Hides behind the right side of a window.

---

## `window_peek_left`

Peeks from the left side of a window.

**Frames:** 8–12

---

## `window_peek_right`

Peeks from the right side of a window.

**Frames:** 8–12

---

## `window_peek_top`

Peeks over the top of a window.

**Frames:** 8–12

---

## `window_peek_bottom`

Peeks from below a window.

**Frames:** 8–12

---

## `window_paw_tap`

Taps a window edge with one paw.

**Frames:** 5–8  
**Loops:** 1–3

---

## `window_watch_content`

Quietly watches activity inside a window.

**Motion:**

- Eye tracking
- Occasional ear twitch
- Clover leaning toward activity

**Loop:** Yes  
**Maximum duration:** 5–15 seconds

---

## `window_retreat`

Returns behind the window or walks away.

**Frames:** 6–10

---

# 16. Reminder States

## `reminder_prepare`

Mallow receives a reminder task.

**Animation:**

- Ears perk
- Clover rises
- Looks off-screen toward reminder source

**Frames:** 5–8

---

## `reminder_carry_note`

Carries a reminder card in its mouth.

**Frames:** 6–8  
**Loop:** Uses walking animation variation

---

## `reminder_push_card`

Pushes a reminder card into view.

**Frames:** 10–14  
**Duration:** 1.0–1.5 seconds

---

## `reminder_hold_sign`

Holds a small sign.

**Frames:** 4–6  
**Loop:** Yes  
**Hold duration:** Until dismissed or timeout

---

## `reminder_leaf_bell`

Rings a tiny leaf-shaped bell.

**Frames:** 8–12  
**Duration:** 0.8–1.2 seconds

---

## `reminder_tap_screen`

Taps the screen to attract attention.

**Frames:** 6–8  
**Loops:** Maximum two

---

## `reminder_wait`

Waits beside the visible reminder.

**Mood:** Patient and optimistic  
**Loop:** Yes

---

## `reminder_acknowledged`

Celebrates when the user acknowledges the reminder.

**Animation:**

- Happy bounce
- Clover opens
- Tail rises
- Small sparkle

**Frames:** 8–12

---

## `reminder_snoozed`

Accepts that the reminder was postponed.

**Animation:**

- Small nod
- Carries card away
- Slight sleepy expression

**Frames:** 8–12

---

## `reminder_dismissed`

Puts the reminder card away.

**Frames:** 6–10  
**Next state:** Contextual idle

---

# 17. Fun-Fact States

## `fact_idea`

Mallow gets an idea.

**Animation:**

- Eyes widen
- Clover perks
- Tiny lightbulb or sparkle appears

**Frames:** 6–9

---

## `fact_carry_card`

Carries a fact card into view.

**Frames:** Walk-cycle variation

---

## `fact_present`

Displays a fun fact.

**Pose options:**

- Holds card
- Sits beside bubble
- Points toward text
- Peeks over card

**Frames:** 4–6  
**Loop:** Yes

---

## `fact_wait`

Waits while the user reads.

**Motion:**

- Small blink
- Tail sway
- Clover movement

---

## `fact_reaction`

React to user opening or expanding the fact.

**Animation:**

- Proud expression
- Small bounce
- Happy clover shake

**Frames:** 6–10

---

## `fact_close`

Closes or carries away the fact card.

**Frames:** 6–10

---

# 18. Emotional States

## `emotion_neutral`

Default emotional state.

**Animation set:** Standard idle pool

---

## `emotion_curious`

**Visual changes:**

- Head tilt
- Focused eyes
- One ear angled
- Clover leans toward target
- Tail-tip twitch

---

## `emotion_playful`

**Visual changes:**

- Lower posture
- Bright eyes
- Tail raised
- Clover bouncing
- Increased movement probability

---

## `emotion_excited`

**Visual changes:**

- Wide eyes
- Open smile
- Fast clover movement
- Quick hops
- Optional sparkles

---

## `emotion_affectionate`

**Visual changes:**

- Strong blush
- Soft eyes
- Tail curled
- Slow blink
- Increased kiss and purr behaviors

---

## `emotion_sleepy`

**Visual changes:**

- Half-lidded eyes
- Drooping clover
- Lower movement speed
- Frequent yawns

---

## `emotion_annoyed`

**Visual changes:**

- Narrow eyes
- Flat mouth
- Tail flick
- Slightly flattened ears
- Stiff clover

---

## `emotion_startled`

**Visual changes:**

- Wide eyes
- Upright ears
- Tail puff
- Clover fully extended
- Small vertical jump

**Frames:** 6–10

---

## `emotion_proud`

**Visual changes:**

- Eyes closed
- Raised chin
- Chest forward
- Tail curved upward
- Clover sparkle

---

## `emotion_bored`

**Visual changes:**

- Slouched posture
- Paw tapping
- Sideways clover
- Half-lidded eyes

---

## `emotion_content`

**Visual changes:**

- Closed eyes
- Small smile
- Tail wrapped around body
- Slow clover sway

---

## `emotion_sad`

Use sparingly.

**Visual changes:**

- Drooping clover
- Lowered ears
- Tail resting on floor
- Small downward mouth

Mallow should recover naturally and not remain sad for long periods.

---

# 19. Sleep States

## `sleepy_yawn`

Large sleepy yawn.

**Frames:** 10–14  
**Duration:** 1.2–1.8 seconds

---

## `sleepy_stumble`

Briefly walks while nearly asleep.

**Frames:** 8–10  
**Loop:** Short sequence

---

## `sleep_prepare`

Selects a sleeping location and turns in a small circle.

**Frames:** 12–18  
**Duration:** 1.5–2.2 seconds

---

## `sleep_loaf`

Sleeps in loaf position.

**Frames:** 4–6  
**Loop:** Yes

---

## `sleep_curl`

Sleeps curled into a ball.

**Frames:** 4–6  
**Loop:** Yes

---

## `sleep_side`

Sleeps on its side.

**Frames:** 4–6  
**Loop:** Yes

---

## `sleep_belly_up`

Sleeps on its back.

**Frames:** 4–6  
**Loop:** Yes

---

## `sleep_breathe`

Slow breathing loop.

**Frames:** 4  
**Loop duration:** 1.8–2.8 seconds

---

## `sleep_ear_twitch`

Small ear movement while sleeping.

**Frames:** 3–5

---

## `sleep_paw_twitch`

Tiny dreaming paw movement.

**Frames:** 4–6

---

## `sleep_tail_twitch`

Small tail-tip movement.

**Frames:** 4–6

---

## `sleep_dream`

Optional dream effect.

**Effects:**

- Tiny cursor icon
- Fish-shaped leaf
- Floating clover
- Small heart

---

## `wake_gentle`

Wakes naturally.

**Sequence:**

1. Ear twitch
2. Eyes half open
3. Stretch
4. Clover rises
5. Sit up

**Frames:** 14–20  
**Duration:** 1.8–2.8 seconds

---

## `wake_startled`

Wakes suddenly after a click or notification.

**Frames:** 8–12  
**Duration:** 0.8–1.2 seconds

---

## `wake_grumpy`

Wakes after repeated clicking.

**Frames:** 8–12  
**Next state:** `emotion_annoyed`

---

# 20. Special States

## `zoomies_prepare`

Mallow suddenly gains energy.

**Animation:**

- Pupils widen
- Clover vibrates
- Rear wiggle
- Tail rises

**Frames:** 6–10

---

## `zoomies_run`

Rapidly runs across the screen several times.

**Frames:** Uses fast run cycle  
**Duration:** 2–6 seconds  
**Path:** Random but obstruction-aware

---

## `zoomies_stop`

Stops suddenly and acts as though nothing happened.

**Frames:** 8–12  
**Next state:** `idle_sit`

---

## `chase_tail`

Spins while chasing the flower-bud tail.

**Frames:** 10–16  
**Loops:** 1–3

---

## `catch_tail`

Briefly catches its own tail.

**Reaction:**

- Surprised eyes
- Releases it
- Looks embarrassed

**Frames:** 8–12

---

## `flower_bloom`

The tail flower partially blooms.

**Triggered by:**

- Strong affection
- Completed task
- High happiness
- Positive streak
- Long belly rub

**Frames:** 10–16  
**Duration:** 1.2–2.0 seconds

---

## `flower_close`

The flower returns to bud form.

**Frames:** 8–12  
**Duration:** 0.8–1.3 seconds

---

## `clover_sparkle`

The head clover emits a few small sparkles.

**Frames:** 6–10  
**Use:** Happy or proud moments

---

## `knock_pixel_object`

Pushes over a fictional decorative object.

**Frames:** 12–18  
**Duration:** 1.5–2.2 seconds

---

## `pretend_innocent`

Looks away after causing trouble.

**Visuals:**

- Eyes looking upward
- Tiny smile
- Tail hidden behind body
- Clover perfectly still

**Frames:** 6–10

---

# 21. Transition Rules

## Safe Interrupt Points

Animations should expose safe points where another state may begin.

Recommended safe points:

- End of a footstep
- After landing
- At neutral idle frame
- After paws return to floor
- When the body is no longer stretched
- Before a speech card appears

---

## Non-Interruptible States

These should normally finish before switching:

```text
pounce_left
pounce_right
drag_fall
land_hard
belly_roll_back
kiss
flower_bloom
spawn_drop
```

---

## Immediately Interruptible States

These may stop at almost any frame:

```text
idle_breathe
idle_clover_sway
cursor_track
reminder_wait
fact_wait
sleep_breathe
window_watch_content
```

---

# 22. Direction Variants

Directional variants should be created for:

```text
walk
trot
run
turn
small_hop
pounce
bat_cursor
edge_peek
window_peek
kiss_trot
drag_land
```

Recommended direction suffixes:

```text
_front
_back
_left
_right
_front_left
_front_right
_back_left
_back_right
```

For the first implementation, use:

```text
_front
_left
_right
```

---

# 23. Recommended MVP State Set

The first functional version should include these states:

```text
system_show
system_hide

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
recover_to_idle

walk_left
walk_right
run_left
run_right
turn_left
turn_right
land_soft

cursor_notice
cursor_track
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

click_notice
click_happy
click_annoyed_01

edge_peek_left
edge_peek_right
edge_peek_bottom
edge_sit_left_corner
edge_sit_right_corner

window_hide_left
window_hide_right
window_peek_left
window_peek_right

reminder_hold_sign
reminder_wait
reminder_acknowledged
reminder_dismissed

fact_present
fact_wait
fact_close

emotion_happy
emotion_curious
emotion_sleepy
emotion_annoyed
emotion_startled

sleepy_yawn
sleep_prepare
sleep_curl
sleep_breathe
wake_gentle
wake_startled
```

---

# 24. Phase Two State Set

After the MVP is stable, add:

```text
drag_pickup
drag_hold
drag_release
drag_fall
drag_land

slow_blink_affection
lean_into_cursor
head_rub
purr_sit

kiss_notice
kiss_trot_left
kiss_trot_right
kiss_prepare
kiss
kiss_recover

belly_invite_notice
belly_roll_side
belly_roll_back
belly_wait
belly_rub_light
belly_rub_happy
belly_overstimulated
belly_roll_away

edge_hang_left
edge_hang_right
edge_climb_up
edge_slide_down

window_watch_content
window_paw_tap

reminder_carry_note
reminder_push_card
reminder_leaf_bell

fact_idea
fact_carry_card
fact_reaction

zoomies_prepare
zoomies_run
zoomies_stop

flower_bloom
flower_close
```

---

# 25. Optional Polish State Set

```text
idle_groom_paw
idle_groom_tail
idle_inspect_clover
idle_sneeze_pollen
idle_bored_paw_tap

cursor_confused
cursor_dizzy
cursor_lost

paw_grab
double_click_excited
click_annoyed_02
click_escape
hidden_annoyed

belly_rub_bliss

edge_peek_top
spawn_drop
spawn_wake

sleep_side
sleep_belly_up
sleep_dream
sleep_paw_twitch
sleep_tail_twitch
wake_grumpy

chase_tail
catch_tail
knock_pixel_object
pretend_innocent
clover_sparkle
```

---

# 26. Naming Convention

Use:

```text
Mallow_[category]_[action]_[direction]_[variation]
```

Examples:

```text
Mallow_idle_blink_front_01
Mallow_walk_right_01
Mallow_hunt_wiggle_right_01
Mallow_pounce_left_01
Mallow_edge_peek_bottom_01
Mallow_belly_rub_happy_front_01
Mallow_reminder_hold_sign_front_01
Mallow_sleep_curl_right_01
```

Frame files:

```text
Mallow_walk_right_01_f01.png
Mallow_walk_right_01_f02.png
Mallow_walk_right_01_f03.png
```

Sprite-sheet files:

```text
Mallow_idle_sheet.png
Mallow_walk_sheet.png
Mallow_interaction_sheet.png
Mallow_sleep_sheet.png
```

---

# 27. Suggested State Data Structure

```json
{
  "id": "hunt_wiggle",
  "category": "play",
  "priority": 70,
  "loop": true,
  "maxLoops": 4,
  "interruptible": false,
  "durationMs": 1100,
  "nextState": "pounce_right",
  "requiredMood": ["curious", "playful"],
  "cooldownMs": 12000,
  "sprite": "Mallow_hunt_wiggle_right_01",
  "sound": "leaf_wiggle_soft",
  "effects": []
}
```

---

# 28. Core State Flow Examples

## Cursor Pounce

```text
idle_stand
→ cursor_notice
→ cursor_track
→ hunt_focus
→ hunt_crouch
→ hunt_wiggle
→ pounce_right
→ pounce_land_success
→ recover_to_idle
→ idle_sit
```

## Kiss Interaction

```text
idle_sit
→ affection_notice
→ kiss_notice
→ kiss_trot_right
→ kiss_prepare
→ kiss
→ kiss_recover
→ idle_content
```

## Belly Rub

```text
idle_content
→ belly_invite_notice
→ belly_roll_side
→ belly_roll_back
→ belly_wait
→ belly_rub_light
→ belly_rub_happy
→ belly_roll_away
→ idle_sit
```

## Sleep Cycle

```text
idle_sleepy
→ sleepy_yawn
→ sleep_prepare
→ sleep_curl
→ sleep_breathe
→ wake_gentle
→ idle_sit
```

## Reminder Cycle

```text
idle_stand
→ reminder_prepare
→ reminder_carry_note
→ reminder_push_card
→ reminder_wait
→ reminder_acknowledged
→ recover_to_idle
```

## Window Peek

```text
idle_stand
→ window_notice
→ window_approach
→ window_hide_right
→ window_peek_right
→ window_watch_content
→ window_retreat
→ idle_stand
```
