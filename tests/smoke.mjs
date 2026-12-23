/* global window, getComputedStyle, document, AbortSignal, console, process, MutationObserver */
import { _electron as electron } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { mkdtemp, rm, readFile, writeFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { verifyCursorPlay } from "./cursor-smoke.mjs";
import { verifyAffection } from "./affection-smoke.mjs";
import { verifyEdgeBehavior } from "./edge-smoke.mjs";
import { verifyContent } from "./content-smoke.mjs";
import { verifyAdoption } from "./adoption-smoke.mjs";
import { verifyRelease } from "./release-smoke.mjs";

const profile = await mkdtemp(join(tmpdir(), "mallow-smoke-"));
const trayModule = resolve("dist/desktop/tray-menu.js");

async function launch(seed = 42, dataPath = profile) {
  const app = await electron.launch({
    args: [".", "--user-data-dir=" + dataPath, "--mallow-seed=" + seed],
    timeout: 30000,
  });
  const errors = [];
  app.on("window", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  return { app, errors, child: app.process() };
}

async function windows(app) {
  const end = Date.now() + 15000;
  while (
    Date.now() < end &&
    !["pet", "settings"].every((name) =>
      app.windows().some((page) => page.url().endsWith("/" + name + ".html")),
    )
  )
    await pause(100);
  const pet = app.windows().find((page) => page.url().endsWith("/pet.html"));
  const settings = app
    .windows()
    .find((page) => page.url().endsWith("/settings.html"));
  assert.ok(
    pet && settings,
    "Missing windows: " + app.windows().map((page) => page.url()),
  );
  pet.setDefaultTimeout(7500);
  settings.setDefaultTimeout(7500);
  await pet.locator("canvas[data-clip][data-pose]").waitFor();
  await settings.getByRole("button", { name: "Bottom left" }).waitFor();
  return { pet, settings };
}

async function bounds(app) {
  return app.evaluate(({ BrowserWindow, screen }) => {
    const pet = BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().endsWith("/pet.html"),
    );
    const area = screen.getPrimaryDisplay().workArea;
    return {
      actual: pet.getBounds(),
      area,
      visible: pet.isVisible(),
      top: pet.isAlwaysOnTop(),
      focusable: pet.isFocusable(),
    };
  });
}

async function verifyCorner(app, corner) {
  const { actual, area, top, focusable } = await bounds(app);
  const size = Math.min(192, area.width, area.height);
  assert.deepEqual(actual, {
    x:
      area.x +
      (corner === "bottom-left"
        ? Math.min(24, Math.max(0, area.width - size))
        : Math.max(0, area.width - size - 24)),
    y: area.y + Math.max(0, area.height - size - 24),
    width: size,
    height: size,
  });
  assert.equal(top, true);
  assert.equal(focusable, false);
}

async function trayClick(app, id) {
  await app.evaluate(
    (_electron, { modulePath, id }) => {
      // Resolve the existing main-process CommonJS module in the debugger.
      const loadLocal = process
        .getBuiltinModule("module")
        .createRequire(modulePath);
      const menu = loadLocal(modulePath).currentTrayMenu();
      const item = menu.getMenuItemById(id);
      if (!item || !item.enabled)
        throw new Error("Missing/disabled tray action " + id);
      item.click(item, undefined, {});
    },
    { modulePath: trayModule, id },
  );
}

async function quitByTray(app) {
  const exited = once(app.process(), "exit", {
    signal: AbortSignal.timeout(10000),
  });
  // An IPC evaluation can close before its result returns when Quit succeeds.
  await trayClick(app, "quit").catch(() => {});
  const [code] = await exited;
  assert.equal(code, 0);
}

async function verifyAnimations(app, pet, settings) {
  const manifest = JSON.parse(
    await readFile("assets/atlases/clips.json", "utf8"),
  );
  const canvas = pet.locator("canvas");
  const selector = settings.getByLabel("Choose an animation");
  await selector.waitFor();
  assert.deepEqual(
    await selector
      .locator("option")
      .evaluateAll((options) => options.map((option) => option.value)),
    ["", ...manifest.clips.map((clip) => clip.id)],
  );
  const invalid = await settings.evaluate(async () => {
    try {
      await window.companion.preview.play("unknown_clip");
      return false;
    } catch {
      return true;
    }
  });
  assert.equal(invalid, true);
  await pet.evaluate(() => {
    const canvas = document.querySelector("canvas");
    window.animationTrace = [];
    const capture = () =>
      window.animationTrace.push({
        clip: canvas.dataset.clip,
        pose: canvas.dataset.pose,
        index: Number(canvas.dataset.frameIndex),
        pivot: canvas.dataset.pivot,
      });
    new MutationObserver(capture).observe(canvas, { attributes: true });
    capture();
  });
  const expectedPivot = await canvas.getAttribute("data-pivot");
  for (const clip of manifest.clips) {
    await pet.evaluate(() => {
      window.animationTrace.length = 0;
    });
    await selector.selectOption(clip.id);
    await settings.getByRole("button", { name: "Play", exact: true }).click();
    await pet.waitForFunction(
      ({ id, count }) => {
        const observed = new Set(
          window.animationTrace
            .filter((item) => item.clip === id)
            .map((item) => item.index),
        );
        return Array.from({ length: count }, (_, index) => index).every(
          (index) => observed.has(index),
        );
      },
      { id: clip.id, count: clip.frames.length },
      { timeout: 10000 },
    );
    const trace = await pet.evaluate(() => window.animationTrace);
    const entries = trace.filter((item) => item.clip === clip.id);
    assert.ok(
      entries.every(
        (item) =>
          item.pivot === expectedPivot &&
          item.pose === clip.frames[item.index].id,
      ),
    );
    console.log("Played " + clip.id + " (" + clip.frames.length + " frames)");
    if (clip.id === "walk_left")
      await pet.screenshot({
        path: "dist/pet-walk-preview.png",
        omitBackground: true,
      });
  }
  await selector.selectOption("");
  await settings.getByRole("button", { name: "Play", exact: true }).click();
  await pet.locator('canvas[data-behavior-mode="automatic"]').waitFor();
  await pet.waitForFunction(
    () =>
      document.querySelector("canvas").dataset.primary === "seated" ||
      document.querySelector("canvas").dataset.primary === "standing",
    undefined,
    { timeout: 15000 },
  );
  await settings
    .locator(".preview-setting")
    .screenshot({ path: "dist/animation-selector-preview.png" });
  const show = settings.getByRole("switch", { name: "Show pet" });
  await show.click();
  await pet.waitForFunction(
    () => document.querySelector("canvas").dataset.paused === "true",
  );
  const count = await canvas.getAttribute("data-render-count");
  await pause(800);
  assert.equal(
    await canvas.getAttribute("data-render-count"),
    count,
    "Hidden pet should stop drawing",
  );
  await show.click();
  await pet.waitForFunction(
    () => document.querySelector("canvas").dataset.paused === "false",
  );
  await pet.waitForFunction(
    (previous) =>
      Number(document.querySelector("canvas").dataset.renderCount) >
      Number(previous),
    count,
    { timeout: 5000 },
  );
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("suspend"));
  await pet.waitForFunction(
    () => document.querySelector("canvas").dataset.paused === "true",
  );
  const pausedCount = await canvas.getAttribute("data-render-count");
  const needsBefore = await pet.evaluate(
    async () => (await window.petRuntime.getState()).needs,
  );
  await pause(1200);
  assert.equal(await canvas.getAttribute("data-render-count"), pausedCount);
  assert.deepEqual(
    await pet.evaluate(async () => (await window.petRuntime.getState()).needs),
    needsBefore,
  );
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("resume"));
  await pet.waitForFunction(
    () => document.querySelector("canvas").dataset.paused === "false",
  );
  // Persistence only writes changed snapshots. Wait for a real needs update
  // after resuming instead of assuming enough active time has elapsed.
  let updated = false;
  for (let attempt = 0; attempt < 100 && !updated; attempt += 1) {
    await pause(100);
    const current = await pet.evaluate(
      async () => (await window.petRuntime.getState()).needs,
    );
    updated = current.sleepiness !== needsBefore.sleepiness;
  }
  assert.ok(updated, "Needs must progress after resuming");
  assert.equal(
    await pet.evaluate(async () => {
      try {
        await window.petRuntime.reportNeeds(null, "standing", "content");
        return false;
      } catch {
        return true;
      }
    }),
    true,
  );
  console.log(
    "PASS: every clip and frame selected, fixed pivot, idle returns and hidden timer pause.",
  );
}

