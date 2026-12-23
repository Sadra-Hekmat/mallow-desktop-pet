import test from "node:test";
import assert from "node:assert/strict";
import {
  CURSOR_SAMPLE_MS,
  cursorSamplingAllowed,
  selectCursorCue,
  selectPounce,
  spritePivot,
} from "../dist/core/movement/cursor.js";
import { movementRange } from "../dist/core/movement/geometry.js";

const fullRange = { minOffset: -300, maxOffset: 300 };

test("sprite pivot matches centered integer-scale layout including constrained windows", () => {
  assert.deepEqual(spritePivot({ width: 192, height: 192 }), { x: 96, y: 177 });
  assert.deepEqual(spritePivot({ width: 150, height: 130 }), { x: 75, y: 119 });
  assert.deepEqual(spritePivot({ width: 60, height: 60 }), { x: 30, y: 57 });
});

test("convert negative-origin cursor coordinates in DIPs at 100, 125 and 150 percent display scale", () => {
  for (const scale of [1, 1.25, 1.5]) {
    const area = {
      x: -1920 / scale,
      y: -70,
      width: 1920 / scale,
      height: 1000 / scale,
    };
    const size = { width: 192, height: 192 };
    const range = movementRange(area, size);
    const origin = { x: range.minX + 80, y: range.y };
    const pivot = spritePivot(size);
    const pointer = { x: origin.x + pivot.x + 120, y: origin.y + pivot.y - 20 };
    const relative = {
      x: pointer.x - origin.x - pivot.x,
      y: pointer.y - origin.y - pivot.y,
    };
    const offsets = {
      minOffset: range.minX - origin.x,
      maxOffset: range.maxX - origin.x,
    };
    assert.deepEqual(selectCursorCue(relative, offsets, true), {
      look: "right",
      direction: "right",
      offset: 88,
    });
    assert.equal(selectCursorCue(relative, offsets, false), null);
  }
});

test("far, dead-zone, close, blocked and vertical pointers cannot trigger a pounce", () => {
  assert.equal(selectCursorCue({ x: 201, y: 0 }, fullRange, true), null);
  assert.equal(selectCursorCue({ x: 1, y: -1 }, fullRange, true), null);
  assert.equal(selectCursorCue({ x: 100, y: 0 }, fullRange, false), null);
  for (const [relative, range, look] of [
    [{ x: 20, y: 0 }, fullRange, "right"],
    [{ x: -120, y: 0 }, { minOffset: 0, maxOffset: 200 }, "left"],
    [{ x: -120, y: 0 }, { minOffset: -69, maxOffset: 200 }, "left"],
    [{ x: 120, y: 0 }, { minOffset: -200, maxOffset: 69 }, "right"],
    [{ x: 20, y: -110 }, fullRange, "up"],
    [{ x: -20, y: 110 }, fullRange, "down"],
  ]) {
    const cue = selectCursorCue(relative, range, true);
    assert.deepEqual(cue, { look, direction: null, offset: null });
    assert.equal(selectPounce(cue, false), null);
  }
});

test("pounce offsets stay shy of the cursor and within available movement", () => {
  for (const [relative, range, expected] of [
    [{ x: 130, y: 10 }, fullRange, 98],
    [{ x: -130, y: 10 }, fullRange, -98],
    [{ x: 200, y: 0 }, fullRange, 160],
    [{ x: -120, y: 0 }, { minOffset: -70, maxOffset: 200 }, -70],
    [{ x: 120, y: 0 }, { minOffset: -200, maxOffset: 70 }, 70],
  ]) {
    const cue = selectCursorCue(relative, range, true);
    assert.equal(cue.offset, expected);
    const hit = selectPounce(cue, false);
    const miss = selectPounce(cue, true);
    assert.deepEqual(hit, {
      direction: cue.direction,
      offset: expected,
      result: "hit",
    });
    assert.equal(miss.direction, hit.direction);
    assert.equal(miss.result, "miss");
    assert.equal(Math.sign(miss.offset), Math.sign(expected));
    assert.ok(Math.abs(miss.offset) < Math.abs(expected));
  }
});

test("sampling requires idle, visible, opted-in normal activity", () => {
  const flags = {
    visible: true,
    suspended: false,
    preview: false,
    cursorPlay: true,
    focusMode: false,
    idleSeconds: 3,
  };
  assert.equal(CURSOR_SAMPLE_MS, 400);
  assert.equal(cursorSamplingAllowed(flags), true);
  for (const disabled of [
    { visible: false },
    { suspended: true },
    { preview: true },
    { cursorPlay: false },
    { focusMode: true },
    { idleSeconds: 2.99 },
    { idleSeconds: NaN },
    { idleSeconds: Infinity },
  ])
    assert.equal(cursorSamplingAllowed({ ...flags, ...disabled }), false);
});

test("sprite pivot uses the selected integer scale and rounds spare pixels down", () => {
  for (const scale of [2, 3, 4]) {
    assert.deepEqual(
      spritePivot({ width: 64 * scale + 3, height: 64 * scale + 7 }),
      {
        x: 32 * scale + 1,
        y: 59 * scale + 3,
      },
    );
  }
});
