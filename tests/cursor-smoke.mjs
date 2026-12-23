/* global window, document, MutationObserver, console */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

async function installCursorFixture(app, direction, idleSeconds = 10) {
  await app.evaluate(
    ({ BrowserWindow, screen, powerMonitor }, fixture) => {
      const pet = BrowserWindow.getAllWindows().find((win) =>
        win.webContents.getURL().endsWith("/pet.html"),
      );
      const bounds = pet.getBounds();
      const display = screen.getDisplayMatching(bounds);
      // A fixed synthetic point near the 3x sprite pivot. Never move the real pointer.
      globalThis.mallowCursorFixture = {
        point: {
          x: bounds.x + 96 + (fixture.direction === "left" ? -130 : 130),
          y: bounds.y + 167,
        },
        idleSeconds: fixture.idleSeconds,
        reads: 0,
        crossDisplay: false,
      };
      screen.getCursorScreenPoint = () => {
        globalThis.mallowCursorFixture.reads += 1;
        return { ...globalThis.mallowCursorFixture.point };
      };
      screen.getDisplayNearestPoint = () =>
        globalThis.mallowCursorFixture.crossDisplay
          ? { ...display, id: display.id + 1 }
          : display;
      powerMonitor.getSystemIdleTime = () =>
        globalThis.mallowCursorFixture.idleSeconds;
    },
    { direction, idleSeconds },
  );
}

function updateFixture(app, values) {
  return app.evaluate(
    (_electron, patch) => Object.assign(globalThis.mallowCursorFixture, patch),
    values,
  );
}

function cursorReads(app) {
  return app.evaluate(() => globalThis.mallowCursorFixture.reads);
}

async function recordClips(pet) {
  await pet.evaluate(() => {
    const canvas = document.querySelector("canvas");
    window.cursorTrace = [];
    const capture = () => {
      const state = {
        clip: canvas.dataset.clip,
        primary: canvas.dataset.primary,
        pivot: canvas.dataset.pivot,
      };
      if (window.cursorTrace.at(-1)?.clip !== state.clip)
        window.cursorTrace.push(state);
    };
    new MutationObserver(capture).observe(canvas, { attributes: true });
    capture();
  });
}

async function waitForClip(pet, clip) {
  try {
    await pet.waitForFunction(
      (id) => window.cursorTrace.some((state) => state.clip === id),
      clip,
      { polling: 50, timeout: 35000 },
    );
  } catch (error) {
    console.log("Cursor trace:", await pet.evaluate(() => window.cursorTrace));
    throw error;
  }
}

async function waitForIdleAfter(pet, after) {
  await pet.waitForFunction(
    (id) => {
      const i = window.cursorTrace.findIndex((state) => state.clip === id);
      return (
        i >= 0 &&
        window.cursorTrace
          .slice(i + 1)
          .some((state) => state.clip === "idle_stand")
      );
    },
    after,
    { polling: 50, timeout: 10000 },
  );
}

async function setSwitch(settings, label, enabled) {
  const control = settings.getByRole("switch", { name: label });
  if ((await control.getAttribute("aria-checked")) !== String(enabled))
    await control.click();
  await control.and(settings.locator(`[aria-checked="${enabled}"]`)).waitFor();
}

async function assertNoObservation(app, pet) {
  const before = await cursorReads(app);
  const result = await pet.evaluate(async () => {
    const { playRevision } = await window.petRuntime.getState();
    return window.petRuntime.sampleCursor(playRevision);
  });
  assert.equal(result, null);
  await pause(900);
  assert.equal(
    await cursorReads(app),
    before,
    "Blocked cursor play must not sample the pointer",
  );
}

async function withProfile(deps, direction, seed, callback) {
  const path = await mkdtemp(join(tmpdir(), "mallow-cursor-"));
  let run;
  try {
    const corner = direction === "left" ? "bottom-right" : "bottom-left";
    await writeFile(
      join(path, "placement.json"),
      JSON.stringify({ version: 1, corner }),
    );
    await writeFile(
      join(path, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay: true,
        focusMode: false,
        clickReactions: false,
        peekFrequency: "off",
      }),
    );
    run = await deps.launch(seed, path);
    const pages = await deps.windows(run.app);
    return await callback({ ...pages, run, path, direction });
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(path, { recursive: true, force: true });
  }
}

async function verifyLanding(deps, direction, miss) {
  // The seeded first directional attempt misses every fourth seed.
  return withProfile(
    deps,
    direction,
    miss ? 8 : 7,
    async ({ pet, settings, run }) => {
      const { app, errors } = run;
      const start = (await deps.bounds(app)).actual;
      assert.equal(
        await settings
          .getByRole("switch", { name: "Cursor play" })
          .getAttribute("aria-checked"),
        "true",
      );
      await installCursorFixture(app, direction);
      await recordClips(pet);
      const landing = miss ? "pounce_land_miss" : "pounce_land_success";
      await waitForClip(pet, "hunt_wiggle");
      assert.deepEqual((await deps.bounds(app)).actual, start);
      await waitForClip(pet, landing);
      await waitForIdleAfter(pet, landing);
      const arrived = (await deps.bounds(app)).actual;
      const target = Math.round(
        start.x + (direction === "left" ? -98 : 98) * (miss ? 0.6 : 1),
      );
      assert.deepEqual(arrived, { ...start, x: target });
      const trace = await pet.evaluate(() => window.cursorTrace);
      const expected = [
        "cursor_notice",
        `cursor_track_${direction}`,
        "hunt_focus",
        "hunt_crouch",
        "hunt_wiggle",
        `pounce_${direction}`,
        landing,
        "idle_stand",
      ];
      let previous = -1;
      for (const clip of expected) {
        const index = trace.findIndex(
          (entry, i) => i > previous && entry.clip === clip,
        );
        assert.ok(index > previous, `Missing or misordered ${clip}`);
        assert.equal(trace[index].pivot, "96,177");
        if (clip !== "idle_stand")
          assert.equal(trace[index].primary, "playing");
        previous = index;
      }
      const reads = await cursorReads(app);
      await pause(1200);
      assert.equal(
        await cursorReads(app),
        reads,
        "Cooldown should stop further sampling",
      );
      assert.deepEqual((await deps.bounds(app)).actual, arrived);
      assert.deepEqual(errors, []);
      await deps.quitByTray(app);
      console.log(
        `PASS: native ${direction} ${miss ? "intentional miss" : "hit"} sequence, bounded landing, recovery and observation cooldown.`,
      );
      return {
        direction,
        result: miss ? "miss" : "hit",
        travelledDIP: arrived.x - start.x,
        reads,
        trace,
      };
    },
  );
}

