import { Buffer } from "node:buffer";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { URL } from "node:url";
import {
  defaultFactState,
  decodeFactState,
  selectFact,
  recordFactShown,
  updateFactSettings,
  nextFactEligibleAt,
} from "../dist/core/content/facts.js";
import { loadFactState, saveFactState } from "../dist/desktop/fact-store.js";

const fact = {
  id: "one",
  category: "nature",
  text: "A fact",
  source: { name: "Example", url: "https://example.com" },
};
const other = { ...fact, id: "two", category: "science" };
const quiet = { focused: false, reminderActive: false, recentInputUntil: 0 };
const delay = 30 * 60_000;
const day = 86400_000;
const start = new Date(2026, 11, 22, 12).getTime();

test("the shipped offline library has unique IDs and attributed short English text", () => {
  const library = JSON.parse(
    readFileSync(
      new URL("../assets/content/facts.json", import.meta.url),
      "utf8",
    ),
  );
  assert.ok(library.length >= 12);
  assert.equal(new Set(library.map((entry) => entry.id)).size, library.length);
  for (const entry of library) {
    assert.match(entry.id, /^[a-z0-9-]+$/);
    assert.match(entry.category, /^[a-z]+$/);
    assert.ok(entry.text.length > 0 && entry.text.length <= 180);
    assert.ok(
      entry.source.name.length > 0 &&
        new URL(entry.source.url).protocol === "https:",
    );
  }
});

test("default delay and suppression preserve the first daily slot", () => {
  const state = defaultFactState(start);
  assert.deepEqual(state.shownAt, []);
  assert.equal(nextFactEligibleAt(state, start), start + delay);
  assert.equal(selectFact([fact], state, quiet, start + delay - 1), null);
  const eligible = start + delay;
  assert.equal(
    selectFact(
      [fact],
      updateFactSettings(state, { dailyCap: 1 }),
      quiet,
      eligible,
    ),
    fact,
  );
  for (const context of [
    { focused: true },
    { reminderActive: true },
    { recentInputUntil: eligible + 1 },
  ]) {
    assert.equal(
      selectFact([fact], state, { ...quiet, ...context }, eligible),
      null,
    );
  }
  assert.equal(
    selectFact(
      [fact],
      updateFactSettings(state, { dailyCap: 0 }),
      quiet,
      eligible,
    ),
    null,
  );
  assert.equal(
    selectFact(
      [fact],
      updateFactSettings(state, { enabled: false }),
      quiet,
      eligible,
    ),
    null,
  );
  assert.equal(
    selectFact(
      [fact, other],
      updateFactSettings(state, { categories: ["science"] }),
      quiet,
      eligible,
    ),
    other,
  );
});

test("one fact repeats after its recent window expires", () => {
  const shown = recordFactShown(defaultFactState(start), fact, start + delay);
  assert.equal(
    selectFact([fact], shown, quiet, start + delay + 7 * day - 1),
    null,
  );
  assert.equal(selectFact([fact], shown, quiet, start + delay + 7 * day), fact);
});

test("daily cap resets at the local date boundary", () => {
  const before = new Date(2026, 11, 22, 23, 0).getTime();
  const after = new Date(2026, 11, 23, 0, 0).getTime();
  const state = updateFactSettings(
    recordFactShown(defaultFactState(start), fact, before),
    { dailyCap: 1 },
  );
  assert.equal(selectFact([other], state, quiet, after - 1), null);
  assert.equal(selectFact([other], state, quiet, after), other);
});

test("state and settings reject malformed and unbounded values", () => {
  const state = defaultFactState(start);
  for (const patch of [
    { dailyCap: 21 },
    { cadenceMs: 1 },
    { enabled: "yes" },
    { categories: ["x", "x"] },
    { categories: [""] },
    { categories: Array.from({ length: 31 }, (_, i) => String(i)) },
    { unknown: 1 },
  ]) {
    assert.throws(() => updateFactSettings(state, patch), TypeError);
  }
  assert.equal(decodeFactState({ ...state, shownAt: [Infinity] }), null);
  assert.equal(
    decodeFactState({ ...state, history: [{ id: "", at: start }] }),
    null,
  );
});

test("restart preserves eligibility and malformed primary preserves good backup bytes", () => {
  const root = mkdtempSync(join(tmpdir(), "mallow-facts-"));
  try {
    const path = join(root, "facts.json");
    const state = defaultFactState(start);
    saveFactState(path, state);
    assert.deepEqual(loadFactState(path, start + delay), state);
    const shown = recordFactShown(state, fact, start + delay);
    saveFactState(path, shown);
    const backupBefore = readFileSync(path + ".bak");
    writeFileSync(path, Buffer.alloc(20_000, 32));
    assert.deepEqual(loadFactState(path), state);
    saveFactState(path, shown);
    assert.deepEqual(readFileSync(path + ".bak"), backupBefore);
    assert.deepEqual(loadFactState(path), shown);
    writeFileSync(path + ".bak", "damaged backup");
    saveFactState(path, state);
    const archivedBackup = readdirSync(root).find((name) =>
      name.startsWith("facts.json.bak.invalid-"),
    );
    assert.ok(archivedBackup);
    assert.equal(
      readFileSync(join(root, archivedBackup), "utf8"),
      "damaged backup",
    );
    writeFileSync(path, "{broken");
    writeFileSync(path + ".bak", "{broken");
    assert.deepEqual(loadFactState(path, start), state);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
