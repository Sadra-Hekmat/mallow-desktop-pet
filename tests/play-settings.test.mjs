import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  loadPlaySettings,
  savePlaySettings,
  requirePeekFrequency,
} from "../dist/desktop/play-settings.js";

test("cursor play defaults on and independently saved controls survive reload", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mallow-play-settings-"));
  try {
    const path = join(dir, "settings.json");
    assert.deepEqual(loadPlaySettings(path), {
      cursorPlay: true,
      focusMode: false,
      clickReactions: true,
      peekFrequency: "occasional",
    });
    for (const settings of [
      {
        cursorPlay: false,
        focusMode: false,
        clickReactions: true,
        peekFrequency: "off",
      },
      {
        cursorPlay: true,
        focusMode: true,
        clickReactions: false,
        peekFrequency: "occasional",
      },
      {
        cursorPlay: false,
        focusMode: true,
        clickReactions: true,
        peekFrequency: "frequent",
      },
    ]) {
      assert.deepEqual(savePlaySettings(path, settings), settings);
      assert.deepEqual(loadPlaySettings(path), settings);
      assert.deepEqual(JSON.parse(await readFile(path, "utf8")), {
        version: 1,
        ...settings,
      });
    }
    await writeFile(
      path,
      JSON.stringify({ version: 1, cursorPlay: false, focusMode: true }),
    );
    assert.deepEqual(loadPlaySettings(path), {
      cursorPlay: false,
      focusMode: true,
      clickReactions: true,
      peekFrequency: "occasional",
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("malformed play preferences disable observation and invalid writes preserve the file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "mallow-play-settings-invalid-"));
  try {
    const path = join(dir, "settings.json");
    for (const invalid of [
      "{",
      '{"version":2,"cursorPlay":true,"focusMode":false}',
      '{"version":1,"cursorPlay":"true","focusMode":false}',
      '{"version":1,"cursorPlay":true,"focusMode":false,"peekFrequency":"sometimes"}',
      "x".repeat(1025),
    ]) {
      await writeFile(path, invalid);
      assert.deepEqual(loadPlaySettings(path), {
        cursorPlay: false,
        focusMode: false,
        clickReactions: false,
        peekFrequency: "off",
      });
      assert.throws(
        () => savePlaySettings(path, { cursorPlay: true }),
        TypeError,
      );
      assert.throws(
        () =>
          savePlaySettings(path, {
            cursorPlay: true,
            focusMode: true,
            clickReactions: true,
            peekFrequency: 3,
          }),
        TypeError,
      );
      assert.equal(await readFile(path, "utf8"), invalid);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("peek frequency only accepts the three named choices", () => {
  for (const frequency of ["off", "occasional", "frequent"])
    assert.equal(requirePeekFrequency(frequency), frequency);
  for (const invalid of [null, undefined, true, 0, "sometimes"])
    assert.throws(() => requirePeekFrequency(invalid), TypeError);
});
