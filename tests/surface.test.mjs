import test from "node:test";
import assert from "node:assert/strict";
import { surfaceBounds, requireVisibility } from "../dist/desktop/surface.js";

test("3x surface stays in the work area on a monitor left of origin", () => {
  assert.deepEqual(
    surfaceBounds({ x: -1920, y: 20, width: 1920, height: 1040 }),
    { x: -216, y: 844, width: 192, height: 192 },
  );
});
test("constrained displays keep a square inside the available space", () => {
  assert.deepEqual(surfaceBounds({ x: 10, y: -100, width: 160, height: 100 }), {
    x: 46,
    y: -100,
    width: 100,
    height: 100,
  });
});
test("outline accepts booleans only", () => {
  for (const value of [false, true])
    assert.equal(requireVisibility(value), value);
  for (const value of [0, null, "false", {}, undefined])
    assert.throws(() => requireVisibility(value), TypeError);
});

test("left corner and constrained displays keep the pet visible", () => {
  assert.deepEqual(
    surfaceBounds(
      { x: -1920, y: 20, width: 1920, height: 1040 },
      "bottom-left",
    ),
    { x: -1896, y: 844, width: 192, height: 192 },
  );
  assert.deepEqual(
    surfaceBounds({ x: 10, y: -100, width: 160, height: 100 }, "bottom-left"),
    { x: 34, y: -100, width: 100, height: 100 },
  );
});