async function waitForWalk(pet, direction) {
  await pet.evaluate(() => {
    const canvas = document.querySelector("canvas");
    window.walkTrace = [];
    const capture = () => {
      const current = {
        clip: canvas.dataset.clip,
        primary: canvas.dataset.primary,
      };
      if (window.walkTrace.at(-1)?.clip !== current.clip)
        window.walkTrace.push(current);
    };
    new MutationObserver(capture).observe(canvas, { attributes: true });
    capture();
  });
  try {
    await pet.waitForFunction(
      (dir) => window.walkTrace.some((state) => state.clip === `walk_${dir}`),
      direction,
      { polling: 50, timeout: 45000 },
    );
  } catch (error) {
    console.log(
      "Autonomous trace:",
      await pet.evaluate(() => window.walkTrace),
    );
    throw error;
  }
  const trace = await pet.evaluate(() => window.walkTrace);
  const turn = trace.findIndex((state) => state.clip === `turn_${direction}`);
  const walk = trace.findIndex((state) => state.clip === `walk_${direction}`);
  assert.ok(
    turn >= 0 && turn < walk,
    "Turn must finish before the walk starts",
  );
  assert.equal(trace[turn].primary, "transition");
  assert.equal(trace[walk].primary, "walking");
  return trace;
}

async function startAdapterWalk(pet, app) {
  const { actual: start } = await bounds(app);
  const pending = pet.evaluate(async () => {
    const { movementRevision } = await window.petRuntime.getState();
    return window.petRuntime.walk("left", movementRevision);
  });
  await pause(400);
  assert.ok((await bounds(app)).actual.x < start.x);
  return { pending };
}

