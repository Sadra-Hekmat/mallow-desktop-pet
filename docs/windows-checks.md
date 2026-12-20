# Windows verification sheet

**Current status — pending.** Only the recipient’s Windows laptop is available for physical acceptance. Keep the gift private. Use a CI run for early feedback when available. Run this sheet on the actual laptop when appropriate. Do not install tools on her laptop without permission.

## Evidence to record

Use one row per build. Keep usernames, device identifiers, reminder text and desktop contents out of the report.

| Date | Commit or package hash | Windows version and architecture | Display scale | Test type | Result and issue |
|---|---|---|---|---|---|
| Pending | — | Unknown | Unknown | CI | No hosted run |
| Pending | — | Unknown | Unknown | Laptop | Not tested |

## Foundation check

On a Windows development machine with Node 24, run `npm ci`, `npm run check` and `npm run smoke` in order. Check that the last command terminates with PASS. In the development animation preview, confirm the 21 clips can play and the automatic routine sits, sleeps and wakes. Hiding must stop rendering and needs progression, and showing must resume. Verify system suspend/resume without a catch-up burst, and restart restores the local needs snapshot. Run `npm start` and toggle Show surface outline. With a normal editor beneath the lower-right corner, click through transparent padding. Confirm the editor receives the click, the pet has no title bar and the outline stays visible above the editor. Move to each corner and restart to verify restoration. Open the actual tray menu, hide/show, close and reopen Settings, then Quit from the tray. Check Task Manager for leftover app processes. A smoke run exercises the actual tray menu callbacks but cannot prove physical click routing or Windows taskbar behavior.

## Final gift check on the laptop

Use the packaged build from P10.2. No development tools should be needed. Mark each item only after observation.

- [ ] Record the build hash, architecture, scaling and OS. Open offline. Check publisher and any OS warnings before continuing. Stop if blocked.
- [ ] Choose a name on a test profile, restart and verify persistence. Keep the recipient’s first real launch available for her to name the cat.
- [ ] Watch for ten minutes with a test reminder and a fact due. Observe multiple idles, cursor awareness, a full wiggle and pounce, click reaction, sleep and wake, one reminder and a fun fact. Use controlled timing for the test profile and record any behavior missed.
- [ ] Trigger a kiss and a belly invitation. Check gentle rub, leaving the area and return to idle. Confirm padding passes clicks to an editor and the body reacts.
- [ ] Test daily reminder, snooze, complete, dismiss, quiet mode and disabled facts. Confirm no unwanted repeats after sleep and resume.
- [ ] Verify tray hide/show, pause, quit, position reset, opt-in login launch and restore. Check taskbar clearance, scale changes and secondary display removal if available. Mark unavailable hardware untested.
- [ ] Verify mute, keyboard navigation and reduced motion. Record two-hour resource observations and any crashes or blocked input.
- [ ] On test data, test rollback, profile restore and uninstall. Record failures and retest against a new build. No sign-off until critical checks pass.
