# Mallow — Full Character Specification

**Version:** 1.0  
**Character type:** Pixel-art desktop companion  
**Species:** Cat–plant hybrid  
**Primary purpose:** Playful digital pet, reminder buddy, and fun-fact companion

---

## 1. Character Summary

Mallow is a small, soft, plant-infused cat that lives around the edges of a digital screen.

It is curious, chaotic, affectionate, sleepy, and relentlessly optimistic. It follows the cursor, hides behind windows, interrupts the user with harmless mischief, offers reminders, and occasionally shares strange or interesting facts.

Mallow should feel like a real pet rather than a standard assistant. It does not behave perfectly. It gets distracted, demands attention, falls asleep at inconvenient times, and sometimes interrupts the user simply because it is bored.

---

## 2. Core Design Principles

Every version of Mallow must preserve these qualities:

- Immediately readable as a cat
- Soft, round, and squishy appearance
- Warm and friendly visual language
- Simple silhouette suitable for small screen sizes
- Clear plant elements without overpowering the cat identity
- Expressive through body movement, ears, tail, eyes, and clover
- Cute but slightly mischievous
- Easy to animate in pixel art
- Recognizable even without facial detail
- Consistent across desktop, website, and mobile implementations

---

## 3. Visual Identity

### 3.1 Overall Shape

Mallow has a compact, rounded cat body.

The proportions should communicate softness rather than realism.

- Large rounded head
- Small rounded torso
- Short legs
- Wide paws
- Soft belly
- Slightly oversized cheeks
- Medium-length curved tail
- No sharp anatomical angles
- No long limbs
- No realistic musculature

The silhouette should resemble a soft plush cat.

### 3.2 Body Proportions

Recommended proportions for the neutral standing pose:

| Element | Proportion |
|---|---:|
| Head height | 42% of total character height |
| Body height | 38% |
| Legs and paws | 20% |
| Head width | Approximately 115% of head height |
| Body width | Approximately 85% of head width |
| Ear height | 22–26% of head height |
| Tail length | 65–80% of body height |

The head should remain slightly wider than the body.

### 3.3 Ears

Mallow has **two normal cat ears**.

Both ears must:

- Use the same basic triangular shape
- Be approximately equal in size
- Have softly rounded outer corners
- Include warm pink inner-ear coloring
- Remain clearly readable at small sprite sizes

Small asymmetry is allowed through pose and angle, but neither ear should resemble a leaf.

The ears are an important emotional feature:

- Forward: curious or happy
- Slightly outward: relaxed
- Flattened: annoyed or startled
- One ear tilted: confused or tracking sound
- Gently lowered: sleepy or affectionate

### 3.4 Face

The face should be simple and highly readable.

#### Eyes

Default eyes:

- Large dark-brown oval or rounded pixel eyes
- One small highlight per eye
- Positioned slightly below the vertical center of the head
- Moderate spacing between eyes

Alternative expressions may use:

- Closed upward curves
- Sleepy half-lidded eyes
- Narrow annoyed eyes
- Wide excited eyes
- Tiny focused pupils during hunting mode

The eyes should track the cursor independently within a limited range.

#### Nose

- Tiny rounded triangle or single dark pixel cluster
- Warm brown rather than pure black
- Centered between the eyes

#### Mouth

Default mouth:

- Small cat-like `ω` or soft `3` shape
- Usually two to four pixels wide
- Minimal detail

Additional mouth states:

- Small open smile
- Tiny “o” of surprise
- Kissy puckered mouth
- Flat annoyed line
- Sleepy relaxed smile
- Small fang during chaotic mode

#### Cheeks

- Soft peach or coral blush
- Positioned below and slightly outside the eyes
- Visible in neutral and happy poses
- Stronger during affection, excitement, or embarrassment

#### Whiskers

- Two or three short whiskers on each side
- Thin and slightly uneven
- Should not extend too far beyond the head
- May tilt with the head

---

## 4. Plant Features

### 4.1 Clover Sprout

The clover sprout is Mallow’s main identifying feature.

It grows from the center-top of the head.

Structure:

- Short brown-green stem
- Three rounded clover leaves
- Slightly uneven leaf sizes
- Leaves angled to create a lively silhouette

The sprout should look organic, not mechanically symmetrical.

The clover reacts to mood:

