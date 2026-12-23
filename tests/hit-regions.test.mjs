import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cellPoint,
  isOpaque,
  hitRegion,
  shapeRects,
} from "../dist/core/interaction/hit-regions.js";
import { NativeHitGate } from "../dist/desktop/input-gate.js";

function fixture(points) {
  const values = Array(1024).fill(0);
  for (const [x, y] of points) {
    const index = y * 64 + x;
    values[Math.floor(index / 4)] |= 8 >> (index % 4);
  }
  return values.map((value) => value.toString(16)).join("");
}
const mask = fixture([
  [10, 10],
  [11, 10],
  [36, 43],
]);
const masks = {
  version: 1,
  masks: { frame: mask },
  clips: { idle: ["frame"] },
};

test("alpha and belly classification", () => {
  assert.equal(isOpaque(mask, { x: 10, y: 10 }), true);
  assert.equal(hitRegion(mask, { x: 36, y: 43 }), "belly");
  assert.equal(hitRegion(mask, { x: 10, y: 10 }), "body");
  assert.equal(hitRegion(mask, { x: 37, y: 43 }), null);
  assert.equal(isOpaque(mask, { x: 64, y: 10 }), false);
  assert.equal(isOpaque(undefined, { x: 10, y: 10 }), false);
});

test("integer centered scale and clipped opaque runs", () => {
  const size = { width: 140, height: 134 };
  assert.deepEqual(cellPoint({ x: 26, y: 23 }, size), { x: 10, y: 10 });
  assert.equal(cellPoint({ x: 0, y: 0 }, size), null);
  assert.equal(cellPoint({ x: NaN, y: 0 }, size), null);
  assert.deepEqual(shapeRects(mask, size), [
    { x: 26, y: 23, width: 4, height: 2 },
    { x: 78, y: 89, width: 2, height: 2 },
  ]);
  assert.deepEqual(shapeRects(mask, { width: 20, height: 20 }), []);
});

function fakeWindow() {
  const calls = [];
  return {
    calls,
    getBounds: () => ({ x: 100, y: 100, width: 64, height: 64 }),
    isDestroyed: () => false,
    setIgnoreMouseEvents: (...args) => calls.push(["ignore", ...args]),
    setShape: (rects) => calls.push(["shape", rects]),
  };
}

test("dynamic gate captures opaque pixels and releases on invalid or transparent input", () => {
  const win = fakeWindow();
  let reads = 0;
  let enabled = true;
  const gate = new NativeHitGate(
    win,
    masks,
    () => enabled,
    () => {
      reads++;
      return { x: 110, y: 110 };
    },
    "darwin",
  );
  gate.update("frame", "body", true);
  assert.deepEqual(win.calls.at(-1), ["ignore", true, { forward: true }]);
  assert.equal(reads, 0);
  gate.pointer({ x: 10, y: 10 });
  assert.deepEqual(win.calls.at(-1), ["ignore", false]);
  gate.pointer({ x: 12, y: 10 });
  assert.deepEqual(win.calls.at(-1), ["ignore", true, { forward: true }]);
  gate.update("frame", "belly", true);
  gate.pointer({ x: 36, y: 43 });
  assert.deepEqual(win.calls.at(-1), ["ignore", true, { forward: true }]);
  gate.update("missing", "body", true);
  assert.deepEqual(win.calls.at(-1), ["ignore", true, undefined]);
  enabled = false;
  gate.update("frame", "body", true);
  assert.deepEqual(win.calls.at(-1), ["ignore", true, undefined]);
  gate.release();
});

test("Windows native shape and release restore click-through", () => {
  const win = fakeWindow();
  const gate = new NativeHitGate(
    win,
    masks,
    () => true,
    () => ({ x: 0, y: 0 }),
    "win32",
  );
  gate.update("frame", "body", true);
  assert.deepEqual(win.calls[0], [
    "shape",
    shapeRects(mask, { width: 64, height: 64 }),
  ]);
  assert.deepEqual(win.calls[1], ["ignore", false]);
  gate.release();
  assert.deepEqual(win.calls.slice(-2), [
    ["ignore", true, undefined],
    ["shape", []],
  ]);
});

test("Windows outline can use the dynamic gate without clipping the debug drawing", () => {
  const win = fakeWindow();
  let shapeEnabled = true;
  const gate = new NativeHitGate(
    win,
    masks,
    () => true,
    () => ({ x: 110, y: 110 }),
    "win32",
    () => shapeEnabled,
  );
  gate.update("frame", "body", true);
  assert.ok(
    win.calls.some((call) => call[0] === "shape" && call[1].length > 0),
  );
  shapeEnabled = false;
  gate.update("frame", "body", true);
  assert.ok(
    win.calls.some((call) => call[0] === "shape" && call[1].length === 0),
  );
  gate.pointer({ x: 10, y: 10 });
  assert.deepEqual(win.calls.at(-1), ["ignore", false]);
  gate.release();
});

test("stationary dynamic capture persists until frame heartbeat lease expires", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  const win = fakeWindow();
  const gate = new NativeHitGate(
    win,
    masks,
    () => true,
    () => ({ x: 110, y: 110 }),
    "darwin",
  );
  gate.update("frame", "body", true);
  gate.pointer({ x: 10, y: 10 });
  t.mock.timers.tick(1000);
  assert.deepEqual(win.calls.at(-1), ["ignore", false]);
  gate.update("frame", "body", true);
  t.mock.timers.tick(1000);
  assert.deepEqual(win.calls.at(-1), ["ignore", false]);
  t.mock.timers.tick(1050);
  assert.deepEqual(win.calls.at(-1), ["ignore", true, undefined]);
});

test("Windows capture lease expires without global cursor reads", (t) => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 0 });
  const win = fakeWindow();
  const gate = new NativeHitGate(
    win,
    masks,
    () => true,
    () => {
      throw new Error("Unexpected cursor read");
    },
    "win32",
  );
  gate.update("frame", "body", true);
  t.mock.timers.tick(1000);
  assert.deepEqual(win.calls.at(-1), ["ignore", false]);
  t.mock.timers.tick(1050);
  assert.deepEqual(win.calls.slice(-2), [
    ["ignore", true, undefined],
    ["shape", []],
  ]);
});

test("2x, 3x and 4x hit regions follow the centered rendered cell", () => {
  for (const scale of [2, 3, 4]) {
    const size = { width: 64 * scale + 3, height: 64 * scale + 7 };
    assert.deepEqual(
      cellPoint({ x: 36 * scale + 1, y: 43 * scale + 3 }, size),
      { x: 36, y: 43 },
    );
    assert.deepEqual(shapeRects(mask, size), [
      { x: 10 * scale + 1, y: 10 * scale + 3, width: 2 * scale, height: scale },
      { x: 36 * scale + 1, y: 43 * scale + 3, width: scale, height: scale },
    ]);
  }
});
