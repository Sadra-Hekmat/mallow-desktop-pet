/* global window, document, MutationObserver, console */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

async function profileFor(corner, frequency, clickReactions = false) {
  const path = await mkdtemp(join(tmpdir(), "mallow-edge-"));
  await writeFile(
    join(path, "placement.json"),
    JSON.stringify({ version: 1, corner }),
  );
  await writeFile(
    join(path, "play-settings.json"),
    JSON.stringify({
      version: 1,
      cursorPlay: false,
      focusMode: false,
      clickReactions,
      peekFrequency: frequency,
    }),
  );
  return path;
}

async function record(pet) {
  await pet.evaluate(() => {
    window.edgeObserver?.disconnect();
    const canvas = document.querySelector("canvas");
    window.edgeTrace = [];
    const capture = () => {
      const state = {
        clip: canvas.dataset.clip,
        primary: canvas.dataset.primary,
        edge: canvas.dataset.edge,
        hidden: canvas.dataset.edgeHidden === "true",
        hit: canvas.dataset.hitMode,
        pivot: canvas.dataset.pivot,
      };
      if (JSON.stringify(window.edgeTrace.at(-1)) !== JSON.stringify(state))
        window.edgeTrace.push(state);
    };
    window.edgeObserver = new MutationObserver(capture);
    window.edgeObserver.observe(canvas, { attributes: true });
    capture();
  });
}

function trace(pet) {
  return pet.evaluate(() => window.edgeTrace);
}

async function waitClip(pet, clip, timeout = 10000) {
  try {
    await pet.waitForFunction(
      (id) => window.edgeTrace.some((state) => state.clip === id),
      clip,
      { polling: 50, timeout },
    );
  } catch (error) {
    console.log("Edge trace:", await trace(pet));
    throw error;
  }
}

async function waitVisibleIdle(pet) {
  await pet.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      return (
        canvas.dataset.edge === "none" &&
        canvas.dataset.edgeHidden === "false" &&
        ["idle_stand", "idle_sit", "idle_breathe"].includes(canvas.dataset.clip)
      );
    },
    undefined,
    { polling: 50, timeout: 12000 },
  );
}

async function switchTo(settings, name, enabled) {
  const control = settings.getByRole("switch", { name });
  if ((await control.getAttribute("aria-checked")) !== String(enabled))
    await control.click();
  await control.and(settings.locator(`[aria-checked="${enabled}"]`)).waitFor();
}

async function setCorner(settings, corner) {
  const choice = settings.getByRole("button", {
    name: corner === "bottom-left" ? "Bottom left" : "Bottom right",
  });
  await choice.click();
  await choice.and(settings.locator('[aria-pressed="true"]')).waitFor();
}

async function setFrequency(settings, frequency) {
  const select = settings.getByRole("combobox", { name: "Edge peeks" });
  await select.selectOption(frequency);
  await settings.waitForFunction(
    (value) =>
      document.querySelector('select[aria-labelledby="peek-frequency-label"]')
        .value === value &&
      !document.querySelector('select[aria-labelledby="peek-frequency-label"]')
        .disabled,
    frequency,
  );
}

function cornerBounds(area, corner) {
  const size = Math.min(192, area.width, area.height);
  return {
    x:
      corner === "bottom-left"
        ? area.x + Math.min(24, Math.max(0, area.width - size))
        : area.x + Math.max(0, area.width - size - 24),
    y: area.y + Math.max(0, area.height - size - 24),
    width: size,
    height: size,
  };
}

function assertInside(actual, area) {
  assert.ok(actual.x >= area.x && actual.y >= area.y);
  assert.ok(
    actual.x + actual.width <= area.x + area.width &&
      actual.y + actual.height <= area.y + area.height,
  );
}

async function assertFlush(deps, app, edge) {
  const { actual, area } = await deps.bounds(app);
  assertInside(actual, area);
  if (edge === "left") assert.equal(actual.x, area.x);
  if (edge === "right")
    assert.equal(actual.x + actual.width, area.x + area.width);
  if (edge === "bottom")
    assert.equal(actual.y + actual.height, area.y + area.height);
  return actual;
}

async function trigger(settings, edge) {
  await settings
    .getByRole("button", { name: `Peek ${edge}`, exact: true })
    .click();
}