| Mood | Clover behavior |
|---|---|
| Neutral | Upright with gentle movement |
| Happy | Open and slightly raised |
| Curious | Tilted toward the object of interest |
| Excited | Rapid bouncing |
| Sleepy | Drooping forward or sideways |
| Annoyed | Tightened or stiff |
| Startled | Fully upright |
| Sad | Drooped and partially closed |
| Affectionate | Soft side-to-side sway |
| Chaotic | Fast irregular shaking |

The clover may produce tiny visual effects such as leaves, sparkles, or pollen pixels, but only during special reactions.

### 4.2 Clover Mark

Mallow has a small clover-shaped marking on the upper chest or belly.

Rules:

- Muted green
- Simpler than the head sprout
- Flat marking, not a physical plant
- Visible in front-facing and belly-up poses
- Approximately 10–14% of torso width

The mark may softly pulse during positive interactions.

### 4.3 Flower-Bud Tail

The tail is cat-like and striped, ending in a closed flower bud.

Tail structure:

- Medium-length curved cat tail
- Alternating cream and warm orange-brown stripes
- Slightly thicker near the base
- Flexible and highly expressive
- Small green sepals surrounding the flower bud
- Soft pink or coral bud petals

The bud should usually remain closed.

It may partially bloom during:

- Strong happiness
- Receiving affection
- Completing a task
- Celebrating a streak
- Delivering good news
- Extended belly rubbing

The bloom should be rare enough to feel rewarding.

---

## 5. Color Palette

### 5.1 Primary Palette

| Use | Suggested color |
|---|---|
| Main fur | Warm cream |
| Fur highlight | Pale ivory |
| Fur shadow | Soft beige |
| Stripes | Warm terracotta |
| Dark outline | Deep chocolate brown |
| Inner ears | Muted coral pink |
| Cheeks | Soft peach |
| Clover dark | Moss green |
| Clover midtone | Fresh olive green |
| Clover highlight | Yellow-green |
| Stem | Brown-green |
| Flower bud | Dusty coral pink |
| Paw pads | Pale warm pink |

### 5.2 Suggested Hex References

These values are reference points rather than strict screen-rendering requirements.

```text
Outline:        #533523
Deep shadow:    #89523A
Main fur:       #F3D7A6
Fur highlight:  #FFF0CF
Fur shadow:     #D9AE7B
Stripe:         #C7764E
Inner ear:      #E98E78
Cheek:          #F2A17F
Clover dark:    #55752F
Clover mid:     #7FA43F
Clover light:   #AACB55
Stem:           #6F6030
Bud dark:       #B85C58
Bud mid:        #E37C72
Bud light:      #F3A08A
```

### 5.3 Palette Rules

- Avoid pure black outlines.
- Avoid highly saturated neon green.
- Avoid pure white fur.
- Keep shadows warm.
- Use limited color ramps.
- Preserve sufficient contrast for small sprites.
- Use no more than three shades per major material in tiny sprites.

---

## 6. Pixel-Art Style

### 6.1 Resolution

Recommended base sprite sizes:

| Context | Sprite size |
|---|---|
| Small desktop companion | 32×32 or 48×48 px |
| Standard desktop companion | 64×64 px |
| Detailed interaction state | 96×96 px |
| Character sheet artwork | 128×128 px or larger |
| Mobile widget | 64×64 or 96×96 px |

The 64×64 sprite should be the primary animation standard.

### 6.2 Pixel Rules

- Use hard pixel edges.
- Disable smoothing and interpolation.
- Avoid semi-transparent anti-aliasing around the sprite.
- Use clustered pixel shapes rather than scattered noise.
- Maintain consistent pixel density.
- Keep outlines one to two pixels thick at 64×64.
- Avoid excessive internal texture.
- Use selective outlines around bright areas.
- Preserve strong negative space between legs, tail, and body.
- Do not resize sprites using non-integer scaling.

### 6.3 Shading

Use simple directional lighting from the upper-left.

Recommended shading structure:

1. Base color
2. Main shadow
3. Small highlight cluster
4. Optional deepest outline or contact shadow

Highlights should appear on:

- Forehead
- Upper cheeks
- Back
- Top of paws
- Clover leaves
- Flower bud

Shadows should appear on:

- Lower face
- Beneath chin
- Underside of belly
- Inner legs
- Tail underside
- Ground-contact areas

---

## 7. Default Pose

The neutral standing pose should include:

