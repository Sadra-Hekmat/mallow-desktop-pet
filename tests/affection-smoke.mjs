/* global window, document, MutationObserver, console */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

async function withProfile(deps, corner, cursorPlay, callback) {
  const path = await mkdtemp(join(tmpdir(), "mallow-affection-"));
  let run;
  try {
    await writeFile(
      join(path, "placement.json"),
      JSON.stringify({ version: 1, corner }),
    );
    await writeFile(
      join(path, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay,
        focusMode: false,
        clickReactions: true,
        peekFrequency: "off",
      }),
    );
    run = await deps.launch(7, path);
    const pages = await deps.windows(run.app);
    await installInputFixture(run.app);
    const result = await callback({ ...pages, run });
    assert.deepEqual(run.errors, []);
    await deps.quitByTray(run.app);
    return result;
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(path, { recursive: true, force: true });
  }
}

async function installInputFixture(app) {
  await app.evaluate(({ BrowserWindow, screen, powerMonitor }) => {
    const pet = BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().endsWith("/pet.html"),
    );
    const original = pet.setIgnoreMouseEvents.bind(pet);
    globalThis.mallowInputFixture = {
      point: { x: -100000, y: -100000 },
      ignored: true,
      forward: false,
      transitions: [],
      shape: [],
    };
    if (typeof pet.setShape === "function") {
      const shape = pet.setShape.bind(pet);
      pet.setShape = (rects) => {
        shape(rects);
        globalThis.mallowInputFixture.shape = rects;
      };
    }
    pet.setIgnoreMouseEvents = (ignored, options) => {
      original(ignored, options);
      const fixture = globalThis.mallowInputFixture;
      fixture.ignored = ignored;
      fixture.forward = !!options?.forward;
      if (
        fixture.transitions.at(-1)?.ignored !== ignored ||
        fixture.transitions.at(-1)?.forward !== fixture.forward
      )
        fixture.transitions.push({ ignored, forward: fixture.forward });
    };
    screen.getCursorScreenPoint = () => ({
      ...globalThis.mallowInputFixture.point,
    });
    // Suppress Phase 5 pounces while testing explicit local pointer interactions.
    powerMonitor.getSystemIdleTime = () => 0;
  });
}

async function move(app, pet, x, y) {
  await app.evaluate(
    ({ BrowserWindow }, point) => {
      const win = BrowserWindow.getAllWindows().find((item) =>
        item.webContents.getURL().endsWith("/pet.html"),
      );
      const bounds = win.getBounds();
      globalThis.mallowInputFixture.point = {
        x: bounds.x + point.x,
        y: bounds.y + point.y,
      };
    },
    { x, y },
  );
  await pet.mouse.move(x, y);
}

async function gateState(app) {
  return app.evaluate(() => ({
    ignored: globalThis.mallowInputFixture.ignored,
    forward: globalThis.mallowInputFixture.forward,
    shape: globalThis.mallowInputFixture.shape,
  }));
}

async function waitForGate(app, description, matches) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const state = await gateState(app);
    if (matches(state)) return state;
    await pause(50);
  }
  assert.fail(
    `Native gate did not reach ${description}: ${JSON.stringify(await gateState(app))}`,
  );
}

function waitGate(app, ignored, forward) {
  return waitForGate(
    app,
    `ignored=${ignored}, forward=${forward}`,
    (state) =>
      state.ignored === ignored &&
      (forward === undefined || state.forward === forward),
  );
}

function shapeContains(shape, x, y) {
  return shape.some(
    (rect) =>
      x >= rect.x &&
      x < rect.x + rect.width &&
      y >= rect.y &&
      y < rect.y + rect.height,
  );
}

function acceptsBodyPoint(state, x, y) {
  return (
    !state.ignored &&
    (state.shape.length === 0 || shapeContains(state.shape, x, y))
  );
}

