import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createRequire, Module } from "node:module";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, URL } from "node:url";
import { setImmediate } from "node:timers";

// Exercise the compiled main process with isolated mock Electron windows.
test("packaged IPC rejects forged windows, frames, URLs and malformed settings", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "mallow-packaged-ipc-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["core", "desktop"]) {
    cpSync(new URL(`../dist/${dir}`, import.meta.url), join(root, dir), {
      recursive: true,
    });
  }
  mkdirSync(join(root, "renderer"));
  writeFileSync(
    join(root, "renderer/hit-masks.json"),
    '{"clips":{},"masks":{}}',
  );
  const preferences = join(root, "play-settings.json");
  writeFileSync(
    preferences,
    JSON.stringify({
      version: 1,
      cursorPlay: true,
      focusMode: false,
      clickReactions: true,
      peekFrequency: "off",
    }),
  );
  const display = {
    id: 1,
    workArea: { x: -120, y: 30, width: 1200, height: 800 },
  };
  const handlers = new Map();
  const windows = [];
  let startupExit = null;
  const app = Object.assign(new EventEmitter(), {
    isPackaged: true,
    setAppUserModelId() {},
    getLoginItemSettings: () => ({
      openAtLogin: false,
      executableWillLaunchAtLogin: false,
    }),
    getPath: () => root,
    commandLine: { getSwitchValue: () => "42", hasSwitch: () => false },
    requestSingleInstanceLock: () => true,
    whenReady: () => Promise.resolve(),
    exit: (code) => {
      startupExit = code;
    },
    quit: () => {
      app.emit("before-quit");
      app.emit("will-quit");
    },
  });
  const screen = Object.assign(new EventEmitter(), {
    getPrimaryDisplay: () => display,
    getAllDisplays: () => [display],
    getCursorScreenPoint: () => ({ x: 0, y: 0 }),
    getDisplayNearestPoint: () => display,
  });
  class BrowserWindow extends EventEmitter {
    constructor({ x = 0, y = 0, width, height, webPreferences }) {
      super();
      this.bounds = { x, y, width, height };
      this.webPreferences = webPreferences;
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame: {},
        setWindowOpenHandler(handler) {
          this.windowOpenHandler = handler;
        },
        setAudioMuted() {},
        send() {},
      });
      windows.push(this);
    }
    getBounds() {
      return { ...this.bounds };
    }
    setBounds(bounds) {
      this.bounds = { ...bounds };
    }
    setIgnoreMouseEvents(ignore) {
      this.ignoring = ignore;
    }
    setShape() {}
    setAlwaysOnTop() {}
    isDestroyed() {
      return false;
    }
    show() {}
    showInactive() {}
    hide() {}
    async loadFile(path) {
      this.webContents.mainFrame.url = pathToFileURL(path).href;
      this.webContents.emit("did-finish-load");
    }
  }
  class Tray extends EventEmitter {
    setToolTip() {}
    setContextMenu() {}
    destroy() {}
  }
  const electron = {
    app,
    screen,
    globalShortcut: {
      register: () => true,
      unregisterAll() {},
    },
    BrowserWindow,
    Tray,
    powerMonitor: Object.assign(new EventEmitter(), {
      getSystemIdleTime: () => 10,
    }),
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    session: {
      defaultSession: {
        setPermissionRequestHandler() {},
        setPermissionCheckHandler() {},
      },
    },
    Menu: { buildFromTemplate: (template) => template },
    nativeImage: { createFromPath: () => ({ isEmpty: () => false }) },
  };
  const load = Module._load;
  Module._load = function (name, ...args) {
    return name === "electron" ? electron : load.call(this, name, ...args);
  };
  try {
    createRequire(import.meta.url)(join(root, "desktop/main.js"));
  } finally {
    Module._load = load;
  }
  try {
    await new Promise(setImmediate);
    assert.equal(startupExit, null);
    assert.equal(windows.length, 2);
    const [pet, settings] = windows;
    assert.ok(handlers.size > 0);
    for (const win of windows) {
      assert.equal(win.webPreferences.sandbox, true);
      assert.equal(win.webPreferences.contextIsolation, true);
      assert.equal(win.webPreferences.nodeIntegration, false);
      assert.equal(win.webPreferences.devTools, false);
      assert.deepEqual(win.webContents.windowOpenHandler(), { action: "deny" });
      let prevented = false;
      win.webContents.emit("will-navigate", {
        preventDefault() {
          prevented = true;
        },
      });
      assert.equal(prevented, true);
    }
    assert.deepEqual(settings.webPreferences.additionalArguments, []);
    for (const [channel, handler] of handlers.entries()) {
      assert.throws(
        () => handler({ sender: {}, senderFrame: {} }),
        /Untrusted/,
        channel,
      );
      for (const win of windows) {
        const sender = win.webContents;
        assert.throws(
          () => handler({ sender, senderFrame: { url: sender.mainFrame.url } }),
          /Untrusted/,
          channel,
        );
        const original = sender.mainFrame.url;
        sender.mainFrame.url = "file:///wrong.html";
        try {
          assert.throws(
            () => handler({ sender, senderFrame: sender.mainFrame }),
            /Untrusted/,
            channel,
          );
        } finally {
          sender.mainFrame.url = original;
        }
      }
    }
    assert(
      ![...handlers.keys()].some(
        (channel) =>
          channel.startsWith("preview:") || channel === "pet:outline",
      ),
    );
    const sender = settings.webContents;
    const update = handlers.get("companion:update-settings");
    assert.throws(
      () =>
        update(
          { sender: pet.webContents, senderFrame: pet.webContents.mainFrame },
          { name: "Fake" },
        ),
      /Untrusted/,
    );
    const event = { sender, senderFrame: sender.mainFrame };
    assert.throws(
      () =>
        handlers.get("companion:update-settings")(event, { muted: "false" }),
      /Invalid/,
    );
    assert.throws(
      () =>
        handlers.get("companion:update-settings")(
          event,
          JSON.parse('{"__proto__":{"polluted":true}}'),
        ),
      /Invalid|Unknown/,
    );
    const original = readFileSync(join(root, "settings.json"), "utf8");
    for (const name of ["", " ", "x".repeat(33), "line\nbreak", 42]) {
      assert.throws(() => update(event, { name }), /name/i);
    }
    assert.equal(readFileSync(join(root, "settings.json"), "utf8"), original);
    const name = "<img src=x onerror=alert(1)>";
    const saved = handlers.get("companion:update-settings")(event, { name });
    assert.equal(saved.name, name);
    assert.equal(
      JSON.parse(readFileSync(join(root, "settings.json"), "utf8")).name,
      name,
    );
  } finally {
    app.quit();
  }
});