async function spyInput(app) {
  await app.evaluate(({ BrowserWindow, screen }) => {
    const pet = BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().endsWith("/pet.html"),
    );
    const ignore = pet.setIgnoreMouseEvents.bind(pet);
    globalThis.edgeInput = {
      ignored: false,
      forward: false,
      reads: 0,
      point: { x: -10000, y: -10000 },
    };
    pet.setIgnoreMouseEvents = (ignored, options) => {
      globalThis.edgeInput.ignored = ignored;
      globalThis.edgeInput.forward = !!options?.forward;
      return ignore(ignored, options);
    };
    screen.getCursorScreenPoint = () => {
      globalThis.edgeInput.reads++;
      return { ...globalThis.edgeInput.point };
    };
  });
}

async function gateSample(app) {
  return app.evaluate(() => ({ ...globalThis.edgeInput }));
}

async function verifyManualPeeks(deps) {
  const path = await profileFor("bottom-right", "off", true);
  let run;
  try {
    run = await deps.launch(7, path);
    const { app, errors } = run;
    const { pet, settings } = await deps.windows(app);
    await spyInput(app);
    const evidence = [];
    for (const edge of ["left", "right", "bottom"]) {
      const corner = edge === "left" ? "bottom-left" : "bottom-right";
      await setCorner(settings, corner);
      await waitVisibleIdle(pet);
      const { actual: start, area } = await deps.bounds(app);
      assert.deepEqual(start, cornerBounds(area, corner));
      await record(pet);
      await trigger(settings, edge);
      await waitClip(pet, `edge_hide_${edge}`);
      const atEdge = await assertFlush(deps, app, edge);
      await waitClip(pet, `edge_peek_${edge}`);
      const gate = await gateSample(app);
      assert.equal(gate.ignored, true);
      assert.equal(gate.forward, false);
      await pause(500);
      assert.equal(
        (await gateSample(app)).reads,
        gate.reads,
        "Edge sequence should not observe the pointer",
      );
      await waitClip(pet, `edge_retreat_${edge}`);
      await pet.waitForFunction(
        (id) =>
          window.edgeTrace.some(
            (s) => s.clip === `edge_retreat_${id}` && s.hidden,
          ),
        edge,
        { polling: 50, timeout: 10000 },
      );
      await waitClip(pet, `edge_spawn_${edge}`);
      await waitClip(
        pet,
        `edge_sit_${corner === "bottom-left" ? "left" : "right"}_corner`,
      );
      await waitVisibleIdle(pet);
      const restored = (await deps.bounds(app)).actual;
      assert.deepEqual(restored, start);
      const observed = await trace(pet);
      assert.ok(observed.every((entry) => entry.pivot === "96,177"));
      assert.ok(
        observed
          .filter((entry) => entry.edge !== "none")
          .every((entry) => entry.hit === "none"),
      );
      assert.equal(
        await pet.evaluate(
          async () => (await window.petRuntime.getState()).edgeActive,
        ),
        null,
      );
      evidence.push({ edge, atEdge, start, restored, trace: observed });
      console.log(
        `PASS: ${edge} native boundary, clipped peek, retreat, hidden interval, spawn and corner rest.`,
      );
    }

    // The disabled frequency rejects automatic requests while explicit development tests remain available.
    const blocked = await pet.evaluate(async () => {
      const state = await window.petRuntime.getState();
      return {
        directions: state.edgeDirections,
        result: await window.petRuntime.beginEdge(
          "bottom",
          "peek",
          state.movementRevision,
          null,
        ),
      };
    });
    assert.deepEqual(blocked, { directions: [], result: null });

    await setCorner(settings, "bottom-right");
    await record(pet);
    await trigger(settings, "right");
    await waitClip(pet, "edge_peek_right");
    await switchTo(settings, "Focus mode", true);
    await waitVisibleIdle(pet);
    const focusRecovered = await deps.bounds(app);
    assert.deepEqual(
      focusRecovered.actual,
      cornerBounds(focusRecovered.area, "bottom-right"),
    );
    assert.equal((await gateSample(app)).ignored, true);
    await switchTo(settings, "Focus mode", false);

    // Cancel a retreat at the opposite edge using the saved preferred corner.
    await record(pet);
    await trigger(settings, "left");
    await waitClip(pet, "edge_retreat_left");
    await settings.getByRole("button", { name: "Reset position" }).click();
    await waitVisibleIdle(pet);
    const reset = await deps.bounds(app);
    assert.deepEqual(reset.actual, cornerBounds(reset.area, "bottom-right"));

    await record(pet);
    await trigger(settings, "bottom");
    await waitClip(pet, "edge_retreat_bottom");
    await app.evaluate(({ screen }) => {
      const real = screen.getPrimaryDisplay();
      const replacement = { ...real, id: real.id + 1 };
      const getAll = screen.getAllDisplays;
      const getPrimary = screen.getPrimaryDisplay;
      screen.getAllDisplays = () => [replacement];
      screen.getPrimaryDisplay = () => replacement;
      screen.emit("display-removed", {}, real);
      screen.getAllDisplays = getAll;
      screen.getPrimaryDisplay = getPrimary;
      screen.emit("display-removed", {}, replacement);
    });
    await waitVisibleIdle(pet);
    const recovered = await deps.bounds(app);
    assert.deepEqual(
      recovered.actual,
      cornerBounds(recovered.area, "bottom-right"),
    );
    const recoveryTrace = await trace(pet);
    assert.equal(
      await pet.evaluate(
        async () => (await window.petRuntime.getState()).edgeActive,
      ),
      null,
    );
    assert.deepEqual(errors, []);
    await deps.quitByTray(app);
    console.log(
      "PASS: frequency off, focus cancellation, reset during retreat and simulated display disconnect recover a visible pet.",
    );
    return {
      result: "manual peeks and recovery",
      evidence,
      focusRecovered: focusRecovered.actual,
      reset: reset.actual,
      recovered: recovered.actual,
      recoveryTrace,
    };
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(path, { recursive: true, force: true });
  }
}

