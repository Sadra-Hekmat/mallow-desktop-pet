/* global window, document, console, MutationObserver */
import { _electron as electron } from "playwright-core";
import {
  mkdtemp,
  rm,
  writeFile,
  rename,
  readFile,
  readdir,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import process from "node:process";
import { createHash } from "node:crypto";

function numberOption(key, fallback, min, max) {
  const index = process.argv.indexOf(key);
  const value = index < 0 ? fallback : Number(process.argv[index + 1]);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`Invalid ${key}`);
  return value;
}
const durationSeconds = numberOption("--duration-seconds", 7200, 60, 7200);
const sampleSeconds = numberOption("--sample-seconds", 30, 5, 60);
if (durationSeconds % sampleSeconds !== 0)
  throw new Error("Duration must be a multiple of the sample interval");
const pilot = durationSeconds !== 7200;
const output = `dist/phase-10-resources${pilot ? "-pilot" : ""}.json`;
const fingerprint = createHash("sha256");
async function hashTree(root, directory) {
  for (const entry of (
    await readdir(join(root, directory), { withFileTypes: true })
  ).sort((a, b) => a.name.localeCompare(b.name))) {
    const relative = `${directory}/${entry.name}`;
    if (entry.isDirectory()) await hashTree(root, relative);
    else if (entry.isFile())
      fingerprint.update(relative + "\n").update(
        createHash("sha256")
          .update(await readFile(join(root, relative)))
          .digest("hex") + "\n",
      );
    else throw new Error("Unexpected build directory entry");
  }
}
for (const directory of ["core", "desktop", "renderer"])
  await hashTree("dist", directory);
