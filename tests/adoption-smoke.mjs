/* global window, document, process */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

const trayModule = resolve("dist/desktop/tray-menu.js");
function localMinute(now) {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
async function snapshot(settings) {
  return settings.evaluate(() => window.companion.getState());
}
async function patch(settings, value) {
  return settings.evaluate(
    (settingsPatch) => window.companion.updateSettings(settingsPatch),
    value,
  );
}
async function waitForState(settings, key, value) {
  for (let tries = 0; tries < 75; tries++) {
    if ((await snapshot(settings))[key] === value) return;
    await pause(100);
  }
  throw new Error(`Setting did not update: ${key}`);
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
async function cardVisible(app) {
  return app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some(
      (win) =>
        win.webContents.getURL().endsWith("/content.html") && win.isVisible(),
    ),
  );
}
async function trayLabel(app, id) {
  return app.evaluate(
    (_electron, { path, id }) =>
      process
        .getBuiltinModule("module")
        .createRequire(path)(path)
        .currentTrayMenu()
        .getMenuItemById(id).label,
    { path: trayModule, id },
  );
}
async function nativeSettingsVisible(app) {
  return app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((win) => win.webContents.getURL().endsWith("/settings.html"))
      .isVisible(),
  );
}
async function atScale(deps, app, pet, scale, corner = "bottom-right") {
  const { actual, area } = await deps.bounds(app);
  const size = Math.min(64 * scale, area.width, area.height);
  assert.deepEqual(actual, {
    width: size,
    height: size,
    x:
      area.x +
      (corner === "bottom-left"
        ? Math.min(24, Math.max(0, area.width - size))
        : Math.max(0, area.width - size - 24)),
    y: area.y + Math.max(0, area.height - size - 24),
  });
  await pet.waitForFunction(
    (scale) =>
      document.querySelector("canvas").dataset.pivot ===
      `${32 * scale},${59 * scale}`,
    scale,
  );
}

