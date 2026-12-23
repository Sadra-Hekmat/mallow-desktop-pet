import test from "node:test";
import assert from "node:assert/strict";
import { movementRange, clampX } from "../dist/core/movement/geometry.js";
import { MotionController } from "../dist/core/movement/controller.js";

test("movement uses the negative-origin work area and excludes a bottom dock", () => {
  const range = movementRange(
    { x: -1280, y: -100, width: 1280, height: 760 },
    {
      width: 192,
      height: 192,
    },
  );
  assert.deepEqual(range, { minX: -1256, maxX: -216, y: 444 });
  assert.equal(clampX(-1300, range), -1256);
  assert.equal(clampX(10, range), -216);
});

test("tiny work areas reduce margins and remain bounded", () => {
  assert.deepEqual(
    movementRange(
      { x: 100, y: -50, width: 210, height: 200 },
      { width: 192, height: 192 },
    ),
    { minX: 109, maxX: 109, y: -50 },
  );
  assert.deepEqual(
    movementRange(
      { x: -20, y: -30, width: 100, height: 120 },
      { width: 100, height: 100 },
    ),
    { minX: -20, maxX: -20, y: -30 },
  );
});

test("100, 125 and 150 percent scale fixtures retain DIP window geometry", () => {
  for (const scale of [1, 1.25, 1.5]) {
    const area = { x: 0, y: 0, width: 1920 / scale, height: 1000 / scale };
    const size = { width: 192, height: 192 };
    assert.deepEqual(movementRange(area, size), {
      minX: 24,
      maxX: area.width - 216,
      y: area.height - 216,
    });
  }
});

const range = { minX: -100, maxX: 100, y: 25 };

test("motion approaches exact targets without overshooting in either direction", () => {
  for (const direction of ["left", "right"]) {
    const sign = direction === "left" ? -1 : 1;
    const motion = new MotionController(0, 7 * sign, direction, 0, range);
    assert.equal(motion.animationId, "walk_" + direction);
    assert.deepEqual(motion.step(100, range), {
      x: 4 * sign,
      y: 25,
      done: false,
    });
    assert.deepEqual(motion.step(200, range), {
      x: 7 * sign,
      y: 25,
      done: true,
    });
    assert.deepEqual(motion.step(300, range), {
      x: 7 * sign,
      y: 25,
      done: true,
    });
  }
});

test("motion limits elapsed steps after long gaps and ignores backwards clocks", () => {
  const motion = new MotionController(0, 100, "right", 0, range);
  assert.equal(motion.step(10000, range).x, 10);
  assert.equal(motion.step(9000, range).x, 10);
  assert.equal(motion.step(10100, range).x, 14);
});

test("shrinking or relocating a work area clamps current position, target and baseline", () => {
  const motion = new MotionController(0, 100, "right", 0, range);
  assert.deepEqual(motion.step(100, { minX: -50, maxX: 5, y: 50 }), {
    x: 4,
    y: 50,
    done: false,
  });
  assert.deepEqual(motion.step(200, { minX: -20, maxX: 3, y: 60 }), {
    x: 3,
    y: 60,
    done: true,
  });
});

test("cancellation holds the current position and responds to a changed range", () => {
  const motion = new MotionController(0, -100, "left", 0, range);
  motion.step(100, range);
  motion.cancel();
  assert.deepEqual(motion.step(200, range), { x: -4, y: 25, done: true });
  assert.deepEqual(motion.step(300, { minX: 5, maxX: 40, y: 30 }), {
    x: 5,
    y: 30,
    done: true,
  });
});
