import test from "node:test";
import assert from "node:assert/strict";
import {
  availableEdges,
  edgePlacement,
  edgeSpriteOffset,
  peekCooldown,
} from "../dist/core/movement/edges.js";

test("edge bounds and recovery remain inside the active display work area", () => {
  for (const scale of [1, 1.25, 1.5]) {
    const area = {
      x: -Math.floor(1920 / scale),
      y: -100,
      width: 1920 / scale,
      height: 1000 / scale,
    };
    const current = { x: area.x + 24, y: area.y, width: 192, height: 192 };
    for (const edge of ["left", "right", "bottom"]) {
      const { edgeBounds, recoveryBounds } = edgePlacement(area, current, edge);
      for (const bounds of [edgeBounds, recoveryBounds]) {
        assert.ok(Object.values(bounds).every(Number.isInteger));
        assert.ok(bounds.x >= area.x && bounds.y >= area.y);
        assert.ok(bounds.x + bounds.width <= area.x + area.width);
        assert.ok(bounds.y + bounds.height <= area.y + area.height);
      }
      if (edge === "left") assert.equal(edgeBounds.x, area.x);
      if (edge === "right")
        assert.equal(
          edgeBounds.x + edgeBounds.width,
          Math.floor(area.x + area.width),
        );
      if (edge === "bottom")
        assert.equal(
          edgeBounds.y + edgeBounds.height,
          Math.floor(area.y + area.height),
        );
      assert.equal(recoveryBounds.y, Math.floor(area.y + area.height) - 216);
    }
    assert.deepEqual(availableEdges(area, current), ["bottom", "left"]);
  }
});

test("tiny displays constrain the size and skip windows smaller than a sprite cell", () => {
  const area = { x: 100, y: -50, width: 99, height: 101 };
  const current = { x: -2000, y: 1, width: 192, height: 192 };
  assert.deepEqual(edgePlacement(area, current, "bottom"), {
    edgeBounds: { x: 100, y: -48, width: 99, height: 99 },
    recoveryBounds: { x: 100, y: -50, width: 99, height: 99 },
    corner: "left",
  });
  assert.equal(edgePlacement({ ...area, width: 63 }, current, "left"), null);
  assert.deepEqual(availableEdges({ ...area, width: 63 }, current), []);
});

test("aligned sprite cell reaches the designated native window boundary at all integer scales", () => {
  for (const size of [64, 99, 128, 173, 192, 239, 256, 261]) {
    const rect = { width: size, height: size };
    const cell = 64 * Math.floor(size / 64);
    const centered = Math.floor((size - cell) / 2);
    assert.equal(centered + edgeSpriteOffset(rect, "left").x, 0);
    assert.equal(centered + edgeSpriteOffset(rect, "right").x + cell, size);
    assert.equal(centered + edgeSpriteOffset(rect, "bottom").y + cell, size);
    assert.deepEqual(edgeSpriteOffset(rect, null), { x: 0, y: 0 });
  }
});

test("edge cooldowns use milliseconds and respect the disabled setting", () => {
  assert.equal(peekCooldown("off"), Infinity);
  assert.equal(peekCooldown("occasional"), 120_000);
  assert.equal(peekCooldown("frequent"), 60_000);
});

test("selected scale controls flush edge and recovery bounds", () => {
  const area = { x: -1920, y: -50, width: 1920, height: 1000 };
  for (const scale of [2, 3, 4]) {
    const size = 64 * scale;
    const current = { x: -1896, y: 926 - size, width: size, height: size };
    for (const edge of ["left", "right", "bottom"]) {
      const { edgeBounds, recoveryBounds } = edgePlacement(
        area,
        current,
        edge,
        scale,
      );
      assert.equal(edgeBounds.width, size);
      assert.equal(recoveryBounds.height, size);
      assert.equal(recoveryBounds.y, current.y);
      if (edge === "left") assert.equal(edgeBounds.x, area.x);
      if (edge === "right") assert.equal(edgeBounds.x + size, 0);
      if (edge === "bottom") assert.equal(edgeBounds.y + size, 950);
    }
    assert.deepEqual(availableEdges(area, current, scale), ["bottom", "left"]);
    assert.equal(
      edgePlacement({ ...area, height: 99 }, current, "bottom", scale)
        .edgeBounds.height,
      99,
    );
  }
});
