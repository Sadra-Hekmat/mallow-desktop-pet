# Windows verification sheet

**Current status — CI passed, laptop pending.** Target: Windows x64. Desktop run #3 in the private repository passed all three jobs on 27 December. Use that run's `Mallow-win32-x64` artifact for the laptop. Only the recipient’s Windows laptop is available for physical acceptance.

## Evidence to record

Use one row per build. Keep usernames, device identifiers, reminder text and desktop contents out of the report.

| Date | Commit or package hash | Windows version and architecture | Display scale | Test type | Result and issue |
|---|---|---|---|---|---|
| 23 December 2026 | Commit `11bf21b`, ZIP SHA-256 `005923572b64f924d908028e53e6134fd5fc5b91a283d4a05a48dac6641e5fd5` | Windows Server 2025, x64 | Runner default | CI: verify, package, windows-package | Both package jobs and the development check passed. Development smoke failed. Executable status `NotSigned`. [First run](https://github.com/Sadra-Hekmat/Setare-pet/actions/runs/51292669823) |
| 27 December 2026 | Commit `612cf34`, ZIP SHA-256: record from the run #3 `.sha256` file | windows-latest, x64 | Runner default | CI: verify, package, windows-package (run #3, manual, private) | All three jobs passed in 6 min 8 s. |
| Pending | — | Unknown, x64 | Unknown | Laptop | Not tested |

## Windows CI (before the laptop)

Push to the private GitHub repository and open the **Desktop** workflow run. All three jobs must be green:

- **verify** — `npm run check` and the full `npm run smoke` on a Windows desktop session.
- **package** — x64 ZIP built from the checksum-verified official Electron runtime.
- **windows-package** — ZIP hash check, installer tests under Windows PowerShell 5.1, real per-user install, packaged smoke (packaged mode, no DevTools or dev bridge, no network requests, naming, the exact login Run value and its removal, tray quit, relaunch), then update, rollback with restore and uninstall with remove.

Record the run URL, commit and ZIP SHA-256 in the evidence table. CI cannot show physical click routing, sound on real speakers, real sign-out/sign-in, sleep or the laptop’s display scaling. Those stay in the laptop sections below.

## Before installing on the laptop

1. On her laptop open **Windows Security → App & browser control → Smart App Control**. If it is **On**, Windows will block the unsigned app with no override. Stop and decide about a code-signing certificate. Do not turn Smart App Control off for the gift. If it is **Off** or **Evaluation**, continue.
2. Download the `Mallow-win32-x64` artifact from the green CI run on your own computer. Copy the inner ZIP and its `.sha256` file to the laptop with a USB stick. Files downloaded through a browser on Windows are marked and trigger SmartScreen for unsigned apps.
3. In PowerShell on the laptop run `Get-FileHash .\Mallow-0.1.0-win32-x64.zip -Algorithm SHA256` and compare it with the `.sha256` file. Stop if it differs.
4. Extract the whole ZIP. Right-click `Mallow.ps1`, choose **Show more options → Run with PowerShell**, read the result and press Enter. If any Windows warning appears, record its exact text and stop.

## Foundation check on a Windows development machine

On a Windows development machine with Node 24, run `npm ci`, `npm run check` and `npm run smoke` in order. Check that the last command terminates with PASS. In the development animation preview, confirm the 76 clips can play and the automatic routine walks, plays, peeks, sits, sleeps and wakes. Hiding must stop rendering, movement, pointer observation, input capture and needs progression, and showing must resume the routine. Verify system suspend/resume without a catch-up burst, and restart restores the local needs snapshot and interaction preferences. Run `npm start` and toggle Show surface outline. With a normal editor beneath the lower-right corner, click through transparent padding. Confirm the editor receives the click and the pet has no title bar. Move to each corner and restart to verify restoration. Open the actual tray menu, hide/show, close and reopen Settings, then Quit from the tray. Check Task Manager for leftover app processes. A smoke run exercises the actual tray menu callbacks but cannot prove physical click routing or Windows taskbar behavior.

## Desktop movement check

- [ ] Observe both directions in Automatic routine. The turn finishes before the corresponding native walk starts, and the pet rests at the target. During a walk, hide/show and use Reset position. Check that movement stops and reset returns to the chosen corner.
- [ ] Observe a walk with taskbar placement and display scaling at 100%, 125% and 150% where available. Confirm that the whole window and its fixed sprite pivot stay in the usable area. Change scale or taskbar position while moving and verify recovery.
- [ ] If a secondary display is available, set it as the primary display for the test, start the pet and test its removal. Confirm the pet returns to a visible corner on an available display. Record unavailable display hardware as untested. The Mac smoke simulates selected-display removal and work-area changes.
- [ ] Suspend the actual Windows machine during a walk and resume. Confirm no jump, catch-up burst, or continued interrupted walk. Select a walk/run preview and confirm it plays in place.

## Cursor play check

- [ ] With Cursor play on and Focus mode off, rest the pointer near an awake Mallow on the active display. Observe notice, direction tracking, crouch, wiggle, pounce and landing. Move the pointer freely and check that input remains under OS control.
- [ ] Type in a normal editor or move the pointer continuously near Mallow. Confirm cursor play is suppressed during recent activity. Stop during anticipation and change displays if available. Confirm that Mallow cancels the pounce when the target leaves her display.
- [ ] Disable Cursor play and test with Focus mode off. Re-enable Cursor play and enable Focus mode. In each case observe a blocked play attempt and restart to confirm both preferences persist independently. Test focus or hide during an active wiggle.
- [ ] Observe a play cooldown, a miss and recovery. Confirm previews stay in place and pounces stay in the usable area at available display scales. The Mac smoke uses a synthetic pointer and native window movement. Record actual pointer and activity behavior on the Windows laptop.

## Affection and native input check

- [ ] Keep a normal editor beneath the companion. Click transparent border and internal transparent gaps at multiple places and verify the editor receives every click. Click an opaque body pixel and verify Mallow reacts while the editor keeps keyboard focus. Check small and scaled displays, rapid boundary crossing, stationary hover, and the window shape or dynamic fallback. The Mac smoke exercises the native input adapter with synthetic local events. Actual click routing remains pending.
- [ ] Click gently, then repeatedly. Observe friendly and annoyed reactions, input release after repeated clicks and recovery. Enable Focus mode and disable Affection interactions separately, then hide and show during each interaction. Verify input immediately returns to the editor and no focus is stolen.
- [ ] Hover calmly while cursor play and affection are enabled. Observe kiss approach from each direction, heart contact and recovery. Use the development test triggers when necessary. Interrupt with focus and hide during approach. The pointer must remain freely usable.
- [ ] Trigger a belly invitation, stroke within the pale belly and outside it, observe light/happy/bliss and overstimulation, then move out or wait for timeout. Verify roll-away and return to sitting. Confirm all padding and belly motion remain click-through. Verify the interaction preferences persist across restart.

## Desktop edge behavior check

- [ ] In development Settings, trigger Peek left, Peek right and Peek bottom. Verify the clover, ears and eyes emerge at the usable desktop boundary. Watch retreat, the brief hidden interval, full return and corner sitting. Confirm the native window stays inside the usable area and the pointer remains free.
- [ ] Enable Focus mode mid-peek, use Reset position mid-retreat and change display scale or work area. If available, disconnect the active display during retreat. Observe a safe visible recovery and preferred-corner reset. Mark unavailable hardware untested.
- [ ] Test Occasional, Frequent and Off, restart and verify the preference persists. Test startup/show entrances with peeks enabled and with Off. Observe at least 60 seconds between frequent autonomous peeks and 120 seconds between occasional peeks.

## Reminders and facts check

- [ ] Create a one-time reminder and a daily reminder. Confirm the card appears near Mallow, the sign and wait poses play, and keyboard and pointer access work without stealing focus. Observe Done, Snooze and Dismiss, including release of input after the card closes.
- [ ] Sleep and resume with two overdue reminders. Confirm a single quiet overdue prompt and next daily scheduling. Restart and confirm acted occurrences remain handled. Change local time zone if practical.
- [ ] With Mallow hidden, verify a generic notification has no personal title or note. Enable Focus mode and verify no reminder or fact interrupts. Disable facts and confirm the preference survives restart; enable only one category and verify the configured limit.

## Adoption and preferences check

- [ ] Use a temporary profile, confirm fresh naming, Unicode/markup-like names, rename and restored name in Settings, tray and cards. Keep the recipient’s real first launch unadopted.
- [ ] Test 2×, 3× and 4× sizes, fixed pivot and body/padding click routing. Change preferred monitor where available, disconnect and reconnect it. Verify the fallback and restoration.
- [ ] Pause while a walk, peek or reminder is active. Verify a visible idle frame, no input capture or content interruption, and that pause survives restart. Resume from tray with Settings closed.
- [ ] Toggle Always on top, cursor play, Pounce at pointer, reminders, facts, mute and sound volume. Confirm the Focus shortcut works and does not conflict with existing shortcuts.
- [ ] In the installed Windows app, confirm launch at login starts disabled. Enable it and sign out/in with a test profile, then disable it and verify Windows startup settings no longer launch it. Test installer keep/remove choices on synthetic data.

## Final gift check on the laptop

Use the packaged build from P10.2. The foundation check and explicit animation preview triggers above apply to the development build. On the laptop, observe the packaged animations as they occur through normal play. Windows Settings, Task Manager and the ZIP’s PowerShell installer cover the OS checks. Mark each item only after observation.

- [ ] Record the build hash, architecture, scaling and OS. Open offline. Check publisher and any OS warnings before continuing. Stop if blocked.
- [ ] Choose a name on a test profile, restart and verify persistence. Keep the recipient’s first real launch available for her to name the cat.
- [ ] Watch for ten minutes with a test reminder due. Observe multiple idles, cursor awareness, a full wiggle and pounce, click reaction, sleep and wake, and one reminder. Record any behavior missed and continue observing during the two-hour run.
- [ ] Observe a fact during the two-hour run. The first fact becomes eligible after 30 minutes on a fresh profile. Leave facts enabled, turn Focus off, clear any reminder card and let the laptop sit without recent input after the fact becomes due.
- [ ] With cursor play and affection enabled and reduced motion off, hold the pointer calmly near the awake cat. Move away and re-enter after the 45-second cooldown to observe both a kiss and a belly invitation. Check gentle rub, leaving the area and return to idle. Confirm padding passes clicks to an editor and the body reacts.
- [ ] Test daily reminder, snooze, complete, dismiss, quiet mode and disabled facts. Confirm no unwanted repeats after sleep and resume.
- [ ] Verify tray hide/show, pause, quit, position reset, opt-in login launch and restore. Check taskbar clearance, scale changes and secondary display removal if available. Mark unavailable hardware untested.
- [ ] Verify mute, keyboard navigation and reduced motion. During the two-hour run, record the Mallow process group’s CPU and memory from Task Manager during quiet periods and active play. Include wake behavior, responsiveness, crashes and blocked input. Investigate sustained idle CPU above 3% or continuous memory growth.
- [ ] On test data, quit from the tray, rerun the ZIP installer to create a previous installation and a save checkpoint, then change the test name. Quit, run the rollback command below and verify the previous name. Quit and test uninstall with keep, then reinstall and verify the name survives. Use the hand-over reset to test removal. Record failures and retest against a new build. Sign off after critical checks pass.

```powershell
& "$env:LOCALAPPDATA\Mallow-Gift\Mallow.ps1" -Action Rollback -Saves restore
& "$env:LOCALAPPDATA\Mallow-Gift\Mallow.ps1" -Action Uninstall -Data keep
```

## Hand-over reset

After testing on her laptop, remove every test save so her first launch still offers naming:

1. Disable **Launch at login** in Settings and Quit from the tray.
2. Run `& "$env:LOCALAPPDATA\Mallow-Gift\Mallow.ps1" -Action Uninstall -Data remove` and confirm it reports removal.
3. Install the same tested ZIP again with **Run with PowerShell**. Do not open Mallow afterwards, or quit it without choosing a name.
4. Confirm `%APPDATA%\Mallow` contains no `settings.json` with a test name and that no `com.sadra.mallow` entry remains under Startup apps.
