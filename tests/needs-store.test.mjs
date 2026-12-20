import test from "node:test";
import { Buffer } from "node:buffer";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaultNeeds } from "../dist/core/behavior/needs.js";
import {
  loadNeeds,
  saveNeeds,
  MAX_NEEDS_BYTES,
} from "../dist/desktop/needs-store.js";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "mallow-needs-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, path: join(dir, "needs.json") };
}

const initial = { ...defaultNeeds(), energy: 55 };
const next = { ...initial, energy: 65 };
const final = { ...next, energy: 75 };
const envelope = (needs) => JSON.stringify({ version: 1, needs }) + "\n";

test("needs persist in a versioned snapshot and clamp all finite values", (t) => {
  const { dir, path } = fixture(t);
  assert.deepEqual(loadNeeds(path), defaultNeeds());
  const input = { ...initial, energy: -1, curiosity: 200 };
  const expected = { ...input, energy: 0, curiosity: 100 };
  assert.deepEqual(saveNeeds(path, input), expected);
  assert.deepEqual(loadNeeds(path), expected);
  assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), {
    version: 1,
    needs: expected,
  });
  assert.deepEqual(readdirSync(dir), ["needs.json"]);
  assert.deepEqual(saveNeeds(path, next), next);
  assert.deepEqual(loadNeeds(path + ".bak"), expected);
  assert.deepEqual(loadNeeds(path), next);
});

test("invalid writes do not create or alter snapshots", (t) => {
  const { path } = fixture(t);
  assert.throws(() => saveNeeds(path, null), TypeError);
  assert.equal(existsSync(path), false);
  saveNeeds(path, initial);
  saveNeeds(path, next);
  const missing = { ...initial };
  delete missing.energy;
  for (const invalid of [
    null,
    [],
    missing,
    { ...initial, energy: NaN },
    { ...initial, energy: Infinity },
    { ...initial, energy: "10" },
    { ...initial, privateHistory: [] },
  ]) {
    assert.throws(() => saveNeeds(path, invalid), TypeError);
    assert.equal(readFileSync(path, "utf8"), envelope(next));
    assert.equal(readFileSync(path + ".bak", "utf8"), envelope(initial));
  }
});

test("load rejects malformed schema, corrupted bytes and oversized snapshots without rewriting them", (t) => {
  const { path } = fixture(t);
  const missing = { ...initial };
  delete missing.sleepiness;
  for (const broken of [
    Buffer.from("{"),
    Buffer.from("null"),
    Buffer.from(JSON.stringify({ version: 2, needs: initial })),
    Buffer.from(JSON.stringify({ version: 1, needs: missing })),
    Buffer.from(
      JSON.stringify({ version: 1, needs: { ...initial, energy: null } }),
    ),
    Buffer.from(
      JSON.stringify({ version: 1, needs: { ...initial, cursor: [1, 2] } }),
    ),
    Buffer.from(JSON.stringify({ version: 1, needs: initial, cursor: [1, 2] })),
    Buffer.from([0xff, 0x00, 0x80]),
    Buffer.from(envelope(initial).padEnd(MAX_NEEDS_BYTES + 1, " ")),
  ]) {
    writeFileSync(path, broken);
    assert.deepEqual(loadNeeds(path), defaultNeeds());
    assert.deepEqual(readFileSync(path), broken);
    writeFileSync(path + ".bak", envelope(next));
    assert.deepEqual(loadNeeds(path), next);
    assert.deepEqual(readFileSync(path), broken);
    rmSync(path + ".bak");
  }
  writeFileSync(path, envelope(initial).padEnd(MAX_NEEDS_BYTES, " "));
  assert.deepEqual(loadNeeds(path), initial);
});

test("corrupt primary is preserved uniquely on replacement and backup remains good", (t) => {
  const { dir, path } = fixture(t);
  saveNeeds(path, initial);
  saveNeeds(path, next);
  const firstBroken = Buffer.from([0xff, 0x01, 0x00]);
  writeFileSync(path, firstBroken);
  assert.deepEqual(loadNeeds(path), initial);
  assert.deepEqual(readFileSync(path), firstBroken);
  saveNeeds(path, final);
  assert.deepEqual(loadNeeds(path), final);
  assert.deepEqual(loadNeeds(path + ".bak"), initial);
  const archives = () =>
    readdirSync(dir).filter((name) => name.startsWith("needs.json.invalid-"));
  const firstArchive = archives()[0];
  assert.deepEqual(readFileSync(join(dir, firstArchive)), firstBroken);
  const secondBroken = Buffer.alloc(MAX_NEEDS_BYTES + 1, 42);
  writeFileSync(path, secondBroken);
  saveNeeds(path, next);
  assert.equal(archives().length, 2);
  assert.deepEqual(readFileSync(join(dir, firstArchive)), firstBroken);
  assert.deepEqual(
    readFileSync(
      join(
        dir,
        archives().find((name) => name !== firstArchive),
      ),
    ),
    secondBroken,
  );
  assert.deepEqual(loadNeeds(path + ".bak"), initial);
});

test("missing primary falls back to backup and invalid backup is preserved on rotation", (t) => {
  const { dir, path } = fixture(t);
  saveNeeds(path, initial);
  saveNeeds(path, next);
  rmSync(path);
  assert.deepEqual(loadNeeds(path), initial);
  saveNeeds(path, final);
  assert.deepEqual(loadNeeds(path + ".bak"), initial);
  const brokenBackup = "broken backup";
  writeFileSync(path + ".bak", brokenBackup);
  assert.deepEqual(loadNeeds(path), final);
  saveNeeds(path, next);
  const archive = readdirSync(dir).find((name) =>
    name.startsWith("needs.json.bak.invalid-"),
  );
  assert.equal(readFileSync(join(dir, archive), "utf8"), brokenBackup);
  assert.deepEqual(loadNeeds(path + ".bak"), final);
});

test("interrupted temporary writes are ignored on restart and not removed by another writer", (t) => {
  const { dir, path } = fixture(t);
  saveNeeds(path, initial);
  saveNeeds(path, next);
  const interrupted = path + ".tmp-interrupted";
  const completedTemp = path + ".tmp-before-rename";
  writeFileSync(interrupted, '{"version":1,');
  writeFileSync(completedTemp, envelope(final));
  assert.deepEqual(loadNeeds(path), next);
  rmSync(path);
  assert.deepEqual(loadNeeds(path), initial);
  saveNeeds(path, final);
  assert.deepEqual(loadNeeds(path), final);
  assert.deepEqual(loadNeeds(path + ".bak"), initial);
  assert.equal(readFileSync(interrupted, "utf8"), '{"version":1,');
  assert.equal(readFileSync(completedTemp, "utf8"), envelope(final));
  assert.deepEqual(readdirSync(dir).sort(), [
    "needs.json",
    "needs.json.bak",
    "needs.json.tmp-before-rename",
    "needs.json.tmp-interrupted",
  ]);
});