async function record(pet) {
  await pet.evaluate(() => {
    window.affectionObserver?.disconnect();
    const canvas = document.querySelector("canvas");
    window.affectionTrace = [];
    const capture = () => {
      const state = {
        clip: canvas.dataset.clip,
        primary: canvas.dataset.primary,
        hit: canvas.dataset.hitMode,
        pivot: canvas.dataset.pivot,
      };
      if (window.affectionTrace.at(-1)?.clip !== state.clip)
        window.affectionTrace.push(state);
    };
    window.affectionObserver = new MutationObserver(capture);
    window.affectionObserver.observe(canvas, { attributes: true });
    capture();
  });
}

function trace(pet) {
  return pet.evaluate(() => window.affectionTrace);
}

async function waitClip(pet, clip, timeout = 10000) {
  try {
    await pet.waitForFunction(
      (id) => window.affectionTrace.some((state) => state.clip === id),
      clip,
      { polling: 50, timeout },
    );
  } catch (error) {
    console.log("Affection trace:", await trace(pet));
    throw error;
  }
}

async function waitIdleAfter(pet, clip) {
  await pet.waitForFunction(
    (id) => {
      const index = window.affectionTrace.findIndex((item) => item.clip === id);
      return (
        index >= 0 &&
        window.affectionTrace
          .slice(index + 1)
          .some((item) => ["idle_stand", "idle_sit"].includes(item.clip))
      );
    },
    clip,
    { polling: 50, timeout: 10000 },
  );
}

async function switchTo(settings, name, enabled) {
  const control = settings.getByRole("switch", { name });
  if ((await control.getAttribute("aria-checked")) !== String(enabled))
    await control.click();
  await control.and(settings.locator(`[aria-checked="${enabled}"]`)).waitFor();
}

async function needs(pet) {
  return pet.evaluate(async () => (await window.petRuntime.getState()).needs);
}

