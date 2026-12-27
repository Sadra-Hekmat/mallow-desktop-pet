# Mallow

**A tiny pixel cat, made to live on my girlfriend’s laptop.**

![Mallow, a cream and orange pixel cat with a clover on her head, reacting to clicks and giving kisses](docs/evidence/phase-6-affection-preview.gif)

I made Mallow for my girlfriend, so there’s always someone small and cute keeping her company while she’s on her laptop. Mallow is a **desktop pet**: a little animated character that lives on top of the screen, next to whatever you’re doing, with moods and habits of her own.

She’s part cat, part plant, with cream fur, orange stripes, a clover sprouting from her head and a flower bud at the tip of her tail. Mallow is only a working name. The first time the app opens, my girlfriend gets to adopt the cat and choose the real one.

**What Mallow does**

- Wanders around the desktop, sits, looks about and naps when she’s sleepy
- Watches the cursor, wiggles and pounces on it
- Comes over to give kisses and rolls over for belly rubs
- Gets grumpy if you click her too many times in a row
- Peeks in from the edges of the screen
- Brings reminders and small fun facts

She also knows when to behave. Focus mode stops the pouncing, kisses and reminders, sounds stay off until you turn them on, and she can be paused or hidden at any time. Everything stays on the laptop, with no account, no tracking and no internet needed.

## Status and setup

Windows is the first release target, and the app is in English.

**Phase 10: the Windows x64 release candidate is built and verified on the Mac.** Mallow walks, naps, plays, responds to clicks, gives kisses, offers her belly for rubs and peeks from the desktop edges. She can show reminders and share short curated facts with animated cards. Reduced motion keeps her still, and optional sound cues are muted by default. A private ZIP with a per-user installer is built by `npm run package:windows` and tested by the Windows CI workflow. Her laptop is the final check. See the report for the latest verification and pending Windows checks.

With Node 24 and npm, run `npm ci` once and `npm run dev` to open the two windows. On a fresh profile, Settings offers a name for the companion. Choose it or rename it at any time. The name is shown in Settings, the tray and cards. Click Mallow's body gently or hover calmly while she is awake. Calm hovers invite a kiss and, on a later visit, a belly rub. In the development Settings, **Kiss left**, **Kiss right** and **Belly invitation** trigger complete interaction sequences. Disable **Affection interactions** to turn off direct interaction or enable **Focus mode** to pause pointer play and affection. Choose **Edge peeks** to control spontaneous peeks and entrances. Development Settings includes **Peek left**, **Peek right** and **Peek bottom** for immediate testing. In **Reminders and fun facts**, add one-time or daily reminders, edit or delete them, and choose fact categories and a daily limit. The pet displays a card with Done, Snooze or Dismiss when a reminder is due. Focus mode defers reminders and facts. Choose a pet size, preferred monitor and corner, pause or hide the companion, and control pouncing, reminders and sound. Launch at login is opt-in in the packaged Windows app. Use **Quit** in Settings or the tray to close the app.

| I want to… | Open |
|---|---|
| See what works and what comes next | [Progress report](docs/development_report.md) |
| Preview animations | [Idle](docs/evidence/phase-2-idle-preview.gif) · [Motion](docs/evidence/phase-2-motion-preview.gif) · [Sleep and wake](docs/evidence/phase-3-sleep-preview.gif) · [Cursor play](docs/evidence/phase-5-cursor-preview.gif) · [Clicks and kisses](docs/evidence/phase-6-affection-preview.gif) · [Belly rubs](docs/evidence/phase-6-belly-preview.gif) · [Edge peeks](docs/evidence/phase-7-edges-preview.gif) · [Content](docs/evidence/phase-8-content-preview.gif) |
| Review the approved sprite and directions | [3× directional preview](docs/evidence/phase-1-directional-3x.png) |
| Preview the current app | [First-run adoption](docs/evidence/phase-9-adoption.png) · [Desktop settings](docs/evidence/phase-9-settings.png) · [Personalized card](docs/evidence/phase-9-personalized-card.png) · [Reduced motion](docs/evidence/phase-10-reduced-motion.png) |
| Give the next task to Sol | [Developer guide](DEV.md) |
| Follow the 11 phases | [Current plan](docs/plan.md) |
| Check the Windows build | [Windows test sheet](docs/windows-checks.md) |
| Look at the character | [Concept sheet](assets/source/references/Mallow.png) · [Character spec](docs/design/full-character-spec-v1-Mallow.md) · [Animation list](docs/design/animation-state-list-v1-Mallow.md) |

The old [technical plan](plan-v1.md) remains available for detailed examples. Use the current plan for decisions and task order.