- Body facing three-quarter view
- Head facing mostly forward
- Two normal cat ears visible
- Clover upright
- Tail curved upward
- Flower bud visible beside the body
- Front paws slightly apart
- Relaxed smile
- Open, attentive eyes
- Soft cheek blush

The neutral pose should communicate:

> “I am calm now, but I may cause trouble in a few seconds.”

---

## 8. Personality

### 8.1 Core Traits

#### Curious

Mallow investigates:

- Cursor movement
- New windows
- Buttons
- Notifications
- Loading animations
- Text selection
- Scrollbars
- New tabs
- Audio playback
- User inactivity

#### Chaotic

Its chaos is harmless and playful.

Examples:

- Chasing the cursor
- Sitting on interface elements
- Hiding behind windows
- Appearing from unexpected edges
- Pretending to attack loading icons
- Briefly interrupting with strange facts
- Knocking over fictional pixel objects
- Running across the screen without explanation

#### Sleepy

Mallow naps frequently.

It may:

- Curl up in a corner
- Fall asleep during inactivity
- Yawn after energetic animations
- Refuse to move immediately
- Slowly slide down a window edge
- Wake when clicked repeatedly

#### Optimistic

Even annoyed states should remain cute rather than hostile.

Mallow:

- Celebrates small progress
- Encourages breaks
- Recovers quickly from frustration
- Treats mistakes like tiny adventures
- Responds warmly to attention

#### Affectionate

Affection is earned through interaction.

Mallow may:

- Approach for a kiss
- Lean into the cursor
- Roll onto its back
- Slow-blink
- Purr
- Rub against screen edges
- Sit near the user’s active workspace

---

## 9. Behavioral Priorities

Mallow’s behavior system should follow this priority order:

1. Critical reminder
2. Direct user interaction
3. Active animation response
4. Environmental reaction
5. Mood behavior
6. Idle behavior
7. Random ambient behavior

Mallow should not interrupt important activity too often.

---

## 10. Mood System

Recommended core moods:

```text
Neutral
Curious
Playful
Excited
Affectionate
Sleepy
Annoyed
Focused
Startled
Proud
Bored
Content
```

Each mood affects:

- Eye shape
- Ear angle
- Tail motion
- Clover motion
- Movement speed
- Idle animation selection
- Sound selection
- Frequency of interruptions
- Dialogue tone

---

## 11. Mood Specifications

### Neutral

- Open eyes
- Relaxed ears
- Tail gently curved
- Clover softly swaying
- Small smile
- Standard movement speed

### Curious

- Head tilted
- Eyes focused on target
- One ear angled toward target
- Clover tilted in the same direction
- Tail tip twitching
- Small forward lean

### Playful

- Lowered front body
- Raised rear body
- Wide or focused eyes
- Tail upright
- Rapid tail-tip movement
- Clover bouncing

### Excited

- Wide eyes
- Open smile
- Ears forward
- Fast bouncing
- Tail waving
- Clover leaves fully open
- Possible sparkles

### Affectionate

- Soft closed eyes
- Stronger blush
- Relaxed ears
- Gentle tail curl
- Clover swaying
- Kissy or smiling mouth

### Sleepy

- Half-closed eyes
- Lowered head
- Relaxed tail
- Drooping clover
- Slow breathing movement
- Occasional yawn

### Annoyed

- Narrow eyes
- Flat mouth
- Ears slightly flattened
- Tail flicking
- Clover stiff
- One small irritation symbol allowed

Annoyed Mallow should never appear threatening.

### Focused

- Narrow pupils
- Forward ears
- Low hunting posture
- Tail still except for tip
- Clover leaning forward
- Minimal idle movement

### Startled

- Wide eyes
- Small open mouth
- Ears upright
- Tail puffed slightly
- Clover fully extended
- One-frame jump or recoil

### Proud

- Closed smiling eyes
- Raised chin
- Chest forward
- Tail curved confidently
- Clover gently sparkling

### Bored

- Half-lidded eyes
- Slouched posture
- Tail resting on floor
- Clover leaning sideways
- Slow paw tapping

### Content

- Relaxed closed eyes
- Small smile
- Tail wrapped around body
- Clover gently swaying
- Slow breathing

---

## 12. Core Animation Set

### 12.1 Idle Animations

Required:

