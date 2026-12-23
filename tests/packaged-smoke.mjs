/* global window, process, console, AbortSignal, setTimeout */
// Drives a PACKAGED Mallow build (app.isPackaged === true). Usage:
//   node tests/packaged-smoke.mjs --executable <Mallow binary> [--output <json>]
import { _electron as electron } from "playwright-core";
import assert from "node:assert/strict";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { URL } from "node:url";
import { dirname, join, resolve } from "node:path";

const TEST_NAME = "Pebble";
const RUN_KEY = String.raw`HKCU\Software\Microsoft\Windows\CurrentVersion\Run`;
const RUN_VALUE = "com.sadra.mallow";
const OFFLINE_SCHEMES = new Set(["file:", "data:", "blob:", "devtools:"]);

function option(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
const executablePath = option("--executable");
if (!executablePath)
  throw new Error(
    "Usage: node tests/packaged-smoke.mjs --executable <path> [--output <json>]",
  );
const output = resolve(
  option("--output") ?? "dist/phase-10-packaged-smoke.json",
);

const checks = [];
function pass(label, details = {}) {
  checks.push({ check: label, result: "pass", ...details });
  console.log("PASS: " + label);
}

async function launch(profile) {
  const app = await electron.launch({
    executablePath: resolve(executablePath),
    args: ["--user-data-dir=" + profile],
    timeout: 30000,
  });
  const requests = [];
  const errors = [];
  const track = (page) => {
    page.on("request", (request) => requests.push(request.url()));
    page.on("pageerror", (error) => errors.push(error.message));
  };
  app.context().on("request", (request) => requests.push(request.url()));
  for (const page of app.windows()) track(page);
  app.on("window", track);
  // Main-process guard: any non-local request from any session is recorded
  // for the rest of the run (renderer events alone can miss early loads).
  await app.evaluate(({ session }) => {
    globalThis.mallowNetworkAttempts = [];
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      const scheme = new URL(details.url).protocol;
      if (!["file:", "data:", "blob:", "devtools:"].includes(scheme))
        globalThis.mallowNetworkAttempts.push(scheme);
      callback({});
    });
  });
  return { app, requests, errors };
}

const networkAttempts = (app) =>
  app.evaluate(() => globalThis.mallowNetworkAttempts ?? []);

async function windows(app) {
  const end = Date.now() + 20000;
  const find = (name) =>
    app.windows().find((page) => page.url().endsWith("/" + name + ".html"));
  while (Date.now() < end && !(find("pet") && find("settings")))
    await pause(100);
  const pet = find("pet");
  const settings = find("settings");
  assert.ok(
    pet && settings,
    "Missing windows: " + app.windows().map((page) => page.url()),
  );
  pet.setDefaultTimeout(10000);
  settings.setDefaultTimeout(10000);
  await pet.locator("canvas[data-clip][data-pose]").waitFor();
  // Reload Settings once the listeners exist so its local page and assets are
  // always observed; otherwise the offline check races the initial load.
  await settings.reload();
  await settings.getByRole("textbox", { name: "Pet name" }).waitFor();
  return { pet, settings };
}

const getState = (settings) =>
  settings.evaluate(() => window.companion.getState());

async function waitForState(settings, key, value) {
  for (let tries = 0; tries < 100; tries++) {
    if ((await getState(settings))[key] === value) return;
    await pause(100);
  }
  throw new Error("Setting did not update: " + key);
}

async function trayClick(app, id) {
  // The packaged app path is the app folder that holds dist/ (no asar).
  await app.evaluate(({ app: electronApp }, id) => {
    const modulePath =
      electronApp.getAppPath().replace(/[\\/]+$/, "") +
      "/dist/desktop/tray-menu.js";
    const menu = process
      .getBuiltinModule("module")
      .createRequire(modulePath)(modulePath)
      .currentTrayMenu();
    const item = menu.getMenuItemById(id);
    if (!item || !item.enabled)
      throw new Error("Missing/disabled tray action " + id);
    item.click(item, undefined, {});
  }, id);
}

