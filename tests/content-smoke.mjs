/* global window, document */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";

function localMinute(now) {
  const date = new Date(now);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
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

async function visible(app) {
  return app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some(
      (win) =>
        win.webContents.getURL().endsWith("/content.html") && win.isVisible(),
    ),
  );
}

async function waitVisibility(app, expected) {
  for (let tries = 0; tries < 100; tries++) {
    if ((await visible(app)) === expected) return;
    await pause(100);
  }
  throw new Error("Content visibility did not change");
}

async function focus(settings, enabled) {
  await settings.evaluate(
    (value) => window.companion.setFocusMode(value),
    enabled,
  );
}

export async function verifyContent(deps) {
  const profile = await mkdtemp(join(tmpdir(), "mallow-content-"));
  let run;
  try {
    const startedAt = Date.now() - 3_600_000;
    await writeFile(
      join(profile, "facts-state.json"),
      JSON.stringify({
        version: 1,
        startedAt,
        settings: {
          enabled: false,
          categories: [],
          dailyCap: 1,
          cadenceMs: 1_800_000,
        },
        shownAt: [],
        history: [],
      }),
    );
    await writeFile(
      join(profile, "play-settings.json"),
      JSON.stringify({
        version: 1,
        cursorPlay: false,
        clickReactions: false,
        focusMode: false,
        peekFrequency: "off",
      }),
    );
    run = await deps.launch(42, profile);
    const { app, errors } = run;
    const { pet, settings } = await deps.windows(app);
    await settings.getByRole("button", { name: "Add reminder" }).waitFor();
    await focus(settings, true);
    const title = "<b>Water break</b>";
    await settings.getByLabel("Title", { exact: true }).fill(title);
    await settings.getByLabel("Note (optional)").fill("Drink a glass of water");
    await settings
      .getByLabel("Date and local time")
      .fill(localMinute(Date.now() - 60_000));
    await settings.getByRole("button", { name: "Add reminder" }).click();
    await settings.getByText(title, { exact: true }).waitFor();
    assert.equal(await visible(app), false, "Focus suppresses due reminders");
    await focus(settings, false);
    const card = await cardPage(app);
    await waitVisibility(app, true);
    await card.getByRole("heading", { name: title, exact: true }).waitFor();
    assert.equal(await card.locator("h1 b").count(), 0);
    await pet.waitForFunction(() =>
      ["reminder_hold_sign", "reminder_wait"].includes(
        document.querySelector("canvas").dataset.clip,
      ),
    );
    assert.equal(
      await pet.locator("canvas").getAttribute("data-hit-mode"),
      "none",
    );
    await card.screenshot({ path: "dist/phase-8-reminder.png" });
    await card.getByRole("button", { name: "Snooze 5 min" }).click();
    await waitVisibility(app, false);
    await pet.waitForFunction(
      () =>
        document.querySelector("canvas").dataset.clip === "reminder_dismissed",
    );
    const saved = JSON.parse(
      await readFile(join(profile, "reminders.json"), "utf8"),
    ).reminders[0];
    assert.equal(saved.status, "snoozed");
    assert.equal(saved.lastAction, "snooze5");
    await pause(2000);
    await focus(settings, true);
    await app.evaluate(() => {
      const actualNow = Date.now.bind(Date);
      Date.now = () => actualNow() + 301_000;
    });
    await focus(settings, false);
    await waitVisibility(app, true);
    await card.getByRole("heading", { name: title }).waitFor();
    await card.getByRole("button", { name: "Done" }).click();
    await waitVisibility(app, false);
    const completed = JSON.parse(
      await readFile(join(profile, "reminders.json"), "utf8"),
    ).reminders[0];
    assert.equal(completed.status, "completed");
    assert.equal(completed.lastOccurrence, saved.lastOccurrence);
    await pause(2000);
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit("suspend"));
    await settings.evaluate(
      (dueAt) =>
        window.companion.content.add({
          title: "Stretch break",
          repeat: "none",
          dueAt,
        }),
      localMinute(Date.now() - 60_000),
    );
    assert.equal(await visible(app), false, "Suspend defers reminders");
    await app.evaluate(({ powerMonitor }) => powerMonitor.emit("resume"));
    await waitVisibility(app, true);
    await card.getByRole("heading", { name: "Stretch break" }).waitFor();
    await settings.evaluate(() =>
      window.companion.content.setFacts({
        enabled: true,
        categories: ["space"],
      }),
    );
    await card.getByRole("heading", { name: "Stretch break" }).waitFor();
    await focus(settings, true);
    await waitVisibility(app, false);
    await focus(settings, false);
    await waitVisibility(app, true);
    await card.getByRole("button", { name: "Dismiss", exact: true }).click();
    await waitVisibility(app, false);
    await settings.evaluate(() =>
      window.companion.content.setFacts({ enabled: false }),
    );
    await pause(2000);
    await focus(settings, true);
    await settings.evaluate(() =>
      window.companion.content.setFacts({
        enabled: true,
        categories: ["space"],
      }),
    );
    assert.equal(await visible(app), false, "Focus suppresses enabled facts");
    await app.evaluate(({ powerMonitor }) => {
      powerMonitor.getSystemIdleTime = () => 0;
    });
    await focus(settings, false);
    assert.equal(
      await visible(app),
      false,
      "Recent input suppresses enabled facts",
    );
    await app.evaluate(({ powerMonitor }) => {
      powerMonitor.getSystemIdleTime = () => 30;
    });
    await settings.evaluate(() =>
      window.companion.content.setFacts({ enabled: true }),
    );
    await waitVisibility(app, true);
    await card.getByText("A little fun fact").waitFor();
    await pet.waitForFunction(() =>
      ["fact_present", "fact_wait"].includes(
        document.querySelector("canvas").dataset.clip,
      ),
    );
    await card.screenshot({ path: "dist/phase-8-fact.png" });
    await card.getByRole("button", { name: "Lovely!" }).click();
    await waitVisibility(app, false);
    await settings.evaluate(() =>
      window.companion.content.setFacts({ enabled: false }),
    );
    await settings
      .locator(".content-settings")
      .screenshot({ path: "dist/phase-8-settings.png" });
    assert.deepEqual(errors, []);
    await deps.quitByTray(app);
    run = await deps.launch(42, profile);
    const reopened = await deps.windows(run.app);
    const persisted = await reopened.settings.evaluate(() =>
      window.companion.content.get(),
    );
    assert.equal(persisted.facts.enabled, false);
    assert.equal(persisted.reminders[0].status, "completed");
    assert.equal(persisted.reminders[1].lastAction, "dismiss");
    assert.equal(await visible(run.app), false);
    await deps.quitByTray(run.app);
    await writeFile(
      "dist/phase-8-content.json",
      JSON.stringify(
        {
          result: "pass",
          checks: [
            "local editor",
            "focus suppression",
            "literal text",
            "animations",
            "snooze",
            "same occurrence completion",
            "suspend and resume",
            "reminder priority and dismiss",
            "recent input suppression",
            "fact category",
            "fact disabled",
            "restart",
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    if (run && run.child.exitCode === null && run.child.signalCode === null)
      await run.app.close();
    await rm(profile, { recursive: true, force: true });
  }
}
