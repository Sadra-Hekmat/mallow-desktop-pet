import test from "node:test";
import assert from "node:assert/strict";
import { AnimationPlayer } from "../dist/core/animation/player.js";

const clip = (
  id,
  durations,
  { loop = false, safeAfter = [], next = null } = {},
) => ({
  id,
  loop,
  frames: durations.map((durationMs, index) => ({
    id: `${id}_${index}`,
    durationMs,
  })),
  safeAfter,
  next,
});
const clips = [
  clip("idle", [100, 200, 300], { loop: true, safeAfter: [1, 2] }),
  clip("blink", [20, 40, 60], { safeAfter: [2], next: "idle" }),
  clip("pose", [100, 100], { safeAfter: [0] }),
  clip("chain", [25], { next: "blink" }),
];

test("durations use monotonic deadlines with exact boundaries and loop wrapping", () => {
  const player = new AnimationPlayer(clips, "idle", 1000);
  assert.deepEqual(player.advance(1099), {
    clipId: "idle",
    frameId: "idle_0",
    frameIndex: 0,
    completed: [],
    nextChangeMs: 1100,
    paused: false,
  });
  assert.equal(player.advance(1100).frameId, "idle_1");
  assert.equal(player.advance(1300).frameId, "idle_2");
  assert.equal(player.advance(1600).frameId, "idle_0");
  assert.deepEqual(player.advance(1000 + 600 * 10_000_000 + 300), {
    clipId: "idle",
    frameId: "idle_2",
    frameIndex: 2,
    completed: [],
    nextChangeMs: 1000 + 600 * 10_000_001,
    paused: false,
  });
});

test("latest request waits for the next safe frame end, including same clip restarts", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  assert.equal(player.request("blink", 50).clipId, "idle");
  assert.equal(player.request("pose", 150).clipId, "idle");
  assert.equal(player.advance(299).frameId, "idle_1");
  const boundary = player.advance(300);
  assert.equal(boundary.frameId, "pose_0");
  assert.deepEqual(boundary.completed, []);
  assert.equal(player.request("pose", 350).frameId, "pose_0");
  assert.equal(player.advance(400).nextChangeMs, 500);
  assert.equal(player.advance(500).frameId, "pose_1");
});

test("request at exact safe boundary can start immediately; past a boundary waits", () => {
  const exact = new AnimationPlayer(clips, "idle", 0);
  assert.equal(exact.request("blink", 300).frameId, "blink_0");
  const late = new AnimationPlayer(clips, "idle", 0);
  assert.equal(late.request("blink", 301).frameId, "idle_2");
  assert.equal(late.advance(600).frameId, "blink_0");
});

test("one-shots complete once, follow next, and hold their last frame", () => {
  const chain = new AnimationPlayer(clips, "chain", 0);
  const delayed = chain.advance(170);
  assert.deepEqual(delayed.completed, ["chain", "blink"]);
  assert.equal(delayed.frameId, "idle_0");
  assert.equal(delayed.nextChangeMs, 245);
  assert.deepEqual(chain.advance(170).completed, []);

  const held = new AnimationPlayer(clips, "pose", 0);
  assert.deepEqual(held.advance(200).completed, ["pose"]);
  assert.equal(held.advance(450).frameId, "pose_1");
  assert.equal(held.advance(450).nextChangeMs, null);
  assert.deepEqual(held.advance(450).completed, []);
  assert.equal(held.request("pose", 451).frameId, "pose_0");
  assert.deepEqual(held.advance(651).completed, ["pose"]);
});

test("interruption is not completion; finishing naturally with a pending request is", () => {
  const partial = new AnimationPlayer(clips, "pose", 0);
  partial.request("idle", 20);
  assert.deepEqual(partial.advance(100).completed, []);
  const finishing = new AnimationPlayer(clips, "blink", 0);
  finishing.request("pose", 20);
  assert.deepEqual(finishing.advance(120).completed, ["blink"]);
  assert.equal(finishing.advance(120).frameId, "pose_0");
});

test("paused time does not consume frame duration or pending requests", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  assert.equal(player.pause(90).nextChangeMs, null);
  assert.equal(player.request("blink", 10_000).frameId, "idle_0");
  assert.equal(player.advance(20_000).frameId, "idle_0");
  assert.equal(player.resume(30_000).nextChangeMs, 30_010);
  assert.equal(player.advance(30_010).frameId, "idle_1");
  assert.equal(player.advance(30_210).frameId, "blink_0");
});

test("invalid requests or timestamps leave player state untouched", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  player.request("blink", 10);
  assert.throws(() => player.request("unknown", 600), /Unknown clip/);
  for (const invalid of [-1, NaN, Infinity])
    assert.throws(() => player.advance(invalid), RangeError);
  assert.equal(player.advance(300).frameId, "blink_0");
  assert.throws(() => new AnimationPlayer(clips, "unknown", 0), /Unknown clip/);
  assert.throws(() => new AnimationPlayer(clips, "idle", Infinity), RangeError);
});

test("registry rejects invalid definitions and copies caller-owned data", () => {
  const invalid = [
    [...clips, clips[0]],
    [clip("a", [])],
    [clip("a", [15])],
    [clip("a", [5001])],
    [clip("a", [5000, 5000, 5000, 16])],
    [clip("a", [100], { safeAfter: [1] })],
    [clip("a", [100], { loop: true })],
    [clip("a", [100], { safeAfter: [0, 0] })],
    [clip("a", [100], { next: "missing" })],
    [clip("a", [100], { next: "b" }), clip("b", [100], { next: "a" })],
  ];
  for (const definitions of invalid)
    assert.throws(() => new AnimationPlayer(definitions, "a", 0));
  const original = clip("a", [100], { loop: true, safeAfter: [0] });
  const player = new AnimationPlayer([original], "a", 0);
  original.frames[0].durationMs = 0;
  assert.equal(player.advance(50).nextChangeMs, 100);
});

test("a request at an exact one-shot completion takes priority over automatic next", () => {
  const player = new AnimationPlayer(clips, "blink", 0);
  const snapshot = player.request("pose", 120);
  assert.equal(snapshot.clipId, "pose");
  assert.equal(snapshot.frameIndex, 0);
  assert.deepEqual(snapshot.completed, ["blink"]);
  assert.equal(snapshot.nextChangeMs, 220);
});

test("latest request at the exact safe boundary replaces an older pending request", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  player.request("blink", 50);
  const snapshot = player.request("pose", 300);
  assert.equal(snapshot.clipId, "pose");
  assert.deepEqual(snapshot.completed, []);
  assert.equal(snapshot.nextChangeMs, 400);
});

test("rebasing the clock after a system resume preserves the current frame and pending request", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  player.request("blink", 50);
  const resumed = player.rebaseClock(60 * 60 * 1000);
  assert.equal(resumed.frameId, "idle_0");
  assert.deepEqual(resumed.completed, []);
  assert.equal(resumed.nextChangeMs, 60 * 60 * 1000 + 50);
  assert.equal(player.advance(60 * 60 * 1000 + 250).frameId, "blink_0");
});

test("returning to automatic mode cancels an unstarted preview without changing the current frame", () => {
  const player = new AnimationPlayer(clips, "idle", 0);
  player.request("blink", 50);
  player.cancelPending();
  const after = player.advance(300);
  assert.equal(after.clipId, "idle");
  assert.equal(after.frameId, "idle_2");
  assert.deepEqual(after.completed, []);
});
