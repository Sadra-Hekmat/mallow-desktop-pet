import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { normalizeName, defaultSettings } from "../dist/core/settings.js";
import { SettingsStore } from "../dist/desktop/settings-store.js";

test("name validation uses graphemes, retains Unicode and literal markup", () => {
  assert.equal(normalizeName("  <ملو> 👩‍💻  "), "<ملو> 👩‍💻");
  assert.equal(normalizeName("👩‍💻".repeat(32)), "👩‍💻".repeat(32));
  for (const name of [
    "",
    " ",
    "a\n",
    "a\u202e",
    "x".repeat(33),
    "a" + "\u0300".repeat(1025),
  ])
    assert.throws(() => normalizeName(name), TypeError);
});

test("legacy migration, recovery, ignored interrupted saves and atomic validation", (t) => {
  const root = mkdtempSync(join(tmpdir(), "mallow-settings-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const placement = JSON.stringify({ version: 1, corner: "bottom-left" });
  writeFileSync(join(root, "placement.json"), placement);
  writeFileSync(
    join(root, "play-settings.json"),
    JSON.stringify({ version: 1, cursorPlay: false, focusMode: true }),
  );
  const path = join(root, "settings.json");
  writeFileSync(path + ".tmp-interrupted", "{bad");
  let store = new SettingsStore(root);
  const original = {
    ...defaultSettings(),
    corner: "bottom-left",
    cursorPlay: false,
    focusMode: true,
  };
  assert.deepEqual(store.get(), original);
  assert.equal(readFileSync(join(root, "placement.json"), "utf8"), placement);
  store.update({ name: "  Mallow  ", scale: 4 });
  const saved = readFileSync(path, "utf8");
  assert.throws(() => store.update({ scale: 9, visible: false }), TypeError);
  assert.equal(readFileSync(path, "utf8"), saved);
  assert.equal(new SettingsStore(root).get().name, "Mallow");
  writeFileSync(path, "{bad");
  store = new SettingsStore(root);
  assert.deepEqual(store.get(), original);
  assert.ok(
    readdirSync(root).some(
      (name) =>
        name.startsWith("settings.json.invalid-") &&
        readFileSync(join(root, name), "utf8") === "{bad",
    ),
  );
  writeFileSync(path, "broken again");
  writeFileSync(path + ".bak", "broken backup");
  const fallback = new SettingsStore(root).get();
  assert.equal(fallback.cursorPlay, false);
  assert.equal(fallback.clickReactions, false);
  assert.equal(fallback.remindersEnabled, false);
  assert.equal(fallback.focusMode, false);
});

test("canonical v1 reduced motion migration preserves primary and backup preferences", (t) => {
  const root = mkdtempSync(join(tmpdir(), "mallow-settings-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "settings.json");
  const legacy = {
    version: 1,
    ...defaultSettings(),
    name: "Mallow",
    cursorPlay: false,
  };
  delete legacy.reducedMotion;
  writeFileSync(path, JSON.stringify(legacy));
  writeFileSync(path + ".bak", JSON.stringify({ ...legacy, name: "Previous" }));
  let store = new SettingsStore(root);
  assert.equal(store.get().name, "Mallow");
  assert.equal(store.get().cursorPlay, false);
  assert.equal(store.get().reducedMotion, false);
  assert.equal(JSON.parse(readFileSync(path, "utf8")).reducedMotion, false);
  const backup = JSON.parse(readFileSync(path + ".bak", "utf8"));
  assert.equal(backup.name, "Previous");
  assert.equal(backup.reducedMotion, false);
  assert.throws(() => store.update({ reducedMotion: "true" }), TypeError);
  store.update({ reducedMotion: true });
  assert.equal(new SettingsStore(root).get().reducedMotion, true);
  store.update({ reducedMotion: false });
  writeFileSync(path, JSON.stringify({ ...legacy, reducedMotion: null }));
  assert.equal(new SettingsStore(root).get().reducedMotion, true);
});