async function assertWalkBlocked(pet) {
  assert.equal(
    await pet.evaluate(async () => {
      const { movementRevision } = await window.petRuntime.getState();
      return window.petRuntime.walk("left", movementRevision);
    }),
    false,
  );
}

async function verifyMotionInterruption(app, pet, settings) {
  const reset = settings.getByRole("button", { name: "Reset position" });
  const selector = settings.getByLabel("Choose an animation");
  const play = settings.getByRole("button", { name: "Play", exact: true });

  const previewWalk = await startAdapterWalk(pet, app);
  await selector.selectOption("walk_left");
  await play.click();
  assert.equal(await previewWalk.pending, false);
  await pet
    .locator('canvas[data-behavior-mode="preview"][data-clip="walk_left"]')
    .waitFor();
  const previewBounds = (await bounds(app)).actual;
  await assertWalkBlocked(pet);
  await pause(500);
  assert.deepEqual((await bounds(app)).actual, previewBounds);
  await selector.selectOption("");
  await play.click();
  await pet.locator('canvas[data-behavior-mode="automatic"]').waitFor();
  await reset.click();
  await verifyCorner(app, "bottom-right");

  const suspendedWalk = await startAdapterWalk(pet, app);
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("suspend"));
  assert.equal(await suspendedWalk.pending, false);
  const suspendedBounds = (await bounds(app)).actual;
  await assertWalkBlocked(pet);
  await pause(500);
  assert.deepEqual((await bounds(app)).actual, suspendedBounds);
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("resume"));
  await pause(300);
  assert.deepEqual((await bounds(app)).actual, suspendedBounds);
  await reset.click();
  await verifyCorner(app, "bottom-right");

  const resetWalk = await startAdapterWalk(pet, app);
  await reset.click();
  assert.equal(await resetWalk.pending, false);
  await pause(350);
  await verifyCorner(app, "bottom-right");
  console.log(
    "PASS: preview, suspend and reset interrupt native motion; preview stays in place and resume does not catch up.",
  );

  const metricsWalk = await startAdapterWalk(pet, app);
  const maxX = await app.evaluate(({ screen }) => {
    const real = screen.getPrimaryDisplay();
    const workArea = { ...real.workArea, width: real.workArea.width - 64 };
    const modified = { ...real, workArea };
    const getAll = screen.getAllDisplays;
    screen.getAllDisplays = () => [modified];
    screen.emit("display-metrics-changed", {}, modified, ["workArea"]);
    screen.getAllDisplays = getAll;
    screen.emit("display-metrics-changed", {}, real, ["workArea"]);
    return workArea.x + workArea.width - 192 - 24;
  });
  assert.equal(await metricsWalk.pending, false);
  assert.equal((await bounds(app)).actual.x, maxX);
  await reset.click();
  await verifyCorner(app, "bottom-right");
  console.log(
    "PASS: work-area shrink clamps the pet and restoration preserves its valid position.",
  );
}

