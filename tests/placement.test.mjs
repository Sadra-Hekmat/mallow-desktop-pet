import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCorner, saveCorner } from "../dist/desktop/placement.js";

test("corner persists atomically; malformed or oversized saves fall back", () => {
  const dir = mkdtempSync(join(tmpdir(), "mallow-placement-"));
  const file = join(dir, "placement.json");
  try {
    assert.equal(loadCorner(file), "bottom-right");
    assert.equal(saveCorner(file, "bottom-left"), "bottom-left");
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), {
      version: 1,
      corner: "bottom-left",
    });
    assert.equal(existsSync(file + ".tmp"), false);
    assert.equal(loadCorner(file), "bottom-left");
    assert.throws(() => saveCorner(file, "top-right"), TypeError);
    assert.equal(loadCorner(file), "bottom-left");
    for (const invalid of [
      "{",
      "null",
      '{"version":2,"corner":"bottom-left"}',
      '{"version":1,"corner":"bad"}',
      "x".repeat(1025),
    ]) {
      writeFileSync(file, invalid);
      assert.equal(loadCorner(file), "bottom-right");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