async function verifyClicks(deps) {
  return withProfile(
    deps,
    "bottom-right",
    false,
    async ({ run, pet, settings }) => {
      const { app } = run;
      await pet.locator('canvas[data-hit-mode="body"]').waitFor();
      await record(pet);
      // An isolated editor beneath the companion provides an input target.
      await app.evaluate(async ({ BrowserWindow }) => {
        const companion = BrowserWindow.getAllWindows().find((win) =>
          win.webContents.getURL().endsWith("/pet.html"),
        );
        const bounds = companion.getBounds();
        const editor = new BrowserWindow({
          ...bounds,
          show: false,
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
          },
        });
        globalThis.mallowInputEditor = editor;
        await editor.loadURL(
          "data:text/html,<textarea aria-label='Input check' style='width:100%;height:90%'></textarea>",
        );
        editor.showInactive();
        editor.setBounds(bounds);
      });
      const editor = app
        .windows()
        .find((page) => page.url().startsWith("data:text/html"));
      assert.ok(editor);
      await move(app, pet, 2, 2);
      // The first body mask IPC can arrive after the canvas reports body mode.
      // Windows can pass padding through a native shape with ignoring disabled.
      await waitForGate(app, "click-through padding", (state) =>
        state.shape.length > 0
          ? !state.ignored && !shapeContains(state.shape, 2, 2)
          : state.ignored && state.forward,
      );
      const before = await needs(pet);
      await pet.mouse.click(2, 2);
      await editor.getByLabel("Input check").fill("Padding input");
      assert.equal(
        await editor.getByLabel("Input check").inputValue(),
        "Padding input",
      );
      assert.ok(
        !(await trace(pet)).some((item) => item.clip.startsWith("click_")),
      );
      assert.ok((await needs(pet)).affection <= before.affection + 1);
      await move(app, pet, 73, 91);
      await waitForGate(app, "an interactive body point", (state) =>
        acceptsBodyPoint(state, 73, 91),
      );
      await pause(650);
      assert.ok(
        acceptsBodyPoint(await gateState(app), 73, 91),
        "Stationary body must remain interactive",
      );
      await pet.mouse.click(73, 91);
      await waitClip(pet, "click_notice");
      await waitClip(pet, "click_happy");
      await waitIdleAfter(pet, "click_happy");
      assert.ok((await needs(pet)).affection > before.affection + 2);
      const friendly = await trace(pet);

      await record(pet);
      const prior = await needs(pet);
      for (let count = 0; count < 9; count++) {
        await pet.mouse.click(73, 91);
        await pause(70);
      }
      await waitClip(pet, "click_annoyed_01");
      await waitGate(app, true);
      const annoyed = await needs(pet);
      assert.ok(annoyed.annoyance > prior.annoyance);
      await waitIdleAfter(pet, "click_annoyed_01");
      const repeated = await trace(pet);
      await pause(3200);
      assert.ok((await needs(pet)).annoyance < annoyed.annoyance);
      await pet
        .locator('canvas[data-hit-mode="body"]')
        .waitFor({ timeout: 15000 });
      await move(app, pet, 73, 91);
      await waitForGate(
        app,
        "an interactive body point after cooldown",
        (state) => acceptsBodyPoint(state, 73, 91),
      );
      await switchTo(settings, "Focus mode", true);
      await waitGate(app, true, false);
      await switchTo(settings, "Focus mode", false);
      await pet
        .locator('canvas[data-hit-mode="body"]')
        .waitFor({ timeout: 15000 });
      await move(app, pet, 73, 91);
      await record(pet);
      await pet.mouse.click(73, 91);
      await waitClip(pet, "click_notice");
      await deps.trayClick(app, "hide");
      await waitGate(app, true, false);
      await deps.trayClick(app, "show");
      await waitIdleAfter(pet, "click_notice");
      const native = await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows().find((item) =>
          item.webContents.getURL().endsWith("/pet.html"),
        );
        globalThis.mallowInputEditor.close();
        return {
          focusable: win.isFocusable(),
          transitions: globalThis.mallowInputFixture.transitions,
        };
      });
      assert.equal(native.focusable, false);
      console.log(
        "PASS: padding ignored, body capture and click reactions, repeated-click cooldown and input release.",
      );
      return {
        result: "click and input gate",
        native,
        friendly,
        repeated,
        interruption: await trace(pet),
      };
    },
  );
}

async function verifyKiss(deps, natural) {
  return withProfile(
    deps,
    natural ? "bottom-right" : "bottom-left",
    natural,
    async ({ run, pet, settings }) => {
      const { app } = run;
      const start = (await deps.bounds(app)).actual;
      await record(pet);
      if (natural) {
        await pet.locator('canvas[data-hit-mode="body"]').waitFor();
        await move(app, pet, 46, 91);
      } else await settings.getByRole("button", { name: "Kiss right" }).click();
      const direction = natural ? "left" : "right";
      await waitClip(pet, "kiss_notice", 20000);
      await waitClip(pet, `kiss_trot_${direction}`);
      await waitClip(pet, "kiss_prepare");
      await waitClip(pet, "kiss");
      await waitClip(pet, "kiss_recover");
      await waitIdleAfter(pet, "kiss_recover");
      const arrived = (await deps.bounds(app)).actual;
      assert.equal(arrived.x - start.x, natural ? -26 : 48);
      assert.equal(arrived.y, start.y);
      const sequence = await trace(pet);
      const expected = [
        "kiss_notice",
        `kiss_trot_${direction}`,
        "kiss_prepare",
        "kiss",
        "kiss_recover",
      ];
      let previous = -1;
      for (const clip of expected) {
        const index = sequence.findIndex(
          (entry, i) => i > previous && entry.clip === clip,
        );
        assert.ok(index > previous);
        previous = index;
      }
      // Interrupt a second deterministic kiss while preparing, before contact.
      await record(pet);
      await settings
        .getByRole("button", { name: natural ? "Kiss left" : "Kiss right" })
        .click();
      await waitClip(pet, `kiss_trot_${direction}`);
      await pause(100);
      await switchTo(settings, "Focus mode", true);
      const stopped = (await deps.bounds(app)).actual;
      await waitIdleAfter(pet, `kiss_trot_${direction}`);
      assert.deepEqual((await deps.bounds(app)).actual, stopped);
      await waitGate(app, true, false);
      assert.ok(!(await trace(pet)).some((item) => item.clip === "kiss"));
      console.log(
        `PASS: ${natural ? "calm hover" : "deterministic"} kiss ${direction}, bounded approach, heart contact and interruption.`,
      );
      return {
        result: "kiss",
        direction,
        natural,
        travelledDIP: arrived.x - start.x,
        trace: sequence,
      };
    },
  );
}

