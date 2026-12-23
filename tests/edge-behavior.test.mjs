import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { URL } from "node:url";
import { AnimationPlayer } from "../dist/core/animation/player.js";
import { EdgeSequence } from "../dist/core/behavior/edge-peek.js";
import { BehaviorScheduler } from "../dist/core/behavior/scheduler.js";
import { defaultNeeds } from "../dist/core/behavior/needs.js";

const animation = (clipId, completed = []) => ({ clipId, completed });
const completion = (clip) => animation(clip, [clip]);

test("peek holds poses across delays, requests return once, and sits at a corner", () => {
  const sequence = new EdgeSequence("left", "peek", "left");
  assert.equal(sequence.initialClip, "edge_hide_left");
  assert.equal(
    sequence.step(completion(sequence.initialClip), 50).requestClip,
    "edge_peek_left",
  );
  assert.equal(
    sequence.step(completion("edge_peek_left"), 100).nextDeadlineMs,
    1300,
  );
  assert.equal(
    sequence.step(animation("edge_peek_left"), 1299).requestClip,
    null,
  );
  assert.equal(
    sequence.step(animation("edge_peek_left"), 9000).requestClip,
    "edge_retreat_left",
  );
  assert.equal(
    sequence.step(completion("edge_retreat_left"), 9100).hidden,
    true,
  );
  assert.equal(
    sequence.step(animation("edge_retreat_left"), 9349).hidden,
    true,
  );
  assert.equal(
    sequence.step(animation("edge_retreat_left"), 9350).requestClip,
    "edge_spawn_left",
  );
  assert.equal(
    sequence.step(completion("edge_spawn_left"), 9400).returnHome,
    true,
  );
  assert.equal(
    sequence.step(animation("edge_spawn_left"), 10000).returnHome,
    false,
  );
  sequence.resolveHome(true);
  assert.equal(
    sequence.step(animation("edge_spawn_left"), 10100).requestClip,
    "edge_sit_left_corner",
  );
  assert.equal(
    sequence.step(animation("edge_sit_left_corner"), 11699).done,
    false,
  );
  const end = sequence.step(animation("edge_sit_left_corner"), 11700);
  assert.equal(end.requestClip, "idle_sit");
  assert.equal(end.done, true);
});

test("spawn, failed return, and cancellation recover without additional requests", () => {
  for (const arrived of [true, false]) {
    const sequence = new EdgeSequence("bottom", "spawn", null);
    assert.equal(sequence.initialClip, "edge_spawn_bottom");
    assert.equal(
      sequence.step(completion(sequence.initialClip), 10).returnHome,
      true,
    );
    sequence.resolveHome(arrived);
    assert.equal(
      sequence.step(animation(sequence.initialClip), 20).requestClip,
      "idle_stand",
    );
    assert.equal(sequence.step(animation("idle_stand"), 30).done, true);
  }
  const sequence = new EdgeSequence("right", "peek", "right");
  sequence.cancel();
  const end = sequence.step(animation(sequence.initialClip), 0);
  assert.equal(end.requestClip, "idle_stand");
  assert.equal(end.returnHome, false);
  assert.equal(end.done, true);
});

test("off preserves seeded decisions and active edge suppresses competing choices", () => {
  const baseline = new BehaviorScheduler(73, 0);
  const off = new BehaviorScheduler(73, 0);
  for (let now = 0; now < 300000; now += 1000) {
    const pose = completion("idle_stand");
    assert.deepEqual(
      off.step(now, pose, undefined, undefined, false, {
        available: ["left"],
        active: false,
        frequency: "off",
      }),
      baseline.step(now, pose),
    );
  }
  const scheduler = new BehaviorScheduler(4, 0);
  const active = { available: ["left"], active: true, frequency: "frequent" };
  for (let now = 0; now < 10000; now += 1000) {
    const state = scheduler.step(
      now,
      animation("edge_peek_left"),
      { available: ["left"], active: false },
      { cue: { direction: "right", look: "right", offset: 50 }, active: false },
      false,
      active,
    );
    assert.equal(state.primary, "peeking");
    assert.equal(state.canObserveCursor, false);
    assert.equal(state.requestEdge, null);
    assert.equal(state.requestClip, null);
    assert.equal(state.requestWalk, null);
    assert.equal(state.requestPlay, false);
  }
  scheduler.setPaused(true, 10000);
  assert.equal(
    scheduler.step(
      10001,
      animation("edge_peek_left"),
      undefined,
      undefined,
      false,
      active,
    ).primary,
    "hidden",
  );
});