async function verifySpawnAndFrequency(deps) {
  const path = await profileFor("bottom-right", "occasional");
  let run;
  try {
    run = await deps.launch(7, path);
    let { app } = run;
    let { pet, settings } = await deps.windows(app);
    await record(pet);
    await waitClip(pet, "edge_spawn_bottom");
    const entrance = await assertFlush(deps, app, "bottom");
    await waitVisibleIdle(pet);
    const initialTrace = await trace(pet);
    const { actual, area } = await deps.bounds(app);
    assert.deepEqual(actual, cornerBounds(area, "bottom-right"));
    const denied = await pet.evaluate(async () => {
      const state = await window.petRuntime.getState();
      return window.petRuntime.beginEdge(
        "bottom",
        "peek",
        state.movementRevision,
        null,
      );
    });
    assert.equal(denied, null, "Automatic cooldown must be enforced by main");

    await deps.trayClick(app, "hide");
    await record(pet);
    await deps.trayClick(app, "show");
    await waitClip(pet, "edge_spawn_bottom");
    await waitVisibleIdle(pet);
    const showTrace = await trace(pet);
    await setFrequency(settings, "frequent");
    assert.equal(
      JSON.parse(await readFile(join(path, "settings.json"), "utf8"))
        .peekFrequency,
      "frequent",
    );
    const frequentBlocked = await pet.evaluate(async () => {
      const state = await window.petRuntime.getState();
      return window.petRuntime.beginEdge(
        "bottom",
        "peek",
        state.movementRevision,
        null,
      );
    });
    assert.equal(frequentBlocked, null);
    await setFrequency(settings, "off");
    await deps.trayClick(app, "hide");
    await record(pet);
    await deps.trayClick(app, "show");
    await waitVisibleIdle(pet);
    await pause(1000);
    assert.ok(
      !(await trace(pet)).some((entry) => entry.clip.startsWith("edge_")),
    );
    await settings.screenshot({ path: "dist/phase-7-settings.png" });
    await deps.quitByTray(app);
    run = await deps.launch(7, path);
    app = run.app;
    ({ pet, settings } = await deps.windows(app));
    assert.equal(
      await settings.getByRole("combobox", { name: "Edge peeks" }).inputValue(),
      "off",
    );
    await record(pet);
    await pause(1200);
    assert.ok(
      !(await trace(pet)).some((entry) => entry.clip.startsWith("edge_")),
    );
    assert.deepEqual(run.errors, []);
    await deps.quitByTray(app);
    console.log(
      "PASS: startup/show entrances, native cooldown, frequency changes, opt-out and saved restart.",
    );
    return {
      result: "spawn and cadence",
      entrance,
      initialTrace,
      showTrace,
      frequencyPersisted: "off",
    };
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(path, { recursive: true, force: true });
  }
}

export async function verifyEdgeBehavior(deps) {
  const evidence = [
    await verifyManualPeeks(deps),
    await verifySpawnAndFrequency(deps),
  ];
  await writeFile(
    "dist/phase-7-edges.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
}
