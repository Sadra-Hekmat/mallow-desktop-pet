import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { AnimationPlayer } from "../dist/core/animation/player.js";
import { BehaviorScheduler } from "../dist/core/behavior/scheduler.js";

const { clips } = JSON.parse(
  readFileSync(
    new URL("../assets/atlases/clips.json", import.meta.url),
    "utf8",
  ),
);
const standing = new Set(["idle_stand", "idle_breathe"]);
const optional = new Map([
  ["idle_blink", 15000],
  ["idle_ear_twitch_left", 20000],
  ["idle_ear_twitch_right", 20000],
  ["idle_tail_flick", 20000],
  ["idle_clover_sway", 25000],
  ["idle_look_around", 25000],
]);

function replay(seed) {
  const scheduler = new BehaviorScheduler(seed, 0);
  const player = new AnimationPlayer(clips, "idle_stand", 0);
  const events = [];
  let previousState;
  let previousRequest = -Infinity;
  let sleepingSince;
  const lastRequested = new Map();
  for (let now = 0; now <= 30 * 60 * 1000; now += 50) {
    const animation = player.advance(now);
    const state = scheduler.step(now, animation);
    if (state.primary !== previousState) {
      events.push([now, "state", state.primary]);
      if (state.primary === "sleeping") sleepingSince = now;
      if (previousState === "sleeping") {
        assert.equal(state.primary, "waking");
        assert.ok(now - sleepingSince >= 35000 && now - sleepingSince <= 60000);
      }
      previousState = state.primary;
    }
    for (const clip of animation.completed)
      events.push([now, "completed", clip]);
    if (state.requestClip) {
      const request = state.requestClip;
      events.push([now, "request", request]);
      assert.ok(now - previousRequest >= 5000);
      previousRequest = now;
      if (optional.has(request)) {
        assert.ok(standing.has(animation.clipId));
        assert.ok(
          now - (lastRequested.get(request) ?? -Infinity) >=
            optional.get(request),
        );
      }
      if (request === "sleepy_yawn" || request === "sit_to_stand")
        assert.equal(animation.clipId, "idle_sit");
      if (request === "wake_gentle")
        assert.equal(animation.clipId, "sleep_breathe");
      lastRequested.set(request, now);
      const requested = player.request(request, now);
      assert.deepEqual(requested.completed, []);
    }
    for (const value of Object.values(state.needs))
      assert.ok(value >= 0 && value <= 100);
  }
  return events;
}

test("30-minute seeded real-player replay has varied quiet actions, safe postures and naps", () => {
  const events = replay(42);
  assert.deepEqual(events, replay(42));
  assert.notDeepEqual(events, replay(43));
  const requests = events
    .filter(([, type]) => type === "request")
    .map(([, , request]) => request);
  for (const action of [
    ...optional.keys(),
    "stand_to_sit",
    "sit_to_stand",
    "sleepy_yawn",
    "wake_gentle",
  ]) {
    assert.ok(requests.includes(action), action);
  }
  const firstFiveMinutes = events.filter(([now]) => now <= 300000);
  for (const expected of [
    "standing",
    "seated",
    "sleeping",
    "waking",
    "idle_look_around",
  ]) {
    assert.ok(
      firstFiveMinutes.some(([, , id]) => id === expected),
      expected,
    );
  }
});

test("pending requests are emitted once and paused time does not affect needs", () => {
  const scheduler = new BehaviorScheduler(42, 0);
  const animation = { clipId: "idle_stand", completed: [] };
  let before;
  for (let now = 0; now <= 10000; now += 1000) {
    const state = scheduler.step(now, animation);
    if (state.requestClip) {
      assert.equal(before, undefined);
      before = state;
    }
  }
  assert.ok(before);
  const current = scheduler.step(11000, animation);
  assert.equal(current.requestClip, null);
  scheduler.setPaused(true, 11000);
  const hidden = scheduler.step(10000000, animation);
  assert.equal(hidden.primary, "hidden");
  assert.equal(hidden.nextEvaluationMs, null);
  assert.deepEqual(hidden.needs, current.needs);
  scheduler.setPaused(false, 10000000);
  const held = { clipId: "turn_left", completed: [] };
  assert.deepEqual(scheduler.step(10000000, held).needs, current.needs);
  const recovered = scheduler.step(10005000, held);
  assert.equal(recovered.requestClip, "idle_stand");
  assert.ok(recovered.needs.sleepiness < current.needs.sleepiness + 4);
});

test("a completed optional look is consumed once even for repeated snapshots", () => {
  const scheduler = new BehaviorScheduler(1, 0);
  scheduler.step(0, { clipId: "idle_look_around", completed: [] });
  const completion = { clipId: "idle_stand", completed: ["idle_look_around"] };
  const first = scheduler.step(500, completion);
  const second = scheduler.step(500, completion);
  assert.equal(first.needs.curiosity, 41);
  assert.deepEqual(first, second);
});

test("seeded movement requests respect availability, posture, rest and completion cooldown", () => {
  function simulate(seed) {
    const scheduler = new BehaviorScheduler(seed, 0);
    const player = new AnimationPlayer(clips, "idle_stand", 0);
    const walks = [];
    let startedAt = null;
    let endedAt = -Infinity;
    let direction;
    for (let now = 0; now <= 600000; now += 50) {
      if (startedAt !== null && now - startedAt === 400)
        player.request("walk_" + direction, now);
      if (startedAt !== null && now - startedAt === 2400) {
        player.request("idle_stand", now);
        endedAt = now;
        startedAt = null;
      }
      const animation = player.advance(now);
      const state = scheduler.step(now, animation, {
        available: ["right"],
        active: startedAt !== null,
      });
      if (startedAt !== null) {
        assert.equal(state.requestClip, null);
        assert.equal(state.requestWalk, null);
        assert.equal(
          state.primary,
          animation.clipId.startsWith("walk_") ? "walking" : "transition",
        );
      }
      if (state.requestWalk) {
        assert.equal(state.requestWalk, "right");
        assert.ok(standing.has(animation.clipId));
        assert.equal(state.requestClip, null);
        assert.ok(now - endedAt >= 60000);
        assert.ok(state.needs.sleepiness <= 75);
        direction = state.requestWalk;
        startedAt = now;
        player.request("turn_" + direction, now);
        walks.push(now);
      }
      if (state.requestClip) {
        assert.ok(now - endedAt >= 5000);
        player.request(state.requestClip, now);
      }
    }
    return walks;
  }
  const walks = simulate(42);
  assert.ok(walks.length > 0);
  assert.deepEqual(walks, simulate(42));
});

test("sleep priority and pause prevent movement requests", () => {
  const needs = {
    energy: 85,
    curiosity: 45,
    affection: 30,
    boredom: 10,
    playfulness: 45,
    sleepiness: 90,
    annoyance: 0,
  };
  const scheduler = new BehaviorScheduler(42, 0, needs);
  const animation = { clipId: "idle_stand", completed: [] };
  const movement = { available: ["left", "right"], active: false };
  let request;
  for (let now = 0; now <= 10000; now += 1000) {
    const state = scheduler.step(now, animation, movement);
    assert.equal(state.requestWalk, null);
    if (state.requestClip) request = state.requestClip;
  }
  assert.equal(request, "stand_to_sit");
  scheduler.setPaused(true, 10000);
  const state = scheduler.step(
    20000,
    { clipId: "walk_left", completed: [] },
    {
      ...movement,
      active: true,
    },
  );
  assert.equal(state.primary, "hidden");
  assert.equal(state.requestWalk, null);
  assert.equal(state.requestClip, null);
});