test("edge cooldown and sleep priority", () => {
  for (const [frequency, cooldown] of [
    ["frequent", 60000],
    ["occasional", 120000],
    ["off", Infinity],
  ]) {
    const scheduler = new BehaviorScheduler(5, 0);
    const edge = { available: ["right"], active: false, frequency };
    for (let now = 0; now < Math.min(cooldown, 180000); now += 1000) {
      const state = scheduler.step(
        now,
        animation("idle_stand", [
          "idle_blink",
          "idle_ear_twitch_left",
          "idle_ear_twitch_right",
          "idle_tail_flick",
          "idle_clover_sway",
          "idle_look_around",
          "stand_to_sit",
        ]),
        undefined,
        undefined,
        false,
        edge,
      );
      assert.equal(state.requestEdge, null);
    }
  }
  const scheduler = new BehaviorScheduler(5, 0, {
    ...defaultNeeds(),
    sleepiness: 100,
  });
  scheduler.step(0, animation("idle_stand"));
  const state = scheduler.step(
    120000,
    animation("idle_stand"),
    undefined,
    undefined,
    false,
    { available: ["left"], active: false, frequency: "frequent" },
  );
  assert.equal(state.requestEdge, null);
  assert.equal(state.requestClip, "stand_to_sit");
});

test("authored edge clips complete in order with the clock-driven player", () => {
  const { clips } = JSON.parse(
    readFileSync(
      new URL("../assets/atlases/clips.json", import.meta.url),
      "utf8",
    ),
  );
  for (const edge of ["left", "right", "bottom"]) {
    const corner = edge === "bottom" ? null : edge;
    const sequence = new EdgeSequence(edge, "peek", corner);
    const player = new AnimationPlayer(clips, sequence.initialClip, 0);
    let next = player.advance(0);
    let now = 0;
    let hiddenAt = null;
    let returns = 0;
    const completed = [];
    const requested = [];
    let done = false;
    while (now < 12000 && !done) {
      completed.push(...next.completed);
      const action = sequence.step(next, now);
      if (action.hidden && hiddenAt === null) hiddenAt = now;
      if (action.requestClip) {
        requested.push(action.requestClip);
        if (action.requestClip === `edge_spawn_${edge}`)
          assert.equal(now - hiddenAt, 250);
        next = player.request(action.requestClip, now);
      }
      if (action.returnHome) {
        returns++;
        sequence.resolveHome(true);
        next = player.advance(now);
        continue;
      }
      done = action.done;
      if (done) break;
      const deadline = Math.min(
        next.nextChangeMs ?? Infinity,
        action.nextDeadlineMs ?? Infinity,
      );
      assert.ok(Number.isFinite(deadline) && deadline > now);
      now = deadline;
      next = player.advance(now);
    }
    assert.equal(done, true);
    assert.equal(returns, 1);
    assert.deepEqual(
      completed,
      ["hide", "peek", "retreat", "spawn"].map(
        (action) => `edge_${action}_${edge}`,
      ),
    );
    const expected = ["peek", "retreat", "spawn"].map(
      (action) => `edge_${action}_${edge}`,
    );
    if (corner) expected.push(`edge_sit_${corner}_corner`, "idle_sit");
    else expected.push("idle_stand");
    assert.deepEqual(requested, expected);
  }
});
