import test from "node:test";
import assert from "node:assert/strict";
import {
  SoundGate,
  soundCues,
  soundGain,
  soundSampleRate,
  synthesizeCue,
} from "../dist/core/behavior/sounds.js";

const ready = {
  muted: false,
  volume: 0.4,
  visible: true,
  paused: false,
  suspended: false,
  focusMode: false,
  reduced: false,
};

test("only meaningful clip entries emit sounds, with a global cooldown", () => {
  const gate = new SoundGate();
  assert.equal(gate.transition("idle_stand", 0, ready), undefined);
  assert.equal(gate.transition("click_happy", 1, ready), "chirp");
  assert.equal(gate.transition("kiss", 5000, ready), undefined);
  assert.equal(gate.transition("kiss", 10000, ready), undefined);
  assert.equal(gate.transition("idle_stand", 10001, ready), undefined);
  assert.equal(gate.transition("kiss", 10002, ready), "purr");
});

test("all suppression states consume the event without delayed replay", () => {
  for (const disabled of [
    { muted: true },
    { volume: 0 },
    { visible: false },
    { paused: true },
    { suspended: true },
    { focusMode: true },
    { reduced: true },
    { preview: true },
    { volume: NaN },
  ]) {
    const gate = new SoundGate();
    const policy = { ...ready, ...disabled };
    assert.equal(soundGain(policy), 0);
    assert.equal(gate.transition("wake_gentle", 0, policy), undefined);
    assert.equal(gate.transition("wake_gentle", 100, ready), undefined);
    gate.transition("idle_stand", 200, ready);
    assert.equal(gate.transition("wake_gentle", 300, ready), "wake");
  }
  assert.equal(soundGain(ready), 0.4);
  assert.equal(soundGain({ ...ready, volume: 2 }), 1);
  assert.equal(soundGain({ ...ready, volume: -1 }), 0);
});

test("all original cues are deterministic, short and smoothly tapered", () => {
  for (const cue of Object.values(soundCues)) {
    const samples = synthesizeCue(cue);
    const duration = samples.length / soundSampleRate;
    const peak = Math.max(...samples.map(Math.abs));
    assert.ok(duration > 0.1 && duration < 0.5);
    assert.ok(peak > 0.025 && peak <= 0.12);
    assert.ok(Math.abs(samples[0]) < 1e-8 && Math.abs(samples.at(-1)) < 1e-8);
    assert.deepEqual(samples, synthesizeCue(cue));
    assert.ok(samples.every(Number.isFinite));
  }
});
