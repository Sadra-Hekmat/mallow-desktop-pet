/* global window, document */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

async function patch(settings, value) {
  return settings.evaluate(
    (patch) => window.companion.updateSettings(patch),
    value,
  );
}
async function snapshot(pet) {
  return pet.evaluate(() => window.petRuntime.getState());
}
async function waitClip(pet, clip) {
  await pet.waitForFunction(
    (value) => document.querySelector("canvas").dataset.clip === value,
    clip,
    { timeout: 10000, polling: 50 },
  );
}
async function cardPage(app) {
  for (let tries = 0; tries < 100; tries++) {
    const page = app
      .windows()
      .find((item) => item.url().endsWith("/content.html"));
    if (page) return page;
    await pause(100);
  }
  throw new Error("Missing content window");
}
function localMinute(now) {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
async function audibility(app) {
  return app.evaluate(() => globalThis.petAudioTrace.slice());
}

export async function verifyRelease(deps) {
  const profile = await mkdtemp(join(tmpdir(), "mallow-release-smoke-"));
  let run;
  try {
    await writeFile(
      join(profile, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay: false,
        focusMode: false,
        clickReactions: true,
        peekFrequency: "off",
      }),
    );
    run = await deps.launch(42, profile);
    const { app, errors } = run;
    const { pet, settings } = await deps.windows(app);
    await app.evaluate(({ BrowserWindow, screen }) => {
      globalThis.petAudioTrace = [];
      globalThis.cursorReads = 0;
      const pet = BrowserWindow.getAllWindows().find((win) =>
        win.webContents.getURL().endsWith("/pet.html"),
      );
      pet.webContents.on("audio-state-changed", (event) =>
        globalThis.petAudioTrace.push({
          audible: event.audible,
          at: Date.now(),
        }),
      );
      screen.getCursorScreenPoint = () => {
        globalThis.cursorReads++;
        return { x: -10000, y: -10000 };
      };
    });
    assert.equal((await snapshot(pet)).muted, true);
    // Interrupt a real native edge sequence with reduced motion.
    await settings.evaluate(() => window.companion.preview.triggerEdge("left"));
    await waitClip(pet, "edge_hide_left");
    assert.equal((await snapshot(pet)).edgeActive, "left");
    await settings.getByRole("switch", { name: "Reduced motion" }).click();
    await pet.waitForFunction(
      () =>
        document.querySelector("canvas").dataset.edge === "none" &&
        ["idle_stand", "idle_breathe"].includes(
          document.querySelector("canvas").dataset.clip,
        ),
    );
    const reduced = await snapshot(pet);
    assert.equal(reduced.reducedMotion, true);
    assert.equal(reduced.edgeActive, null);
    assert.deepEqual(reduced.walkDirections, []);
    assert.deepEqual(reduced.edgeDirections, []);
    const safe = (await deps.bounds(app)).actual;
    const readsBefore = await app.evaluate(() => globalThis.cursorReads);
    await patch(settings, { cursorPlay: true, peekFrequency: "frequent" });
    assert.equal(
      await pet.evaluate(async () => {
        const { playRevision } = await window.petRuntime.getState();
        return window.petRuntime.sampleCursor(playRevision);
      }),
      null,
    );
    assert.equal(
      await pet.evaluate(async () => {
        const { movementRevision } = await window.petRuntime.getState();
        return window.petRuntime.walk("right", movementRevision);
      }),
      false,
    );
    await pause(700);
    assert.deepEqual((await deps.bounds(app)).actual, safe);
    assert.equal(await app.evaluate(() => globalThis.cursorReads), readsBefore);
    // Content is still usable in the reduced-motion mode, without the pet's sign animation.
    await settings.evaluate(
      (dueAt) =>
        window.companion.content.add({
          title: "Sample reduced reminder",
          repeat: "none",
          dueAt,
        }),
      localMinute(Date.now() - 60000),
    );
    const card = await cardPage(app);
    await card
      .getByRole("heading", { name: "Sample reduced reminder" })
      .waitFor();
    assert.ok(
      !(await pet.locator("canvas").getAttribute("data-clip")).startsWith(
        "reminder_",
      ),
    );
    await card.getByRole("button", { name: "Done" }).click();
    await pause(1900);
    assert.deepEqual(await audibility(app), []);
    await settings
      .locator('section[aria-labelledby="surface-title"]')
      .screenshot({ path: "dist/phase-10-reduced-motion.png" });
    await deps.quitByTray(app);
    run = await deps.launch(42, profile);
    const second = await deps.windows(run.app);
    assert.equal((await snapshot(second.pet)).reducedMotion, true);
    // Unmute explicitly and observe a real renderer-produced sound, not a settings preview.
    await patch(second.settings, {
      reducedMotion: false,
      cursorPlay: false,
      peekFrequency: "off",
      muted: false,
      volume: 100,
    });
    await second.settings.evaluate(() =>
      window.companion.setCorner("bottom-left"),
    );
    await run.app.evaluate(({ BrowserWindow }) => {
      globalThis.petAudioTrace = [];
      const pet = BrowserWindow.getAllWindows().find((win) =>
        win.webContents.getURL().endsWith("/pet.html"),
      );
      pet.webContents.on("audio-state-changed", (event) =>
        globalThis.petAudioTrace.push({
          audible: event.audible,
          at: Date.now(),
        }),
      );
    });
    await second.settings.evaluate(() =>
      window.companion.preview.triggerAffection("kiss-right"),
    );
    await waitClip(second.pet, "kiss");
    for (
      let i = 0;
      i < 60 && !(await audibility(run.app)).some((event) => event.audible);
      i++
    )
      await pause(50);
    const trace = await audibility(run.app);
    assert.ok(
      trace.some((event) => event.audible),
      "Unmuted kiss cue must reach Electron audio output",
    );
    await patch(second.settings, { muted: true });
    await pause(750);
    assert.equal(
      await run.app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((win) => win.webContents.getURL().endsWith("/pet.html"))
          .webContents.isCurrentlyAudible(),
      ),
      false,
    );
    await pause(8000);
    await second.settings.evaluate(() =>
      window.companion.setCorner("bottom-right"),
    );
    await second.settings.evaluate(() =>
      window.companion.preview.triggerAffection("kiss-left"),
    );
    await waitClip(second.pet, "kiss");
    await pause(700);
    const mutedTrace = await audibility(run.app);
    assert.equal(
      mutedTrace.filter((event) => event.audible).length,
      trace.filter((event) => event.audible).length,
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(run.errors, []);
    await deps.quitByTray(run.app);
    await writeFile(
      "dist/phase-10-release-smoke.json",
      JSON.stringify(
        {
          result: "pass",
          reducedMotion: true,
          blockedMovementAndSampling: true,
          contentCardWithoutAnimation: true,
          reducedMotionRestored: true,
          audioOutputDetected: true,
          muteStopsOutput: true,
          audioTrace: mutedTrace,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(profile, { recursive: true, force: true });
  }
}
