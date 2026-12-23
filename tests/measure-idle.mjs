/* global console, window, document, MutationObserver */
import { _electron as electron } from "playwright-core";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import process from "node:process";

const profile = await mkdtemp(join(tmpdir(), "mallow-idle-"));
const duration = 300000;
let app;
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
  assert.ok(pet && settings);
  await pet.locator("canvas[data-clip][data-pose]").waitFor({ timeout: 15000 });
  await settings
    .getByRole("button", { name: "Bottom right" })
    .and(settings.locator('[aria-pressed="true"]'))
    .waitFor({ timeout: 15000 });
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()
      .find((win) => win.webContents.getURL().endsWith("/settings.html"))
      .hide();
  });
  await pause(5000);
  await pet.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const state = {
      clips: [],
      primary: [],
      moods: [],
      pivot: canvas.dataset.pivot,
      pivotChanged: false,
      idleReturns: 0,
      lastClip: canvas.dataset.clip,
      renderStart: Number(canvas.dataset.renderCount),
    };
    window.idleEvidence = state;
    new MutationObserver(() => {
      if (canvas.dataset.pivot !== state.pivot) state.pivotChanged = true;
      const clip = canvas.dataset.clip;
      if (!state.clips.includes(clip)) state.clips.push(clip);
      const primary = canvas.dataset.primary;
      const mood = canvas.dataset.mood;
      if (!state.primary.includes(primary)) state.primary.push(primary);
      if (!state.moods.includes(mood)) state.moods.push(mood);
      if (clip === "idle_stand" && state.lastClip !== "idle_stand")
        state.idleReturns++;
      state.lastClip = clip;
    }).observe(canvas, { attributes: true });
  });
  // Read behavior coverage through the main-process test connection on each
  // sample, so an idle renderer debugger connection cannot lose the entire run.
  const sample = () =>
    app.evaluate(async ({ app, BrowserWindow }) => {
      const win = BrowserWindow.getAllWindows().find((win) =>
        win.webContents.getURL().endsWith("/pet.html"),
      );
      const animation = await win.webContents.executeJavaScript(
        '({...window.idleEvidence, renderedFrames:Number(document.querySelector("canvas").dataset.renderCount)-window.idleEvidence.renderStart})',
      );
      return {
        petVisible: win.isVisible(),
        animation,
        processes: app.getAppMetrics().map((metric) => ({
          type: metric.type,
          cpu: metric.cpu.percentCPUUsage,
          workingSetKiB: metric.memory.workingSetSize,
        })),
      };
    });
  await sample(); // prime CPU interval
  const started = performance.now();
  const observations = [];
  let animation;
  for (let target = 15000; target <= duration; target += 15000) {
    await pause(Math.max(0, started + target - performance.now()));
    const measured = await sample();
    assert.equal(measured.petVisible, true);
    animation = measured.animation;
    const cpu = measured.processes.reduce((sum, p) => sum + p.cpu, 0);
    const rss =
      measured.processes.reduce((sum, p) => sum + p.workingSetKiB, 0) / 1024;
    observations.push({
      elapsedSeconds: Math.round((performance.now() - started) / 1000),
      cpuPercent: cpu,
      workingSetMiB: rss,
      processes: measured.processes,
      animation: {
        lastClip: animation.lastClip,
        primary: animation.primary,
        moods: animation.moods,
        idleReturns: animation.idleReturns,
        renderedFrames: animation.renderedFrames,
      },
    });
    await writeFile(
      "dist/phase-3-idle-partial.json",
      JSON.stringify({ animation, observations }, null, 2) + "\n",
    );
    console.log(
      `Sample ${observations.length}/20: CPU ${cpu.toFixed(2)}%, summed working set ${rss.toFixed(1)} MiB`,
    );
  }
  assert.equal(animation.pivotChanged, false);
  assert.ok(animation.idleReturns >= 3);
  for (const clip of [
    "idle_stand",
    "stand_to_sit",
    "idle_sit",
    "idle_look_around",
    "sleep_breathe",
    "wake_gentle",
    "sit_to_stand",
  ])
    assert.ok(
      animation.clips.includes(clip),
      "Autonomous routine missed " + clip,
    );
  for (const primary of ["standing", "seated", "sleeping", "waking"])
    assert.ok(
      animation.primary.includes(primary),
      "Missing primary " + primary,
    );
  const result = {
    animation,
    date: new Date().toISOString(),
    platform: process.platform,
    arch: process.arch,
    durationSeconds: Math.round((performance.now() - started) / 1000),
    cpuMean:
      observations.reduce((sum, o) => sum + o.cpuPercent, 0) /
      observations.length,
    cpuMax: Math.max(...observations.map((o) => o.cpuPercent)),
    workingSetFirstMiB: observations[0].workingSetMiB,
    workingSetLastMiB: observations.at(-1).workingSetMiB,
    workingSetMaxMiB: Math.max(...observations.map((o) => o.workingSetMiB)),
    observations,
  };
  await writeFile(
    "dist/phase-3-idle.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  await rm("dist/phase-3-idle-partial.json", { force: true });
  console.log("Five-minute idle measurement saved to dist/phase-3-idle.json.");
} finally {
  if (app && app.process().exitCode === null) await app.close();
  await rm(profile, { recursive: true, force: true });
}