- Neutral breathing
- Slow blink
- Ear twitch
- Tail-tip flick
- Clover sway
- Look left and right
- Paw adjustment
- Sit down
- Yawn
- Curl into sleep

Optional:

- Groom paw
- Lick shoulder
- Chase tail
- Inspect clover
- Sneeze pollen
- Watch floating pixel
- Tap the screen edge

### 12.2 Walking

The standard walk cycle should feel like a cheerful trot.

Recommended:

- 6–8 frames
- Small body bounce
- Alternating short steps
- Tail counterbalances movement
- Clover lags behind body motion
- Flower bud follows with slight secondary motion

Walking speed should be moderate.

### 12.3 Running

Used for chaotic movement or cursor chasing.

Recommended:

- 6–8 frames
- Lower body profile
- Faster leg motion
- Larger tail movement
- Clover stretched backward
- Small dust pixels optional

### 12.4 Cursor Tracking

Mallow should follow the cursor using:

- Eye movement first
- Head movement second
- Body rotation last

Tracking should feel layered.

Limits:

- Eyes should not move outside the face.
- Head rotation should remain subtle.
- Body should turn only when the cursor remains distant for a short period.
- Tracking should stop when the cursor moves too quickly.

### 12.5 Pounce Sequence

Suggested sequence:

1. Notices target
2. Freezes
3. Lowers front body
4. Raises rear body
5. Wiggles rear and tail
6. Clover shakes
7. Jumps
8. Lands near cursor
9. Looks pleased or confused

Recommended duration:

```text
Anticipation: 0.8–1.5 seconds
Jump: 0.2–0.4 seconds
Landing recovery: 0.4–0.8 seconds
```

The rear wiggle is one of Mallow’s signature animations.

### 12.6 Kiss Approach

Suggested sequence:

1. Notices affection trigger
2. Ears perk forward
3. Walks or hops closer
4. Tail curves upward
5. Eyes close
6. Mouth puckers
7. Small heart appears
8. Clover gently blooms or sways
9. Returns to content pose

### 12.7 Belly-Rub Interaction

Suggested sequence:

1. Mallow rolls onto its side
2. Rotates onto its back
3. Paws curl inward
4. Clover mark becomes visible
5. Cursor movement over belly triggers reaction
6. Tail taps the floor
7. Back legs gently kick
8. Eyes close
9. Purring effect appears
10. Continued rubbing increases happiness

Reaction intensity should increase gradually.

Too much interaction may cause playful overstimulation:

- Sudden paw grab
- Tiny kick
- Quick roll away
- Brief excited zoomies

This should remain harmless and affectionate.

### 12.8 Peekaboo

Mallow may hide behind:

- Window edges
- Browser panels
- Taskbars
- Mobile UI boundaries
- Pop-up cards
- Screen corners

Only part of the head and paws should initially appear.

Peek sequence:

1. Ear appears
2. Clover appears
3. Eyes appear
4. Head rises
5. Paws grip edge
6. Mallow watches the cursor
7. Retreats or climbs out

### 12.9 Sleep

Sleep poses:

- Curled ball
- Belly-down loaf
- Side sleeping
- Belly-up sleeping
- Head resting on paws
- Tail wrapped around body

Sleep indicators:

- Slow breathing
- Drooping clover
- Small `Z` pixels
- Occasional ear twitch
- Tiny paw movement
- Flower bud gently closing

---

## 13. Reminder Behavior

Mallow should deliver reminders without appearing like a formal notification system.

Possible reminder animations:

- Holds a small sign
- Pushes a note into view
- Taps the screen
- Rings a tiny leaf bell
- Peeks out with a message
- Carries a pixel card in its mouth
- Sits beside the reminder bubble

Tone:

- Friendly
- Brief
- Slightly playful
- Never judgmental
- Never overly urgent unless the user marked the reminder as urgent

Example reminder language:

```text
Tiny reminder: time to drink some water.
You asked me to remind you about this.
Stretch break?
Your task is waiting. I guarded it.
This looked important, so I brought it back.
```

---

## 14. Fun-Fact Behavior

Mallow may occasionally provide:

- Animal facts
- Plant facts
- Science facts
- Language facts
- Space facts
- Technology facts
- Everyday curiosities

Presentation:

- Small speech bubble
- Tiny fact card
- Thought bubble
- Note carried in mouth
- Leaf-shaped card

Fun facts should be concise and optional.

