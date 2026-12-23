import test from "node:test";
import assert from "node:assert/strict";
import {
  ClickTracker,
  HoverInvitation,
  KissSequence,
  BellySequence,
} from "../dist/core/behavior/affection.js";
import { BehaviorScheduler } from "../dist/core/behavior/scheduler.js";
import { applyNeedsEvent, defaultNeeds } from "../dist/core/behavior/needs.js";

const animation = (clipId, completed = []) => ({ clipId, completed });
const end = (clip) => animation(clip, [clip]);

test("click tiers and temporary release of capture", () => {
  const tracker = new ClickTracker();
  for (let i = 0; i < 9; i++) {
    const response = tracker.record(i * 100);
    assert.equal(
      response.clip,
      i < 2 ? "click_notice" : i < 5 ? "emotion_startled" : "click_annoyed_01",
    );
    assert.equal(
      response.event,
      i < 2 ? "PET_CLICKED" : "PET_CLICKED_REPEATEDLY",
    );
  }
  assert.equal(tracker.canCapture(3799), false);
  assert.equal(tracker.canCapture(3800), true);
  assert.equal(tracker.record(3800).clip, "click_notice");
});

test("stable hover requires reentry and alternates after cooldown", () => {
  const hover = new HoverInvitation();
  const point = { x: 10, y: 10 };
  assert.equal(hover.observe(0, point, true), null);
  assert.equal(hover.observe(1799, point, true), null);
  assert.equal(hover.observe(1800, point, true), "kiss");
  assert.equal(hover.observe(50000, point, true), null);
  hover.observe(50001, null, true);
  hover.observe(50002, point, true);
  hover.observe(51000, point, false);
  assert.equal(hover.observe(52000, point, true), null);
  assert.equal(hover.observe(53800, point, true), "belly");
});

test("kiss follows notice, visible trot, preparation, contact, recovery", () => {
  for (const direction of ["left", "right", null]) {
    const sequence = new KissSequence(direction, 20);
    const trot = "kiss_trot_" + direction;
    const start = sequence.step(end("kiss_notice"), 500);
    assert.equal(start.requestClip, direction ? trot : "kiss_prepare");
    if (direction) {
      assert.equal(sequence.step(animation("kiss_notice"), 550).launch, null);
      assert.deepEqual(sequence.step(animation(trot), 600).launch, {
        direction,
        offset: 20,
      });
      assert.equal(sequence.step(animation(trot), 650).launch, null);
      sequence.resolveMotion(true);
      assert.equal(
        sequence.step(animation(trot), 800).requestClip,
        "kiss_prepare",
      );
    }
    assert.equal(sequence.step(end("kiss_prepare"), 1000).requestClip, "kiss");
    const contact = sequence.step(end("kiss"), 1700);
    assert.equal(contact.success, true);
    assert.equal(contact.requestClip, "kiss_recover");
    assert.equal(
      sequence.step(animation("idle_stand", ["kiss_recover"]), 2300).done,
      true,
    );
    assert.equal(sequence.step(animation("idle_stand"), 2400).success, false);
  }
  const cancelled = new KissSequence("left", 20);
  cancelled.step(end("kiss_notice"), 500);
  cancelled.step(animation("kiss_trot_left"), 550);
  cancelled.resolveMotion(false);
  assert.deepEqual(cancelled.step(animation("kiss_trot_left"), 600), {
    requestClip: "idle_stand",
    launch: null,
    done: true,
    success: false,
  });
  assert.equal(
    applyNeedsEvent({ ...defaultNeeds(), affection: 98 }, "KISS_RECEIVED")
      .affection,
    100,
  );
});

function expose(belly) {
  assert.equal(belly.move(100, { x: 1, y: 1 }), false);
  assert.equal(
    belly.step(end("belly_invite_notice"), 600).requestClip,
    "belly_roll_side",
  );
  assert.equal(
    belly.step(end("belly_roll_side"), 1200).requestClip,
    "belly_roll_back",
  );
  assert.equal(
    belly.step(end("belly_roll_back"), 1800).requestClip,
    "belly_wait",
  );
  belly.step(animation("belly_wait"), 1900);
  assert.equal(belly.exposed, true);
}