async function verifyCrossDisplay(deps) {
  return withProfile(deps, "left", 7, async ({ pet, run }) => {
    const { app, errors } = run;
    const start = (await deps.bounds(app)).actual;
    await installCursorFixture(app, "left");
    await recordClips(pet);
    await waitForClip(pet, "hunt_wiggle");
    await updateFixture(app, { crossDisplay: true });
    await waitForIdleAfter(pet, "hunt_wiggle");
    const trace = await pet.evaluate(() => window.cursorTrace);
    assert.ok(!trace.some((entry) => entry.clip.startsWith("pounce_")));
    assert.deepEqual((await deps.bounds(app)).actual, start);
    assert.deepEqual(errors, []);
    await deps.quitByTray(app);
    console.log(
      "PASS: a pointer leaving the selected display aborts anticipation before native movement.",
    );
    return { result: "cross-display cancellation", trace };
  });
}

async function verifyControls(deps) {
  return withProfile(deps, "left", 7, async ({ pet, settings, run, path }) => {
    const { app, errors } = run;
    await installCursorFixture(app, "left", 0);
    await assertNoObservation(app, pet);

    await setSwitch(settings, "Cursor play", false);
    await updateFixture(app, { idleSeconds: 10 });
    await assertNoObservation(app, pet);
    await setSwitch(settings, "Focus mode", true);
    await setSwitch(settings, "Cursor play", true);
    await assertNoObservation(app, pet);
    await setSwitch(settings, "Focus mode", false);

    await deps.trayClick(app, "hide");
    await assertNoObservation(app, pet);
    await deps.trayClick(app, "show");
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit("suspend"));
    await assertNoObservation(app, pet);
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit("resume"));

    const selector = settings.getByLabel("Choose an animation");
    const playButton = settings.getByRole("button", {
      name: "Play",
      exact: true,
    });
    await selector.selectOption("idle_stand");
    await playButton.click();
    await pet.locator('canvas[data-behavior-mode="preview"]').waitFor();
    await assertNoObservation(app, pet);
    await selector.selectOption("");
    await playButton.click();
    await pet.locator('canvas[data-behavior-mode="automatic"]').waitFor();

    await recordClips(pet);
    await waitForClip(pet, "hunt_wiggle");
    const start = (await deps.bounds(app)).actual;
    await setSwitch(settings, "Focus mode", true);
    await waitForIdleAfter(pet, "hunt_wiggle");
    await assertNoObservation(app, pet);
    assert.deepEqual((await deps.bounds(app)).actual, start);
    const trace = await pet.evaluate(() => window.cursorTrace);
    assert.ok(!trace.some((entry) => entry.clip.startsWith("pounce_")));
    await setSwitch(settings, "Cursor play", false);
    await settings.screenshot({ path: "dist/phase-5-settings.png" });
    const savedSettings = JSON.parse(
      await readFile(join(path, "settings.json"), "utf8"),
    );
    assert.deepEqual(
      Object.fromEntries(
        [
          "version",
          "cursorPlay",
          "focusMode",
          "clickReactions",
          "peekFrequency",
        ].map((key) => [key, savedSettings[key]]),
      ),
      {
        version: 1,
        cursorPlay: false,
        focusMode: true,
        clickReactions: false,
        peekFrequency: "off",
      },
    );
    assert.deepEqual(errors, []);
    await deps.quitByTray(app);

    const restarted = await deps.launch(7, path);
    try {
      const pages = await deps.windows(restarted.app);
      assert.equal(
        await pages.settings
          .getByRole("switch", { name: "Cursor play" })
          .getAttribute("aria-checked"),
        "false",
      );
      assert.equal(
        await pages.settings
          .getByRole("switch", { name: "Focus mode" })
          .getAttribute("aria-checked"),
        "true",
      );
      await installCursorFixture(restarted.app, "left");
      await assertNoObservation(restarted.app, pages.pet);
      await deps.quitByTray(restarted.app);
    } finally {
      if (
        restarted.child.exitCode === null &&
        restarted.child.signalCode === null
      )
        await restarted.app.close();
    }
    console.log(
      "PASS: activity, opt-out, focus, hidden, suspend and preview block pointer reads; focus aborts a wiggle and both settings persist.",
    );
    return { result: "sampling controls and persistence", trace };
  });
}

export async function verifyCursorPlay(deps) {
  const evidence = [];
  evidence.push(await verifyLanding(deps, "left", false));
  evidence.push(await verifyLanding(deps, "right", true));
  evidence.push(await verifyCrossDisplay(deps));
  evidence.push(await verifyControls(deps));
  await writeFile(
    "dist/phase-5-cursor.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
}
