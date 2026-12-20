/* global window, getComputedStyle, document, AbortSignal, console, process */
import { _electron as electron } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { mkdtemp, rm, readFile, writeFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const profile = await mkdtemp(join(tmpdir(), "mallow-smoke-"));
const trayModule = resolve("dist/desktop/tray-menu.js");

async function launch() {
  const app = await electron.launch({
    args: [".", "--user-data-dir=" + profile],
    timeout: 30000,
  });
  const errors = [];
  app.on("window", (page) =>
    page.on("pageerror", (error) => errors.push(error.message)),
  );
  return { app, errors };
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
  await pet.locator('canvas[data-pose="idle_stand_front"]').waitFor();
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

let app;
try {
  let run = await launch();
  app = run.app;
  let { pet, settings } = await windows(app);
  assert.equal(
    await realpath(await app.evaluate(({ app }) => app.getPath("userData"))),
    await realpath(profile),
  );
  assert.equal(app.windows().length, 2);
  assert.equal(await pet.evaluate(() => typeof window.companion), "undefined");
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
  await pet.screenshot({ path: "dist/pet-preview.png", omitBackground: true });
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
    JSON.parse(await readFile(join(profile, "placement.json"), "utf8")),
    { version: 1, corner: "bottom-left" },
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
  assert.deepEqual(run.errors, []);
  await quitByTray(app);

  run = await launch();
  app = run.app;
  ({ pet, settings } = await windows(app));
  await verifyCorner(app, "bottom-left");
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
} finally {
  if (app && app.process().exitCode === null) await app.close();
  await rm(profile, { recursive: true, force: true });
}