async function movementSmoke(direction, cancel = false) {
  const dataPath = await mkdtemp(join(tmpdir(), "mallow-movement-"));
  const corner = direction === "left" ? "bottom-right" : "bottom-left";
  let run;
  try {
    await writeFile(
      join(dataPath, "placement.json"),
      JSON.stringify({ version: 1, corner }),
    );
    await writeFile(
      join(dataPath, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay: false,
        focusMode: false,
        clickReactions: false,
        peekFrequency: "off",
      }),
    );
    // Seed 7 chooses a walk on its first eligible standing evaluation.
    run = await launch(7, dataPath);
    const { app, errors } = run;
    const { pet, settings } = await windows(app);
    await verifyCorner(app, corner);
    const start = (await bounds(app)).actual;
    const pivot = await pet.locator("canvas").getAttribute("data-pivot");
    const trace = await waitForWalk(pet, direction);
    const samples = [];
    const sign = direction === "left" ? -1 : 1;
    for (let i = 0; i < 10; i += 1) {
      await pause(80);
      const current = (await bounds(app)).actual;
      assert.equal(current.y, start.y);
      assert.equal(current.width, start.width);
      assert.equal(current.height, start.height);
      assert.ok(sign * (current.x - start.x) >= 0);
      if (samples.length) assert.ok(sign * (current.x - samples.at(-1)) >= 0);
      samples.push(current.x);
    }
    assert.ok(
      sign * (samples.at(-1) - start.x) >= 15,
      "Native window did not move",
    );
    assert.equal(await pet.locator("canvas").getAttribute("data-pivot"), pivot);

    let arrival = null;
    if (cancel) {
      await trayClick(app, "hide");
      const stopped = (await bounds(app)).actual;
      await pause(500);
      assert.deepEqual((await bounds(app)).actual, stopped);
      await trayClick(app, "show");
      await pet.locator('canvas[data-clip="idle_stand"]').waitFor();
      assert.deepEqual((await bounds(app)).actual, stopped);
      console.log(
        "PASS: hiding an autonomous walk cancels movement and showing resumes safely.",
      );
    } else {
      await pet
        .locator('canvas[data-clip="idle_stand"]')
        .waitFor({ timeout: 10000 });
      const { actual: arrived, area } = await bounds(app);
      arrival = arrived;
      const target =
        direction === "left"
          ? Math.max(area.x + 24, start.x - 120)
          : Math.min(area.x + area.width - start.width - 24, start.x + 120);
      assert.equal(arrived.x, target);
      await pause(250);
      assert.deepEqual((await bounds(app)).actual, arrived);
      await settings.getByRole("button", { name: "Reset position" }).click();
      await verifyCorner(app, corner);
      if (direction === "left")
        await settings.screenshot({ path: "dist/phase-4-settings.png" });

      // Exercise the trusted adapter's input validation and interrupted requests.
      const revision = await pet.evaluate(
        async () => (await window.petRuntime.getState()).movementRevision,
      );
      assert.equal(
        await pet.evaluate(async (rev) => {
          try {
            await window.petRuntime.walk("up", rev);
            return false;
          } catch {
            return true;
          }
        }, revision),
        true,
      );
      assert.equal(
        await pet.evaluate(
          async (rev) => window.petRuntime.walk("left", rev - 1),
          revision,
        ),
        false,
      );

      if (direction === "left") {
        const pending = pet.evaluate(
          async (rev) => window.petRuntime.walk("left", rev),
          revision,
        );
        await pause(400);
        assert.ok((await bounds(app)).actual.x < start.x);
        const original = await app.evaluate(({ screen }) => {
          const real = screen.getPrimaryDisplay();
          const replacement = { ...real, id: real.id + 1 };
          const getAll = screen.getAllDisplays;
          const getPrimary = screen.getPrimaryDisplay;
          screen.getAllDisplays = () => [replacement];
          screen.getPrimaryDisplay = () => replacement;
          screen.emit("display-removed", {}, real);
          // Restore real display enumeration after exercising the missing-ID fallback.
          screen.getAllDisplays = getAll;
          screen.getPrimaryDisplay = getPrimary;
          screen.emit("display-removed", {}, replacement);
          return real.id;
        });
        assert.ok(Number.isInteger(original));
        assert.equal(await pending, false);
        await verifyCorner(app, corner);
        console.log(
          "PASS: simulated selected-display disconnect cancels motion and returns to a corner.",
        );
        await verifyMotionInterruption(app, pet, settings);
      }
      console.log(
        `PASS: automatic turn and ${direction} walk moved ${Math.abs(arrived.x - start.x)} DIP, held its target and reset.`,
      );
    }
    assert.deepEqual(errors, []);
    const final = (await bounds(app)).actual;
    await quitByTray(app);
    return {
      direction,
      cancelled: cancel,
      start,
      samples,
      arrival,
      final,
      pivot,
      trace,
    };
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(dataPath, { recursive: true, force: true });
  }
}