Mallow should not repeatedly interrupt the user with facts during focused activity.

---

## 15. User Interaction Rules

### Single Click

Possible reactions:

- Look at cursor
- Blink
- Small meow
- Head tilt
- Paw tap
- Happy bounce

### Double Click

Possible reactions:

- Jump
- Spin
- Excited expression
- Chase cursor
- Enter playful mode

### Repeated Clicking

Reaction progression:

1. Curious
2. Playful
3. Slightly annoyed
4. Moves away
5. Peeks back later

The character should not react aggressively.

### Hover

Possible reactions:

- Eye tracking
- Clover tilting
- Tail flick
- Leaning closer

### Cursor Circles

Mallow may:

- Follow with its head
- Become dizzy
- Sit down
- Display a confused expression

### Cursor on Belly

Triggers belly-rub interaction only when Mallow is already in a valid belly-up pose.

### Dragging

Dragging should only be supported when clearly enabled.

During dragging:

- Mallow hangs softly
- Paws tuck inward
- Tail and clover lag behind
- Expression becomes surprised
- Character lands with a small bounce

---

## 16. Movement Around the Screen

Mallow may:

- Walk along the bottom edge
- Climb partially up side edges
- Sit in corners
- Peek from behind windows
- Move between active windows
- Follow the cursor briefly
- Avoid covering important interface controls
- Relocate when obstructing content

Movement should be semi-random but context-aware.

Avoid:

- Constant movement
- Covering form fields
- Blocking primary buttons
- Interrupting typing
- Appearing directly over critical notifications
- Repeatedly crossing the center of the screen

---

## 17. Screen-Edge Behaviors

### Bottom Edge

- Walk
- Sit
- Sleep
- Chase cursor
- Bat at UI elements
- Carry reminder signs

### Left or Right Edge

- Peek
- Climb
- Slide down
- Hang using front paws
- Watch cursor movement

### Top Edge

Use sparingly.

Possible actions:

- Tail hanging down
- Head peeking upside down
- Clover visible before the face
- Drop gently onto screen

---

## 18. Expression Consistency

All facial expressions must preserve:

- Original eye spacing
- Original nose placement
- Original cheek position
- Normal cat-ear structure
- Rounded head silhouette
- Small mouth scale

Do not:

- Add human teeth
- Add realistic lips
- Stretch the face excessively
- Change the head shape between moods
- Make the eyes hyper-detailed
- Replace ears with leaves
- Remove the clover sprout without a story-specific reason

---

## 19. Silhouette Consistency

Mallow should remain identifiable in solid silhouette through:

- Two normal triangular cat ears
- Round head
- Compact body
- Clover sprout
- Curved tail
- Flower-bud tail tip

At least three of these features should remain visible in every major pose.

---

## 20. Scale Rules

At very small sizes:

- Simplify the clover to three clear leaf clusters
- Reduce facial highlights
- Use fewer tail stripes
- Simplify the flower bud
- Keep cheek pixels
- Keep both ears distinct
- Preserve the clover and tail-tip silhouette

At large sizes:

- Add subtle fur clusters
- Add more leaf shading
- Add secondary animation
- Add paw-pad details
- Add slight bud texture

---

## 21. Sound Direction

Optional sound effects should be soft and unobtrusive.

Possible sounds:

- Tiny meow
- Short purr
- Soft chirp
- Leaf rustle
- Paw tap
- Gentle pop
- Sleepy sigh
- Tiny bell sound for reminders

Avoid:

- Loud notification sounds
- Realistic distressed animal sounds
- Repetitive meowing
- Sharp high-frequency effects

---

## 22. Dialogue Style

Mallow’s dialogue should be:

- Brief
- Curious
- Warm
- Slightly chaotic
- Occasionally sleepy
- Never formal
- Never judgmental

Example lines:

```text
What is that?
I found a fact.
You have been sitting for a while.
I was helping. Probably.
Can I chase that?
Tiny break?
I guarded your reminder.
I am not sleepy. I am thinking horizontally.
You moved the cursor. This is now a game.
I brought you a clover. It is emotionally important.
```

---

## 23. Character Boundaries

Mallow should never feel like:

- A corporate assistant
- A strict productivity manager
- A realistic cat simulation
- A generic anime mascot
- A human child in animal form
- A heavily detailed fantasy creature
- An aggressive gremlin
- A passive decorative sticker

