import test from "node:test";
import assert from "node:assert/strict";
import { CursorPlaySequence } from "../dist/core/behavior/cursor-play.js";
import { BehaviorScheduler } from "../dist/core/behavior/scheduler.js";
import { defaultNeeds } from "../dist/core/behavior/needs.js";

const cue = { look: "right", direction: "right", offset: 75 };
const animation = (clipId, completed = []) => ({ clipId, completed });

test("pounce opt-out still allows cursor notice and directional tracking", () => {
  const sequence = new CursorPlaySequence(cue, false, false);
  const track = sequence.step(
    animation("cursor_notice", ["cursor_notice"]),
    cue,
  );
  assert.equal(track.requestClip, "cursor_track_right");
  assert.equal(track.launch, null);
  const idle = sequence.step(
    animation("cursor_track_right", ["cursor_track_right"]),
    cue,
  );
  assert.equal(idle.requestClip, "idle_stand");
  assert.equal(idle.done, true);
  assert.equal(idle.launch, null);
});

function anticipate(sequence) {
  const clips = [
    "cursor_notice",
    "cursor_track_right",
    "hunt_focus",
    "hunt_crouch",
    "hunt_wiggle",
    "pounce_right",
  ];
  assert.equal(sequence.initialClip, clips[0]);
  for (let index = 0; index < clips.length - 1; index++) {
    assert.equal(sequence.needsCue, true);
    assert.equal(sequence.step(animation(clips[index]), cue).requestClip, null);
    assert.equal(
      sequence.step(animation(clips[index], [clips[index]]), cue).requestClip,
      clips[index + 1],
    );
  }
  assert.equal(sequence.needsCue, false);
}

for (const outcome of ["hit", "miss"]) {
  test("play sequence waits for motion and animation: " + outcome, () => {
    const sequence = new CursorPlaySequence(cue, outcome === "miss");
    anticipate(sequence);
    assert.deepEqual(sequence.step(animation("pounce_right"), null).launch, {
      direction: "right",
      intentionalMiss: outcome === "miss",
    });
    assert.equal(sequence.step(animation("pounce_right"), null).launch, null);
    if (outcome === "miss") sequence.resolveMotion(outcome);
    const completed = sequence.step(
      animation("pounce_right", ["pounce_right"]),
      null,
    );
    if (outcome === "hit") {
      assert.equal(completed.requestClip, null);
      sequence.resolveMotion(outcome);
    }
    const landing =
      outcome === "hit"
        ? sequence.step(animation("pounce_right"), null)
        : completed;
    assert.equal(
      landing.requestClip,
      outcome === "hit" ? "pounce_land_success" : "pounce_land_miss",
    );
    assert.equal(landing.success, outcome === "hit");
    assert.equal(
      sequence.step(animation(landing.requestClip), null).success,
      false,
    );
    assert.equal(
      sequence.step(animation("idle_stand", [landing.requestClip]), null).done,
      true,
    );
    assert.equal(sequence.step(animation("idle_stand"), null).success, false);
  });
}

test("lost, changed, and vertical cues avoid launching; cancelled motion exits", () => {
  for (const changed of [
    null,
    { look: "left", direction: "left", offset: -50 },
    { ...cue, offset: null },
  ]) {
    const sequence = new CursorPlaySequence(cue, false);
    assert.equal(
      sequence.step(animation("cursor_notice"), changed).requestClip,
      "idle_stand",
    );
    assert.equal(sequence.step(animation("cursor_notice"), cue).done, true);
  }
  const vertical = { look: "up", direction: null, offset: null };
  const observing = new CursorPlaySequence(vertical, false);
  assert.equal(
    observing.step(animation("cursor_notice", ["cursor_notice"]), vertical)
      .requestClip,
    "cursor_track_up",
  );
  const done = observing.step(
    animation("cursor_track_up", ["cursor_track_up"]),
    vertical,
  );
  assert.equal(done.launch, null);
  assert.equal(done.done, true);
  const sequence = new CursorPlaySequence(cue, false);
  anticipate(sequence);
  sequence.step(animation("pounce_right"), null);
  sequence.resolveMotion("cancelled");
  assert.equal(
    sequence.step(animation("pounce_right"), null).requestClip,
    "idle_stand",
  );
});

test("scheduler play eligibility, cooldown, pause, and sleep priority", () => {
  const scheduler = new BehaviorScheduler(42, 0);
  const stand = animation("idle_stand");
  const movement = { available: ["right"], active: false };
  let now = 0;
  let state = scheduler.step(now, stand, movement, { cue, active: false });
  assert.equal(state.canObserveCursor, true);
  assert.equal(state.requestPlay, false);
  while (!state.requestPlay && now < 10000) {
    now += 1000;
    state = scheduler.step(now, stand, movement, { cue, active: false });
    assert.equal(state.requestWalk, null);
    assert.equal(state.requestClip, null);
  }
  assert.equal(state.requestPlay, true);
  assert.equal(state.primary, "playing");
  assert.equal(state.canObserveCursor, false);
  const curiosity = state.needs.curiosity;
  state = scheduler.step(now + 1, animation("cursor_notice"), movement, {
    cue,
    active: true,
  });
  assert.equal(state.requestPlay, false);
  assert.equal(state.needs.curiosity, curiosity);
  state = scheduler.step(now + 2, stand, movement, { cue, active: false });
  assert.equal(state.canObserveCursor, false);
  assert.equal(state.requestPlay, false);
  scheduler.setPaused(true, now + 2);
  state = scheduler.step(now + 70000, stand, movement, { cue, active: false });
  assert.equal(state.primary, "hidden");
  assert.equal(state.canObserveCursor, false);
  assert.equal(state.requestPlay, false);
  const sleepy = new BehaviorScheduler(42, 0, {
    ...defaultNeeds(),
    sleepiness: 90,
  });
  let posture;
  for (let time = 0; time <= 10000; time += 1000) {
    state = sleepy.step(time, stand, movement, { cue, active: false });
    assert.equal(state.requestPlay, false);
    assert.equal(state.canObserveCursor, false);
    if (state.requestClip) posture = state.requestClip;
  }
  assert.equal(posture, "stand_to_sit");
});