export async function verifyAdoption(deps) {
  const profile = await mkdtemp(join(tmpdir(), "mallow-adoption-"));
  let run;
  try {
    run = await deps.launch(42, profile);
    const { app, errors } = run;
    const { pet, settings } = await deps.windows(app);
    const nameField = settings.getByRole("textbox", { name: "Pet name" });
    const adopt = settings.getByRole("button", { name: "Adopt", exact: true });
    await nameField.waitFor();
    assert.equal((await snapshot(settings)).name, null);
    await settings
      .locator('section[aria-labelledby="adoption-title"]')
      .screenshot({ path: "dist/phase-9-adoption.png" });
    assert.equal(await adopt.isEnabled(), false);
    await nameField.fill(" ");
    assert.equal(await adopt.isEnabled(), false);
    await nameField.fill("a".repeat(33));
    assert.equal(await adopt.isEnabled(), false);
    for (const invalid of [
      { name: " " },
      { name: "a".repeat(33) },
      { name: null },
      { scale: 5 },
      { volume: 101 },
      { preferredDisplayId: 999999 },
      { launchAtLogin: true },
      { unexpected: true },
    ]) {
      assert.equal(
        await settings.evaluate(async (value) => {
          try {
            await window.companion.updateSettings(value);
            return false;
          } catch {
            return true;
          }
        }, invalid),
        true,
      );
    }
    const literal = "<b>🌷</b>";
    await nameField.fill(`  ${literal}  `);
    await adopt.click();
    await waitForState(settings, "name", literal);
    await settings
      .getByRole("heading", { level: 1, name: literal, exact: true })
      .waitFor();
    assert.equal(await settings.locator("h1 b").count(), 0);
    assert.equal(await trayLabel(app, "quit"), `Quit ${literal}`);
    await patch(settings, {
      peekFrequency: "off",
      cursorPlay: false,
      pounceEnabled: false,
      clickReactions: false,
    });
    await settings.getByRole("switch", { name: "Pause pet" }).click();
    await pet
      .locator('canvas[data-paused="true"][data-clip="idle_stand"]')
      .waitFor();
    const count = await pet.locator("canvas").getAttribute("data-render-count");
    const before = (await deps.bounds(app)).actual;
    await pause(700);
    assert.equal(
      await pet.locator("canvas").getAttribute("data-render-count"),
      count,
    );
    assert.deepEqual((await deps.bounds(app)).actual, before);
    assert.deepEqual(
      await pet.evaluate(
        async () => (await window.petRuntime.getState()).walkDirections,
      ),
      [],
    );
    await deps.trayClick(app, "resume");
    await pet.locator('canvas[data-behavior-mode="automatic"]').waitFor();
    await settings
      .getByRole("combobox", { name: "Pet size" })
      .selectOption("2");
    await waitForState(settings, "scale", 2);
    await atScale(deps, app, pet, 2);
    await settings
      .getByRole("combobox", { name: "Pet size" })
      .selectOption("4");
    await waitForState(settings, "scale", 4);
    await atScale(deps, app, pet, 4);
    await settings.getByRole("switch", { name: "Always on top" }).click();
    await waitForState(settings, "alwaysOnTop", false);
    assert.equal((await deps.bounds(app)).top, false);
    await settings.getByRole("button", { name: "Bottom left" }).click();
    await waitForState(settings, "corner", "bottom-left");
    await atScale(deps, app, pet, 4, "bottom-left");
    await deps.trayClick(app, "reset");
    await atScale(deps, app, pet, 4, "bottom-left");
    const preferred = (await snapshot(settings)).displays[0].id;
    await settings
      .getByRole("combobox", { name: "Preferred monitor" })
      .selectOption(String(preferred));
    await waitForState(settings, "preferredDisplayId", preferred);
    await patch(settings, { preferredDisplayId: null });
    await settings.getByRole("combobox", { name: "Volume" }).selectOption("25");
    await waitForState(settings, "volume", 25);
    assert.equal(
      await settings.getByRole("button", { name: "Play sample" }).isEnabled(),
      false,
    );
    await settings.getByRole("switch", { name: "Mute", exact: true }).click();
    await waitForState(settings, "muted", false);
    await settings.getByRole("button", { name: "Play sample" }).click();
    await settings.getByRole("button", { name: "Play sample" }).waitFor();
    await settings.getByRole("switch", { name: "Mute", exact: true }).click();
    await waitForState(settings, "muted", true);
    await deps.trayClick(app, "focus");
    await waitForState(settings, "focusMode", true);
    await deps.trayClick(app, "focus");
    await waitForState(settings, "focusMode", false);
    const registered = await app.evaluate(({ globalShortcut }) =>
      globalShortcut.isRegistered("CommandOrControl+Alt+Shift+M"),
    );
    assert.equal(Boolean((await snapshot(settings)).focusShortcut), registered);
    await patch(settings, { remindersEnabled: false });
    await settings.evaluate(
      (dueAt) =>
        window.companion.content.add({
          title: "Sample reminder",
          repeat: "none",
          dueAt,
        }),
      localMinute(Date.now() - 60000),
    );
    assert.equal(await cardVisible(app), false);
    await patch(settings, { remindersEnabled: true });
    const card = await cardPage(app);
    await card.getByRole("heading", { name: "Sample reminder" }).waitFor();
    await card.getByText(`From ${literal}`, { exact: true }).waitFor();
    assert.equal(await card.locator(".source b").count(), 0);
    await card.screenshot({ path: "dist/phase-9-personalized-card.png" });
    await card.getByRole("button", { name: "Done" }).click();
    await nameField.fill("Luna 🐈");
    await settings.getByRole("button", { name: "Rename", exact: true }).click();
    await waitForState(settings, "name", "Luna 🐈");
    await settings
      .getByRole("heading", { level: 1, name: "Luna 🐈" })
      .waitFor();
    await settings
      .locator('section[aria-labelledby="adoption-title"]')
      .screenshot({ path: "dist/phase-9-named.png" });
    await settings
      .locator('section[aria-labelledby="surface-title"]')
      .screenshot({ path: "dist/phase-9-settings.png" });
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((win) => win.webContents.getURL().endsWith("/settings.html"))
        .close(),
    );
    assert.equal(await nativeSettingsVisible(app), false);
    await deps.trayClick(app, "settings");
    assert.equal(await nativeSettingsVisible(app), true);
    await deps.trayClick(app, "hide");
    assert.equal((await deps.bounds(app)).visible, false);
    await deps.trayClick(app, "show");
    assert.equal((await deps.bounds(app)).visible, true);
    await deps.trayClick(app, "pause");
    await waitForState(settings, "paused", true);
    assert.deepEqual(errors, []);
    await deps.quitByTray(app);
    run = await deps.launch(42, profile);
    let reopened = await deps.windows(run.app);
    const restored = await snapshot(reopened.settings);
    assert.equal(restored.name, "Luna 🐈");
    assert.equal(restored.paused, true);
    assert.equal(restored.scale, 4);
    assert.equal(restored.alwaysOnTop, false);
    assert.equal(restored.volume, 25);
    assert.equal(restored.muted, true);
    await reopened.pet.locator('canvas[data-paused="true"]').waitFor();
    await atScale(deps, run.app, reopened.pet, 4, "bottom-left");
    await deps.trayClick(run.app, "resume");
    await deps.quitByTray(run.app);
    const backup = JSON.parse(
      await readFile(join(profile, "settings.json.bak"), "utf8"),
    );
    const bad = "{invalid settings test";
    await writeFile(join(profile, "settings.json"), bad);
    run = await deps.launch(42, profile);
    reopened = await deps.windows(run.app);
    const recovered = await snapshot(reopened.settings);
    assert.equal(recovered.name, backup.name);
    assert.equal(recovered.scale, backup.scale);
    const archived = (await readdir(profile)).find((file) =>
      file.startsWith("settings.json.invalid-"),
    );
    assert.ok(archived);
    assert.equal(await readFile(join(profile, archived), "utf8"), bad);
    await deps.quitByTray(run.app);
    await writeFile(
      "dist/phase-9-adoption.json",
      JSON.stringify(
        {
          result: "pass",
          nameValidation: true,
          pausedRestored: true,
          scales: [2, 4],
          nameInCard: true,
          trayRecovery: true,
          shortcutRegistered: registered,
          loginOS: "packaged Windows pending",
          recovery: true,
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
