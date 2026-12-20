/* global window, getComputedStyle, document, AbortSignal, console */
import { _electron as electron } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";

const app = await electron.launch({ args: ["."], timeout: 30000 });
const errors = [];
app.on("window", (page) =>
  page.on("pageerror", (error) => errors.push(error.message)),
);
try {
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
  await pet.locator("canvas").waitFor();
  await settings.getByRole("switch").waitFor();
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
  assert.equal(await pet.locator("#root.outlined").count(), 0);
  const windows = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((win) => ({
      pet: win.webContents.getURL().endsWith("/pet.html"),
      top: win.isAlwaysOnTop(),
      visible: win.isVisible(),
      focusable: win.isFocusable(),
    })),
  );
  assert.ok(windows.every((win) => win.visible));
  assert.ok(windows.some((win) => win.pet && win.top && !win.focusable));
  await settings.screenshot({ path: "dist/settings-preview.png" });
  await settings.getByRole("switch").click();
  await pet.locator("#root.outlined").waitFor();
  await settings.locator('[role="switch"][aria-checked="true"]').waitFor();
  await settings.getByRole("switch").press("Space");
  await pet.locator("#root.outlined").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
  const exited = once(app.process(), "exit", {
    signal: AbortSignal.timeout(10000),
  });
  await settings.getByRole("button", { name: "Quit Mallow" }).click();
  const [code] = await exited;
  assert.equal(code, 0);
  console.log(
    "PASS: two visible windows, Pixi canvas, isolated bridge, outline on/off and clean Quit.",
  );
} finally {
  if (app.process().exitCode === null) await app.close();
}