async function inviteBelly(settings, pet) {
  await record(pet);
  await settings.getByRole("button", { name: "Belly invitation" }).click();
  await waitClip(pet, "belly_wait");
  await pet.locator('canvas[data-hit-mode="belly"]').waitFor();
}

async function rubUntil(app, pet, clip, timeout = 14000) {
  const end = Date.now() + timeout;
  let side = false;
  while (Date.now() < end) {
    if ((await trace(pet)).some((entry) => entry.clip === clip)) return;
    await move(app, pet, side ? 109 : 136, 139);
    side = !side;
    await pause(210);
  }
  assert.fail(`Rub did not reach ${clip}: ${JSON.stringify(await trace(pet))}`);
}

async function verifyBelly(deps) {
  return withProfile(
    deps,
    "bottom-right",
    false,
    async ({ run, pet, settings }) => {
      const { app } = run;
      await inviteBelly(settings, pet);
      await waitGate(app, true, true);
      await move(app, pet, 73, 91);
      await move(app, pet, 78, 95);
      await pause(250);
      assert.ok(
        !(await trace(pet)).some((item) => item.clip.startsWith("belly_rub_")),
      );
      const before = await needs(pet);
      await rubUntil(app, pet, "belly_rub_happy");
      assert.ok((await needs(pet)).affection > before.affection + 2);
      await move(app, pet, 73, 91);
      await waitClip(pet, "belly_roll_away");
      await waitIdleAfter(pet, "belly_roll_away");
      const leave = await trace(pet);

      await inviteBelly(settings, pet);
      await rubUntil(app, pet, "belly_overstimulated", 22000);
      await waitClip(pet, "belly_roll_away");
      await waitIdleAfter(pet, "belly_roll_away");
      const over = await trace(pet);
      for (const clip of [
        "belly_rub_light",
        "belly_rub_happy",
        "belly_rub_bliss",
        "belly_overstimulated",
      ])
        assert.ok(
          over.some((item) => item.clip === clip),
          clip,
        );

      await inviteBelly(settings, pet);
      await waitClip(pet, "belly_roll_away", 10000);
      await waitIdleAfter(pet, "belly_roll_away");
      const timeout = await trace(pet);
      await inviteBelly(settings, pet);
      await rubUntil(app, pet, "belly_rub_light");
      await deps.trayClick(app, "hide");
      await waitGate(app, true, false);
      await deps.trayClick(app, "show");
      await waitIdleAfter(pet, "belly_rub_light");
      await switchTo(settings, "Affection interactions", false);
      await waitGate(app, true, false);
      await pause(200);
      await settings.screenshot({ path: "dist/phase-6-settings.png" });
      console.log(
        "PASS: belly region rejects outside strokes, light/happy/bliss, overstimulation, leave, timeout and hide recovery.",
      );
      return { result: "belly rub", leave, over, timeout };
    },
  );
}

export async function verifyAffection(deps) {
  const results = [];
  results.push(await verifyClicks(deps));
  results.push(await verifyKiss(deps, true));
  results.push(await verifyKiss(deps, false));
  results.push(await verifyBelly(deps));
  await writeFile(
    "dist/phase-6-affection.json",
    JSON.stringify(results, null, 2) + "\n",
  );
}
