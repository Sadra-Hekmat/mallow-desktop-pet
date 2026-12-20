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
  app = await electron.launch({
    args: [".", "--user-data-dir=" + profile],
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
      if (clip === "idle_stand" && state.lastClip !== "idle_stand")
        state.idleReturns++;
      state.lastClip = clip;
    }).observe(canvas, { attributes: true });
  });
  const sample = () =>
    app.evaluate(({ app, BrowserWindow }) => ({
      petVisible: BrowserWindow.getAllWindows()
        .find((win) => win.webContents.getURL().endsWith("/pet.html"))
        .isVisible(),
      processes: app.getAppMetrics().map((metric) => ({
        type: metric.type,
        cpu: metric.cpu.percentCPUUsage,
        workingSetKiB: metric.memory.workingSetSize,
      })),
    }));
  await sample(); // prime CPU interval
  const started = performance.now();
  const observations = [];
  for (let target = 15000; target <= duration; target += 15000) {
    await pause(Math.max(0, started + target - performance.now()));
    const measured = await sample();
    assert.equal(measured.petVisible, true);
    const cpu = measured.processes.reduce((sum, p) => sum + p.cpu, 0);
    const rss =
      measured.processes.reduce((sum, p) => sum + p.workingSetKiB, 0) / 1024;
    observations.push({
      elapsedSeconds: Math.round((performance.now() - started) / 1000),
      cpuPercent: cpu,
      workingSetMiB: rss,
      processes: measured.processes,
    });
    console.log(
      `Sample ${observations.length}/20: CPU ${cpu.toFixed(2)}%, summed working set ${rss.toFixed(1)} MiB`,
    );
  }
  const animation = await pet.evaluate(() => ({
    ...window.idleEvidence,
    renderedFrames:
      Number(document.querySelector("canvas").dataset.renderCount) -
      window.idleEvidence.renderStart,
  }));
  assert.equal(animation.pivotChanged, false);
  assert.ok(animation.idleReturns >= 10);
  for (const clip of [
    "idle_stand",
    "idle_blink",
    "idle_ear_twitch_left",
    "idle_ear_twitch_right",
    "idle_clover_sway",
    "idle_tail_flick",
  ])
    assert.ok(animation.clips.includes(clip), "Idle sequence missed " + clip);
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
    "dist/phase-2-idle.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log("Five-minute idle measurement saved to dist/phase-2-idle.json.");
} finally {
  if (app && app.process().exitCode === null) await app.close();
  await rm(profile, { recursive: true, force: true });
}
