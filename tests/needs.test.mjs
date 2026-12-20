import test from "node:test";
import assert from "node:assert/strict";
import {
  applyNeedsEvent,
  decodeNeeds,
  defaultNeeds,
  selectMood,
  updateNeeds,
} from "../dist/core/behavior/needs.js";

test("saved needs require exactly seven finite numeric fields and clamp to 0–100", () => {
  const valid = defaultNeeds();
  assert.deepEqual(decodeNeeds({ ...valid, energy: 150, annoyance: -10 }), {
    ...valid,
    energy: 100,
    annoyance: 0,
  });
  const missing = { ...valid };
  delete missing.energy;
  for (const invalid of [
    null,
    [],
    {},
    "data",
    missing,
    { ...valid, extra: 1 },
    { ...valid, energy: "30" },
    { ...valid, energy: NaN },
    { ...valid, sleepiness: Infinity },
  ])
    assert.equal(decodeNeeds(invalid), null);
  assert.notEqual(decodeNeeds(valid), valid);
});

test("one-second updates are deterministic, bounded, and recover energy during sleep", () => {
  const replay = () => {
    let needs = defaultNeeds();
    const awake = defaultNeeds();
    for (let second = 0; second < 120; second++) {
      needs = updateNeeds(needs, 1000, false);
    }
    assert.ok(needs.energy < awake.energy);
    assert.ok(needs.sleepiness > 75);
    const tired = needs;
    for (let second = 0; second < 40; second++) {
      needs = updateNeeds(needs, 1000, true);
    }
    assert.ok(needs.energy > tired.energy);
    assert.ok(needs.sleepiness < tired.sleepiness);
    for (const value of Object.values(needs))
      assert.ok(value >= 0 && value <= 100);
    return needs;
  };
  assert.deepEqual(replay(), replay());
  assert.equal(updateNeeds(defaultNeeds(), 1e9, true).energy, 100);
  assert.equal(updateNeeds(defaultNeeds(), 1e9, false).energy, 0);
});

test("typed events update only their specified needs and clamp repeated influences", () => {
  const initial = defaultNeeds();
  assert.equal(applyNeedsEvent(initial, "PET_CLICKED").affection, 34);
  assert.equal(applyNeedsEvent(initial, "CURSOR_MOVED_NEARBY").curiosity, 48);
  let needs = initial;
  for (let click = 0; click < 20; click++)
    needs = applyNeedsEvent(needs, "PET_CLICKED_REPEATEDLY");
  assert.equal(needs.annoyance, 100);
  assert.equal(initial.annoyance, 0);
});

test("mood selection has priority, a five-second minimum, and distinct exit thresholds", () => {
  const needs = defaultNeeds();
  const content = { mood: "content", sinceMs: 0 };
  const curious = selectMood({ ...needs, curiosity: 61 }, content, 5000);
  assert.equal(curious.mood, "curious");
  assert.equal(selectMood({ ...needs, curiosity: 49 }, curious, 7000), curious);
  assert.equal(
    selectMood({ ...needs, curiosity: 55 }, curious, 10000),
    curious,
  );
  assert.equal(
    selectMood({ ...needs, curiosity: 49 }, curious, 10000).mood,
    "content",
  );
  assert.equal(
    selectMood({ ...needs, curiosity: 80, sleepiness: 80 }, curious, 10000)
      .mood,
    "sleepy",
  );
  assert.equal(
    selectMood({ ...needs, affection: 80 }, content, 5000).mood,
    "content",
  );
  assert.equal(
    selectMood({ ...needs, affection: 80 }, content, 5000, true).mood,
    "affectionate",
  );
});