let app, run;
if (process.argv.includes("--release-only")) {
  try {
    await verifyRelease({ launch, windows, bounds, quitByTray, trayClick });
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else if (process.argv.includes("--adoption-only")) {
  try {
    await verifyAdoption({ launch, windows, bounds, quitByTray, trayClick });
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else if (process.argv.includes("--content-only")) {
  try {
    await verifyContent({ launch, windows, bounds, quitByTray, trayClick });
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else if (process.argv.includes("--edge-only")) {
  try {
    await verifyEdgeBehavior({
      launch,
      windows,
      bounds,
      quitByTray,
      trayClick,
    });
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else if (process.argv.includes("--affection-only")) {
  try {
    await verifyAffection({ launch, windows, bounds, quitByTray, trayClick });
    await verifyEdgeBehavior({
      launch,
      windows,
      bounds,
      quitByTray,
      trayClick,
    });
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
} else
  try {
    // Keep the earlier walking and animation checks independent of the real pointer.
    await writeFile(
      join(profile, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay: false,
        focusMode: false,
        clickReactions: false,
        peekFrequency: "off",
      }),
    );
    run = await launch();
    app = run.app;
    let { pet, settings } = await windows(app);
    assert.equal(
      await realpath(await app.evaluate(({ app }) => app.getPath("userData"))),
      await realpath(profile),
    );
    assert.equal(app.windows().length, 2);
    assert.equal(
      await pet.evaluate(() => typeof window.companion),
      "undefined",
    );
    assert.equal(
      await settings.evaluate(() => typeof window.require),
      "undefined",
    );
    assert.equal(
      await pet.evaluate(() => getComputedStyle(document.body).backgroundColor),
      "rgba(0, 0, 0, 0)",
    );
    await verifyCorner(app, "bottom-right");
    await settings
      .locator('[aria-label="Bottom left"], .corner-option')
      .first()
      .waitFor();
    await settings
      .getByRole("button", { name: "Bottom right" })
      .and(settings.locator('[aria-pressed="true"]'))
      .waitFor();
    await pet.screenshot({
      path: "dist/pet-preview.png",
      omitBackground: true,
    });
    await settings.screenshot({ path: "dist/settings-preview.png" });

    const outline = settings.getByRole("switch", {
      name: "Show surface outline",
    });
    await outline.click();
    await pet.locator("#root.outlined").waitFor();
    await settings
      .locator('[aria-labelledby="outline-label"][aria-checked="true"]')
      .waitFor();
    await pet.screenshot({
      path: "dist/pet-debug-preview.png",
      omitBackground: true,
    });
    await outline.press("Space");
    await pet.locator("#root.outlined").waitFor({ state: "detached" });
    await settings.getByRole("button", { name: "Bottom left" }).click();
    await settings
      .getByRole("button", { name: "Bottom left" })
      .and(settings.locator('[aria-pressed="true"]'))
      .waitFor();
    await verifyCorner(app, "bottom-left");
    assert.deepEqual(
      JSON.parse(await readFile(join(profile, "settings.json"), "utf8")).corner,
      "bottom-left",
    );
    const rejected = await settings.evaluate(async () => {
      try {
        await window.companion.setCorner("top-right");
        return false;
      } catch {
        return true;
      }
    });
    assert.equal(rejected, true);
    await verifyCorner(app, "bottom-left");
    await trayClick(app, "hide");
    assert.equal((await bounds(app)).visible, false);
    await settings
      .locator('[aria-labelledby="visibility-label"][aria-checked="false"]')
      .waitFor();
    await trayClick(app, "show");
    assert.equal((await bounds(app)).visible, true);
    await settings
      .locator('[aria-labelledby="visibility-label"][aria-checked="true"]')
      .waitFor();
    await settings.getByRole("switch", { name: "Show pet" }).click();
    await settings
      .locator('[aria-labelledby="visibility-label"][aria-checked="false"]')
      .waitFor();
    assert.equal((await bounds(app)).visible, false);
    await settings.getByRole("switch", { name: "Show pet" }).click();
    await settings
      .locator('[aria-labelledby="visibility-label"][aria-checked="true"]')
      .waitFor();

    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((win) => win.webContents.getURL().endsWith("/settings.html"))
        .close();
    });
    assert.equal(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((win) => win.webContents.getURL().endsWith("/settings.html"))
          .isVisible(),
      ),
      false,
    );
    await trayClick(app, "settings");
    assert.equal(
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((win) => win.webContents.getURL().endsWith("/settings.html"))
          .isVisible(),
      ),
      true,
    );
    await verifyAnimations(app, pet, settings);
    assert.deepEqual(run.errors, []);
    await quitByTray(app);
    const savedNeeds = JSON.parse(
      await readFile(join(profile, "needs.json"), "utf8"),
    );
    assert.equal(savedNeeds.version, 1);
    assert.equal(Object.keys(savedNeeds.needs).length, 7);
    for (const value of Object.values(savedNeeds.needs))
      assert.ok(Number.isFinite(value) && value >= 0 && value <= 100);

    run = await launch();
    app = run.app;
    ({ pet, settings } = await windows(app));
    await verifyCorner(app, "bottom-left");
    const restored = await pet.evaluate(
      async () => (await window.petRuntime.getState()).needs,
    );
    assert.ok(Math.abs(restored.sleepiness - savedNeeds.needs.sleepiness) < 4);
    assert.ok(Math.abs(restored.energy - savedNeeds.needs.energy) < 4);
    await settings.getByRole("button", { name: "Bottom right" }).click();
    await settings
      .getByRole("button", { name: "Bottom right" })
      .and(settings.locator('[aria-pressed="true"]'))
      .waitFor();
    await verifyCorner(app, "bottom-right");
    const exited = once(app.process(), "exit", {
      signal: AbortSignal.timeout(10000),
    });
    await settings
      .getByRole("button", { name: "Quit Mallow" })
      .click()
      .catch(() => {});
    assert.equal((await exited)[0], 0);
    assert.deepEqual(run.errors, []);

    run = await launch();
    app = run.app;
    ({ pet, settings } = await windows(app));
    await verifyCorner(app, "bottom-right");
    await quitByTray(app);

    await writeFile(
      join(profile, "placement.json"),
      '{"version":1,"corner":"invalid"}',
    );
    run = await launch();
    app = run.app;
    await windows(app);
    await verifyCorner(app, "bottom-right");
    await quitByTray(app);
    console.log(
      "PASS: atlas pose, two windows, isolated bridge, debug overlay, corner movement/restore, tray actions, visibility, invalid-save fallback and clean Quit.",
    );
    const movement = [];
    movement.push(await movementSmoke("left"));
    movement.push(await movementSmoke("right"));
    movement.push(await movementSmoke("left", true));
    await writeFile(
      "dist/phase-4-movement.json",
      JSON.stringify(movement, null, 2) + "\n",
    );
    await verifyCursorPlay({ launch, windows, bounds, quitByTray, trayClick });
    await verifyAffection({ launch, windows, bounds, quitByTray, trayClick });
    await verifyEdgeBehavior({
      launch,
      windows,
      bounds,
      quitByTray,
      trayClick,
    });
    await verifyContent({ launch, windows, bounds, quitByTray, trayClick });
    await verifyAdoption({ launch, windows, bounds, quitByTray, trayClick });
    await verifyRelease({ launch, windows, bounds, quitByTray, trayClick });
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await app.close();
    await rm(profile, { recursive: true, force: true });
  }
