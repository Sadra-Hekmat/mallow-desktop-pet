import test from "node:test";
import assert from "node:assert/strict";
import {
  changeLoginPreference,
  readLoginPreference,
  LOGIN_ARGUMENTS,
} from "../dist/desktop/login-item.js";

test("launch at login uses explicit opt-in and rolls back a failed save", () => {
  let enabled = false;
  const writes = [];
  const adapter = {
    getLoginItemSettings({ args }) {
      assert.deepEqual(args, LOGIN_ARGUMENTS);
      return { openAtLogin: enabled, executableWillLaunchAtLogin: enabled };
    },
    setLoginItemSettings(next) {
      assert.deepEqual(next.args, LOGIN_ARGUMENTS);
      writes.push(next);
      enabled = next.openAtLogin;
    },
  };
  assert.equal(readLoginPreference(adapter), false);
  assert.equal(writes.length, 0);
  assert.equal(
    changeLoginPreference(adapter, true, () => "saved"),
    "saved",
  );
  assert.equal(enabled, true);
  assert.throws(
    () =>
      changeLoginPreference(adapter, false, () => {
        throw new Error("failed write");
      }),
    /failed write/,
  );
  assert.equal(enabled, true);
  changeLoginPreference(adapter, false, () => {});
  assert.equal(enabled, false);
  assert.equal(writes.length, 4);
});