async function quitByTray(app) {
  const exited = once(app.process(), "exit", {
    signal: AbortSignal.timeout(10000),
  });
  // An IPC evaluation can close before its result returns when Quit succeeds.
  await trayClick(app, "quit").catch(() => {});
  const [code] = await exited;
  assert.equal(code, 0, "Packaged app exit code");
}

function registryValue() {
  try {
    const text = execFileSync("reg", ["query", RUN_KEY, "/v", RUN_VALUE], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    const line = text
      .split(/\r?\n/)
      .find((item) => item.trim().startsWith(RUN_VALUE));
    const match = line && /^\s*\S+\s+REG_\w+\s+(.*)$/.exec(line);
    return match ? match[1].trim() : text.trim();
  } catch {
    return null;
  }
}

const profile = await mkdtemp(join(tmpdir(), "mallow-packaged-"));
let run;
let failure = null;
const allRequests = [];
const mainNetwork = [];
const notes = [];
try {
  const profileReal = realpathSync.native(profile);

  // 1. Packaged and isolated profile.
  run = await launch(profile);
  let { app } = run;
  const info = await app.evaluate(({ app: electronApp }) => ({
    packaged: electronApp.isPackaged,
    userData: electronApp.getPath("userData"),
    version: electronApp.getVersion(),
  }));
  assert.equal(info.packaged, true, "app.isPackaged must be true");
  assert.equal(
    realpathSync.native(info.userData).toLowerCase(),
    profileReal.toLowerCase(),
    "userData must be the temporary profile",
  );
  pass("app.isPackaged is true and userData is the isolated temp profile");

  // 2. Windows, first-run naming, no dev-only bridge members.
  let { pet, settings } = await windows(app);
  let state = await getState(settings);
  assert.equal(state.name, null, "First run must offer naming");
  await settings.getByRole("button", { name: "Adopt", exact: true }).waitFor();
  const settingsBridge = await settings.evaluate(() => ({
    keys: Object.keys(window.companion),
    hasPreview: "preview" in window.companion,
    hasOutline: "setOutline" in window.companion,
    hasPetRuntime: "petRuntime" in window,
  }));
  assert.equal(settingsBridge.hasPreview, false, "preview must be absent");
  assert.equal(settingsBridge.hasOutline, false, "setOutline must be absent");
  assert.equal(
    await settings.getByLabel("Choose an animation").count(),
    0,
    "Development animation selector must not render",
  );
  const petBridge = await pet.evaluate(async () => ({
    hasCompanion: "companion" in window,
    keys: Object.keys(window.petRuntime),
    development: (await window.petRuntime.getState()).development,
  }));
  assert.equal(petBridge.hasCompanion, false, "Pet must not expose companion");
  assert.equal(petBridge.development, false, "Runtime must not be development");
  for (const key of petBridge.keys)
    assert.ok(
      !/preview|outline|debug|trigger/i.test(key),
      "Dev-only pet bridge member: " + key,
    );
  pass(
    "pet and settings windows exist; naming offered; no dev-only bridge members",
    {
      settingsBridgeKeys: settingsBridge.keys,
      petBridgeKeys: petBridge.keys,
    },
  );

  // 3. DevTools cannot open.
  const devtools = await app.evaluate(async ({ BrowserWindow }) => {
    const results = [];
    for (const win of BrowserWindow.getAllWindows()) {
      try {
        win.webContents.openDevTools({ mode: "detach" });
      } catch {
        /* Refusal is acceptable. */
      }
      await new Promise((done) => setTimeout(done, 500));
      results.push({
        url: win.webContents.getURL().split("/").pop(),
        opened: win.webContents.isDevToolsOpened(),
      });
    }
    return results;
  });
  assert.ok(devtools.length >= 2, "Expected at least two windows");
  for (const item of devtools)
    assert.equal(item.opened, false, "DevTools opened for " + item.url);
  pass("DevTools cannot open in any window", {
    windows: devtools.map((item) => item.url),
  });

  // 5. Naming through the real UI.
  await settings.getByRole("textbox", { name: "Pet name" }).fill(TEST_NAME);
  await settings.getByRole("button", { name: "Adopt", exact: true }).click();
  await waitForState(settings, "name", TEST_NAME);
  const saved = JSON.parse(
    await readFile(join(profile, "settings.json"), "utf8"),
  );
  assert.equal(JSON.stringify(saved).includes(TEST_NAME), true);
  assert.equal(saved.name ?? saved.settings?.name, TEST_NAME);
  pass("pet named through the Settings UI and persisted to settings.json");

  // 6. Launch at login.
  state = await getState(settings);
  if (process.platform === "win32") {
    assert.equal(state.loginSupported, true, "Login must be supported");
    const expected = `"${resolve(executablePath)}" --mallow-login`;
    await settings.evaluate(() =>
      window.companion.updateSettings({ launchAtLogin: true }),
    );
    await waitForState(settings, "launchAtLogin", true);
    const enabled = registryValue();
    const match =
      enabled !== null && enabled.toLowerCase() === expected.toLowerCase();
    checks.push({ check: "login registry value", expected, observed: enabled });
    assert.ok(
      match,
      `Run key value differs. Expected ${expected} but observed ${enabled}`,
    );
    await settings.evaluate(() =>
      window.companion.updateSettings({ launchAtLogin: false }),
    );
    await waitForState(settings, "launchAtLogin", false);
    assert.equal(registryValue(), null, "Run key value must be removed");
    pass("launch at login writes the exact Run value and removes it");
  } else {
    assert.equal(state.loginSupported, false);
    notes.push("Launch at login skipped: only supported in packaged Windows.");
    pass(
      "launch at login reported unsupported on " +
        process.platform +
        " (skipped)",
    );
  }

  // 7. Quit by tray.
  allRequests.push(...run.requests);
  mainNetwork.push(...(await networkAttempts(app)));
  assert.deepEqual(run.errors, [], "Renderer page errors");
  await quitByTray(app);
  pass("tray quit exits with code 0");
  run = undefined;

  // 8. Relaunch with the same profile.
  run = await launch(profile);
  app = run.app;
  ({ pet, settings } = await windows(app));
  state = await getState(settings);
  assert.equal(state.name, TEST_NAME, "Saved name must be restored");
  await settings.getByRole("heading", { level: 1, name: TEST_NAME }).waitFor();
  assert.equal(
    await settings.getByRole("button", { name: "Adopt", exact: true }).count(),
    0,
    "Naming must not be offered again",
  );
  assert.equal(
    await app.evaluate(({ app: electronApp }) => electronApp.isPackaged),
    true,
  );
  allRequests.push(...run.requests);
  mainNetwork.push(...(await networkAttempts(app)));
  assert.deepEqual(run.errors, [], "Renderer page errors after relaunch");
  await quitByTray(app);
  run = undefined;
  pass("relaunch restores the saved name without offering naming again");

  // 4. Offline: only local schemes were requested in either run.
  const bySchema = {};
  for (const url of allRequests) {
    const scheme = new URL(url).protocol;
    bySchema[scheme] = (bySchema[scheme] ?? 0) + 1;
    assert.ok(
      OFFLINE_SCHEMES.has(scheme),
      "Network scheme requested: " + scheme,
    );
  }
  assert.ok(allRequests.length > 0, "No requests observed; tracking is broken");
  assert.deepEqual(mainNetwork, [], "Main-process network requests observed");
  checks.push({
    check: "requests by scheme",
    counts: bySchema,
    mainProcessNetworkAttempts: mainNetwork.length,
  });
  pass("no network requests; only local schemes: " + JSON.stringify(bySchema));
} catch (error) {
  failure = error;
  console.error("FAIL: " + (error?.stack ?? error));
} finally {
  if (run?.app) {
    const child = run.app.process();
    await run.app.close().catch(() => {});
    if (child.exitCode === null) child.kill();
  }
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  const evidence = {
    result: failure ? "fail" : "pass",
    platform: process.platform,
    arch: process.arch,
    date: new Date().toISOString(),
    checks,
    notes,
    ...(failure
      ? { failure: String(failure?.message ?? failure).split("\n")[0] }
      : {}),
  };
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(evidence, null, 2) + "\n");
}
if (failure) process.exit(1);
console.log(
  "Packaged smoke passed: " +
    checks.filter((c) => c.result === "pass").length +
    " groups",
);