test("belly rubbing requires actual exposed stage and bounded strokes", () => {
  const belly = new BellySequence(0);
  expose(belly);
  let clip = "belly_wait";
  assert.equal(belly.move(2000, { x: 0, y: 0 }), false);
  assert.equal(belly.move(2100, { x: 1, y: 0 }), false);
  const transitions = [];
  for (let i = 1; i <= 15; i++) {
    const now = 2200 + i * 200;
    assert.equal(belly.move(now, { x: i * 8, y: 0 }), true);
    assert.equal(belly.move(now + 1, { x: i * 8 + 8, y: 0 }), false);
    const next = belly.step(animation(clip), now).requestClip;
    if (next) {
      transitions.push(next);
      clip = next;
      belly.step(animation(clip), now + 1);
    }
  }
  assert.deepEqual(transitions, [
    "belly_rub_light",
    "belly_rub_happy",
    "belly_rub_bliss",
    "belly_overstimulated",
  ]);
  assert.equal(belly.exposed, false);
  assert.equal(belly.move(6000, { x: 0, y: 0 }), false);
  assert.equal(
    belly.step(end("belly_overstimulated"), 6500).requestClip,
    "belly_roll_away",
  );
  assert.equal(
    belly.step(animation("idle_sit", ["belly_roll_away"]), 7300).done,
    true,
  );
});

test("unattended invitation times out and leaving a rub rolls away", () => {
  const idle = new BellySequence(0);
  expose(idle);
  assert.equal(
    idle.step(animation("belly_wait"), 6900).requestClip,
    "belly_roll_away",
  );
  const rubbed = new BellySequence(0);
  expose(rubbed);
  rubbed.move(2000, { x: 0, y: 0 });
  rubbed.move(2200, { x: 10, y: 0 });
  rubbed.step(animation("belly_wait"), 2200);
  rubbed.step(animation("belly_rub_light"), 2300);
  assert.equal(rubbed.move(2400, null), false);
  assert.equal(
    rubbed.step(animation("belly_rub_light"), 2400).requestClip,
    "belly_roll_away",
  );
});

test("active affection owns scheduler and establishes rest on exit", () => {
  const scheduler = new BehaviorScheduler(42, 0);
  for (let now = 0; now <= 20000; now += 1000) {
    const state = scheduler.step(
      now,
      animation("idle_stand"),
      { available: ["right"], active: true },
      { cue: null, active: true },
      true,
    );
    assert.equal(state.primary, "affection");
    assert.equal(state.requestClip, null);
    assert.equal(state.requestWalk, null);
    assert.equal(state.requestPlay, false);
    assert.equal(state.canObserveCursor, false);
  }
  for (let now = 21000; now < 26000; now += 1000) {
    const state = scheduler.step(now, animation("idle_stand"));
    assert.equal(state.requestClip, null);
    assert.equal(state.requestWalk, null);
    assert.equal(state.requestPlay, false);
  }
});

test("finished or paused affection clears the nearby cursor mood signal", () => {
  for (const paused of [false, true]) {
    const scheduler = new BehaviorScheduler(42, 0, {
      ...defaultNeeds(),
      affection: 80,
    });
    scheduler.event("KISS_RECEIVED", true);
    const active = scheduler.step(
      0,
      animation("kiss"),
      undefined,
      undefined,
      true,
    );
    assert.equal(active.mood, "affectionate");
    if (paused) {
      scheduler.setPaused(true, 1000);
      scheduler.setPaused(false, 6000);
    } else scheduler.step(1000, animation("idle_stand"));
    const recovered = scheduler.step(6000, animation("idle_stand"));
    assert.equal(recovered.mood, "content");
  }
});
