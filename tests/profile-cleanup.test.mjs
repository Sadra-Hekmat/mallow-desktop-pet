import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyProfileCleanup } from "../dist/desktop/profile-cleanup.js";
import { randomUUID } from "node:crypto";

test("uninstall choice removes only app-owned save files and preserves symlinks", (t) => {
  const root = mkdtempSync(join(tmpdir(), "mallow-cleanup-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const known = [
    "settings.json",
    "placement.json.tmp",
    "play-settings.json",
    "needs.json.bak",
    "facts-state.json.invalid-" + randomUUID(),
    "reminders.json.bak.tmp-" + randomUUID(),
  ];
  for (const file of [...known, "notes.txt", "settings.json.custom"])
    writeFileSync(join(root, file), "data");
  mkdirSync(join(root, "needs.json"));
  symlinkSync(join(root, "notes.txt"), join(root, "reminders.json"));
  applyProfileCleanup(root, "keep");
  assert.equal(readdirSync(root).length, known.length + 4);
  applyProfileCleanup(root, "remove");
  assert.deepEqual(readdirSync(root).sort(), [
    "needs.json",
    "notes.txt",
    "reminders.json",
    "settings.json.custom",
  ]);
});