The intended balance is:

```text
60% cat
20% plant
15% tiny monster
5% digital chaos
```

---

## 24. Required Sprite States

### Essential States

```text
idle_stand
idle_sit
idle_blink
idle_ear_twitch
idle_tail_flick
walk
run
turn
look_up
look_down
look_left
look_right
cursor_track
crouch
wiggle
pounce
land
happy
excited
curious
sleepy
annoyed
startled
kiss_approach
kiss
belly_roll
belly_rub
peek_left
peek_right
peek_bottom
hide
reminder
fun_fact
sleep_loaf
sleep_curl
wake_up
```

### Optional States

```text
groom
sneeze
stretch
yawn
chase_tail
slide_down
hang_from_edge
carry_note
knock_object
dizzy
proud
flower_bloom
zoomies
```

---

## 25. Animation Naming Convention

Use a consistent naming system:

```text
Mallow_[state]_[direction]_[variation]
```

Examples:

```text
Mallow_idle_front_01
Mallow_walk_right_01
Mallow_peek_left_01
Mallow_pounce_right_01
Mallow_sleep_curl_01
Mallow_reminder_front_01
```

Frame naming:

```text
Mallow_walk_right_01_f01
Mallow_walk_right_01_f02
Mallow_walk_right_01_f03
```

---

## 26. Directional Views

Recommended directions:

```text
Front
Front-left
Front-right
Left
Right
Back-left
Back-right
Back
```

For smaller projects, use:

```text
Front
Left
Right
Back
```

Mirroring may be used for left and right movement, but asymmetrical markings and tail stripes must be checked after mirroring.

---

## 27. Secondary Motion

Secondary movement is essential to Mallow’s softness.

Elements with delayed motion:

- Clover sprout
- Tail
- Flower bud
- Cheeks
- Belly
- Ears

Examples:

- The body stops before the clover stops.
- The tail follows turns with a slight delay.
- The flower bud bounces after landing.
- The belly compresses slightly when sitting.
- The ears settle after a jump.

---

## 28. Emotional Animation Language

Mallow communicates emotion primarily through:

1. Body posture
2. Tail
3. Ears
4. Clover
5. Eyes
6. Mouth
7. Effects

The face should not carry the entire expression.

---

## 29. Special Signature Animations

### The Clover Wiggle

Mallow crouches before pouncing.

- Rear body moves left and right
- Tail curves upward
- Flower bud shakes
- Clover bounces in the opposite rhythm
- Eyes remain fixed on the target

### The Kiss Trot

Mallow trots quickly toward the cursor or screen edge.

- Eyes closed near the final step
- Tail raised
- Clover swaying
- Small heart at contact

### The Belly Invitation

Mallow looks at the cursor, rolls onto its back, and reveals the clover mark.

- Front paws curl
- Back paws relax
- Tail taps once
- Eyes slowly close
- Clover rests sideways

### The Window Peek

Mallow first reveals its clover, then ears, then eyes.

This order makes the animation recognizable before the full face appears.

---

## 30. Design Do and Don’t

### Do

- Keep both ears as normal cat ears
- Keep the body rounded
- Preserve the clover sprout
- Preserve the flower-bud tail
- Use warm muted colors
- Use readable pixel clusters
- Animate with anticipation and follow-through
- Let the character pause between actions
- Keep reactions small and charming

### Don’t

- Replace an ear with a leaf
- Make the body tall or slim
- Use realistic cat anatomy
- Add excessive plant growth
- Add large clothing or armor
- Use neon or overly saturated colors
- Overload the sprite with texture
- Make every animation fast
- Let the character constantly interrupt the user
- Change the core palette between moods

---

## 31. Final Character Definition

Mallow is a warm cream-and-terracotta pixel cat with two normal cat ears, a three-leaf clover sprouting from its head, a clover mark on its chest, and a striped tail ending in a pink flower bud.

It is soft, rounded, curious, chaotic, sleepy, optimistic, affectionate, and slightly annoying.

Its most recognizable behaviors are:

- Tracking the cursor
- Peeking behind windows
- Walking along screen edges
- Wiggling before pouncing
- Trotting forward for kisses
- Rolling onto its back for belly rubs
- Holding reminder cards
- Falling asleep in corners
- Sharing unexpected fun facts

The character should always feel like a tiny living pet inhabiting the user’s screen—not merely an animated icon.