const buildHash = fingerprint.digest("hex");
const profile = await mkdtemp(join(tmpdir(), "mallow-release-measure-"));
let app, child;
const report = {
  result: "running",
  pilot,
  date: new Date().toISOString(),
  platform: process.platform,
  arch: process.arch,
  buildFingerprint: buildHash,
  configuration: {
    scale: 3,
    alwaysOnTop: false,
    muted: true,
    cursorPlay: false,
    remindersEnabled: false,
    factsEnabled: false,
    controlledAffectionAndEdgeBursts: true,
    syntheticSuspendResume: true,
  },
  requestedSeconds: durationSeconds,
  sampleSeconds,
  observations: [],
  activity: [],
  wakeChecks: [],
};
async function record() {
  await writeFile(output + ".tmp", JSON.stringify(report, null, 2) + "\n");
  await rename(output + ".tmp", output);
}
function petWindow() {
  return app.windows().find((page) => page.url().endsWith("/pet.html"));
}
async function stateSample() {
  const sampledAt = performance.now();
  const result = await app.evaluate(async ({ app, BrowserWindow }) => {
    const pet = BrowserWindow.getAllWindows().find((win) =>
      win.webContents.getURL().endsWith("/pet.html"),
    );
    const animation = await pet.webContents.executeJavaScript(
      `(() => { const canvas = document.querySelector('canvas'); return {clip: canvas.dataset.clip, primary: canvas.dataset.primary, paused: canvas.dataset.paused === 'true', renderedFrames: Number(canvas.dataset.renderCount), pivot: canvas.dataset.pivot, trace: window.releaseTrace}; })()`,
    );
    return {
      visible: pet.isVisible(),
      animation,
      processes: app.getAppMetrics().map((metric) => ({
        type: metric.type,
        cpu: metric.cpu.percentCPUUsage,
        workingSetKiB: metric.memory.workingSetSize,
      })),
    };
  });
  return { ...result, responseMs: performance.now() - sampledAt };
}
async function waitPaused(pet, paused) {
  const started = performance.now();
  await pet.waitForFunction(
    (value) =>
      document.querySelector("canvas").dataset.paused === String(value),
    paused,
    { timeout: 10000, polling: 50 },
  );
  return Math.round(performance.now() - started);
}
async function wakeCheck(pet, elapsed) {
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("suspend"));
  const pauseMs = await waitPaused(pet, true);
  const before = await pet.locator("canvas").getAttribute("data-render-count");
  await pause(750);
  assert.equal(
    await pet.locator("canvas").getAttribute("data-render-count"),
    before,
  );
  await app.evaluate(({ powerMonitor }) => powerMonitor.emit("resume"));
  const resumeMs = await waitPaused(pet, false);
  report.wakeChecks.push({
    elapsedSeconds: elapsed,
    pauseMs,
    resumeMs,
    pausedFramesStable: true,
    type: "synthetic suspend/resume",
  });
}
function summarize(observations) {
  if (!observations.length) return null;
  const mean = (values) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const windowSize = Math.min(20, observations.length);
  const first = observations.slice(0, windowSize).map((o) => o.workingSetMiB),
    last = observations.slice(-windowSize).map((o) => o.workingSetMiB);
  let consecutive = 0,
    maxConsecutive = 0;
  for (const sample of observations) {
    consecutive = sample.cpuPercent > 3 ? consecutive + 1 : 0;
    maxConsecutive = Math.max(maxConsecutive, consecutive);
  }
  return {
    samples: observations.length,
    cpuMean: mean(observations.map((o) => o.cpuPercent)),
    cpuMax: Math.max(...observations.map((o) => o.cpuPercent)),
    maxConsecutiveCpuOver3: maxConsecutive,
    workingSetFirstMeanMiB: mean(first),
    workingSetLastMeanMiB: mean(last),
    workingSetMaxMiB: Math.max(...observations.map((o) => o.workingSetMiB)),
    maxResponseMs: Math.max(...observations.map((o) => o.responseMs)),
  };
}
try {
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
  app = await electron.launch({
    args: [".", "--user-data-dir=" + profile, "--mallow-seed=42"],
    timeout: 30000,
  });
  // Keep the OS process handle: if the app ever exits on its own, record how.
  child = app.process();
  child.once("exit", (code, signal) => {
    report.appExit = { code, signal, at: new Date().toISOString() };
  });
  const errors = [];
  app.on("window", (page) =>
    page.on("pageerror", (error) => errors.push(error.name)),
  );
  const waitUntil = Date.now() + 15000;
  while (
    Date.now() < waitUntil &&
    !(
      petWindow() &&
      app.windows().some((page) => page.url().endsWith("/settings.html"))
    )
  )
    await pause(100);
  const pet = petWindow(),
    settings = app
      .windows()
      .find((page) => page.url().endsWith("/settings.html"));
  assert.ok(pet && settings);
  await pet.locator("canvas[data-clip][data-pose]").waitFor({ timeout: 15000 });
  await settings.evaluate(async () => {
    await window.companion.updateSettings({
      muted: true,
      alwaysOnTop: false,
      cursorPlay: false,
      clickReactions: false,
      remindersEnabled: false,
      peekFrequency: "off",
    });
    await window.companion.content.setFacts({ enabled: false });
  });
  await app.evaluate(({ BrowserWindow, screen }) => {
    screen.getCursorScreenPoint = () => ({ x: -10000, y: -10000 });
    BrowserWindow.getAllWindows()
      .find((win) => win.webContents.getURL().endsWith("/settings.html"))
      .hide();
  });
  await pet.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const trace = {
      clips: [],
      primary: [],
      moods: [],
      pivot: canvas.dataset.pivot,
      pivotChanged: false,
      renderedFrames: 0,
      last: canvas.dataset.clip,
      transitions: 0,
      walks: 0,
    };
    window.releaseTrace = trace;
    function update() {
      const clip = canvas.dataset.clip;
      if (!trace.clips.includes(clip)) trace.clips.push(clip);
      if (!trace.primary.includes(canvas.dataset.primary))
        trace.primary.push(canvas.dataset.primary);
      if (!trace.moods.includes(canvas.dataset.mood))
        trace.moods.push(canvas.dataset.mood);
      if (clip !== trace.last) {
        trace.transitions++;
        if (clip.startsWith("walk_")) trace.walks++;
        trace.last = clip;
      }
      trace.renderedFrames = Number(canvas.dataset.renderCount);
      if (canvas.dataset.pivot !== trace.pivot) trace.pivotChanged = true;
    }
    update();
    new MutationObserver(update).observe(canvas, { attributes: true });
  });
  await stateSample();
  const started = performance.now();
  let active = false,
    lastAction = -Infinity,
    actionIndex = 0,
    lastPhase = "idle";
  const firstActive = pilot ? 10 : 300;
  const activeEvery = pilot ? durationSeconds : 1200;
  const activeLength = pilot ? 25 : 90;
  const wakeTargets = pilot ? [40] : [900, 6900];
  let wakeIndex = 0;
  const actions = ["kiss-left", "right", "belly", "bottom"];
  for (
    let target = sampleSeconds;
    target <= durationSeconds;
    target += sampleSeconds
  ) {
    await pause(Math.max(0, started + target * 1000 - performance.now()));
    const result = await stateSample();
    const elapsed = Math.round((performance.now() - started) / 1000);
    const cpu = result.processes.reduce((sum, p) => sum + p.cpu, 0),
      workingSet =
        result.processes.reduce((sum, p) => sum + p.workingSetKiB, 0) / 1024;
    report.observations.push({
      elapsedSeconds: elapsed,
      phase: lastPhase,
      cpuPercent: cpu,
      workingSetMiB: workingSet,
      responseMs: Math.round(result.responseMs),
      clip: result.animation.clip,
      primary: result.animation.primary,
      renderedFrames: result.animation.renderedFrames,
      processes: result.processes,
    });
    report.animation = result.animation.trace;
    assert.equal(result.visible, true);
    assert.equal(result.animation.paused, false);
    assert.deepEqual(errors, []);
    assert.equal(report.animation.pivotChanged, false);
    if (wakeIndex < wakeTargets.length && target >= wakeTargets[wakeIndex]) {
      await wakeCheck(pet, elapsed);
      wakeIndex++;
    }
    active =
      target >= firstActive &&
      (target - firstActive) % activeEvery < activeLength;
    const nextPhase = active ? "active" : "idle";
    if (
      active &&
      target - lastAction >= Math.max(sampleSeconds, pilot ? 10 : 30)
    ) {
      await settings.evaluate(() =>
        window.companion.updateSettings({ clickReactions: true }),
      );
      const action = actions[actionIndex++ % actions.length];
      const actionStart = performance.now();
      await settings.evaluate(async (action) => {
        if (action === "right" || action === "bottom")
          await window.companion.preview.triggerEdge(action);
        else await window.companion.preview.triggerAffection(action);
      }, action);
      await pet.waitForFunction(
        (action) => {
          const clip = document.querySelector("canvas").dataset.clip;
          return action === "right" || action === "bottom"
            ? clip.startsWith("edge_")
            : action === "belly"
              ? clip.startsWith("belly_")
              : clip.startsWith("kiss_");
        },
        action,
        { timeout: 10000, polling: 50 },
      );
      report.activity.push({
        elapsedSeconds: elapsed,
        action,
        responseMs: Math.round(performance.now() - actionStart),
      });
      lastAction = target;
    } else if (!active && lastPhase === "active") {
      await settings.evaluate(() =>
        window.companion.updateSettings({ clickReactions: false }),
      );
    }
    lastPhase = nextPhase;
    report.elapsedSeconds = Math.round((performance.now() - started) / 1000);
    report.idle = summarize(
      report.observations.filter((o) => o.phase === "idle"),
    );
    report.active = summarize(
      report.observations.filter((o) => o.phase === "active"),
    );
    await record();
    console.log(
      `Resource sample ${report.observations.length}: ${elapsed}s/${durationSeconds}s, ${report.observations.at(-1).phase}, CPU ${cpu.toFixed(2)}%, working set ${workingSet.toFixed(1)} MiB`,
    );
  }
  assert.ok(report.elapsedSeconds >= durationSeconds);
  assert.ok(
    report.activity.length > 0 &&
      report.wakeChecks.length > 0 &&
      report.idle &&
      report.active,
  );
  if (!pilot) {
    for (const clip of ["idle_stand", "sleep_breathe", "wake_gentle"])
      assert.ok(
        report.animation.clips.includes(clip),
        `Missing routine clip ${clip}`,
      );
    assert.ok(report.activity.length >= 10);
  }
  const idleBlocks = [];
  for (let start = 0; start < durationSeconds; start += 900) {
    const samples = report.observations.filter(
      (o) =>
        o.phase === "idle" &&
        o.elapsedSeconds > start &&
        o.elapsedSeconds <= start + 900,
    );
    if (samples.length)
      idleBlocks.push({ startSeconds: start, ...summarize(samples) });
  }
  report.idleBlocks = idleBlocks;
  report.maxSampleGapSeconds = Math.max(
    ...report.observations.map(
      (observation, index) =>
        observation.elapsedSeconds -
        (report.observations[index - 1]?.elapsedSeconds ?? 0),
    ),
  );
  report.result = "complete";
  await record();
  console.log(`Resource measurement complete (${durationSeconds}s), ${output}`);
} catch (error) {
  report.result = "failed";
  report.error = error instanceof Error ? error.message : "Unknown test error";
  await record();
  throw error;
} finally {
  if (app && child && child.exitCode === null && child.signalCode === null)
    await app.close().catch(() => {});
  await rm(profile, { recursive: true, force: true });
}
