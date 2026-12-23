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
import { surfaceBounds } from "../dist/desktop/surface.js";

// Exercise the compiled main process's real IPC handlers and recovery paths.
// This adapter simulates Electron geometry and events without opening OS windows.
test("edge IPC, native placement, cancellation and display recovery", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "mallow-edge-adapter-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["core", "desktop"]) {
    cpSync(new URL(`../dist/${dir}`, import.meta.url), join(root, dir), {
      recursive: true,
    });
  }
  mkdirSync(join(root, "renderer"));
  writeFileSync(join(root, "renderer/clip-index.json"), "[]");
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
  let display = {
    id: 1,
    workArea: { x: -120, y: 30, width: 1200, height: 800 },
  };
  let secondary = null;
  let stalePrimary = null;
  let focusShortcut;
  const handlers = new Map();
  const windows = [];
  let reads = 0;
  let startupExit = null;
  const app = Object.assign(new EventEmitter(), {
    isPackaged: false,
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
    getPrimaryDisplay: () => stalePrimary ?? display,
    getAllDisplays: () => (secondary ? [display, secondary] : [display]),
    getCursorScreenPoint: () => {
      reads++;
      return { x: 0, y: 0 };
    },
    getDisplayNearestPoint: () => display,
  });
  class BrowserWindow extends EventEmitter {
    constructor({ x = 0, y = 0, width, height }) {
      super();
      this.bounds = { x, y, width, height };
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame: {},
        setWindowOpenHandler() {},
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
      register: (_key, callback) => {
        focusShortcut = callback;
        return true;
      },
      unregisterAll: () => {
        focusShortcut = undefined;
      },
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
    function invoke(win, name, ...args) {
      const sender = win.webContents;
      return handlers.get(name)(
        { sender, senderFrame: sender.mainFrame },
        ...args,
      );
    }
    const runtime = () => invoke(pet, "pet:get-runtime");
    const setting = (name, ...args) => invoke(settings, name, ...args);
    const petCall = (name, ...args) => invoke(pet, name, ...args);
    const preferred = () => surfaceBounds(display.workArea, "bottom-right");
    function begin(edge, kind = "peek") {
      if (kind === "peek") setting("preview:edge", edge);
      const { movementRevision, edgeTrigger } = runtime();
      assert.equal(edgeTrigger.edge, edge);
      assert.ok(
        petCall(
          "pet:edge-begin",
          edge,
          kind,
          movementRevision,
          edgeTrigger.revision,
        ),
      );
      assert.equal(runtime().edgeActive, edge);
      assert.equal(runtime().edgeTrigger, null);
      const bounds = pet.getBounds();
      const area = display.workArea;
      if (edge === "left") assert.equal(bounds.x, area.x);
      if (edge === "right")
        assert.equal(bounds.x + bounds.width, area.x + area.width);
      if (edge === "bottom")
        assert.equal(bounds.y + bounds.height, area.y + area.height);
      assert.ok(bounds.x >= area.x && bounds.y >= area.y);
      assert.ok(bounds.x + bounds.width <= area.x + area.width);
      assert.ok(bounds.y + bounds.height <= area.y + area.height);
      assert.equal(pet.ignoring, true);
      assert.deepEqual(runtime().walkDirections, []);
      assert.equal(petCall("pet:cursor-sample", runtime().playRevision), null);
      assert.equal(reads, 0);
      return { movementRevision, trigger: edgeTrigger.revision };
    }
    assert.deepEqual(pet.getBounds(), preferred());
    assert.deepEqual(runtime().edgeDirections, []);
    assert.equal(runtime().edgeTrigger, null);
    assert.equal(
      petCall(
        "pet:edge-begin",
        "right",
        "peek",
        runtime().movementRevision,
        null,
      ),
      null,
    );
    for (const edge of ["left", "right", "bottom"]) {
      const { movementRevision, trigger } = begin(edge);
      assert.equal(petCall("pet:edge-home", movementRevision), true);
      assert.equal(runtime().edgeActive, null);
      const bounds = pet.getBounds();
      assert.equal(bounds.y, preferred().y);
      assert.equal(
        bounds.x,
        surfaceBounds(
          display.workArea,
          edge === "left" ? "bottom-left" : "bottom-right",
        ).x,
      );
      assert.equal(
        petCall("pet:edge-begin", edge, "peek", movementRevision, trigger),
        null,
      );
    }
    setting("pet:peek-frequency", "frequent");
    assert.equal(
      petCall(
        "pet:edge-begin",
        "right",
        "peek",
        runtime().movementRevision,
        null,
      ),
      null,
    );
    setting("pet:visibility", false);
    setting("pet:visibility", true);
    begin("bottom", "spawn");
    const revision = runtime().movementRevision;
    setting("pet:reset-position");
    assert.deepEqual(pet.getBounds(), preferred());
    assert.equal(runtime().edgeActive, null);
    assert.equal(petCall("pet:edge-home", revision), false);
    begin("left");
    setting("pet:focus-mode", true);
    assert.equal(runtime().edgeActive, null);
    assert.deepEqual(runtime().edgeDirections, []);
    assert.throws(() => setting("preview:edge", "left"), /unavailable/);
    setting("pet:focus-mode", false);
    begin("right");
    display = { id: 2, workArea: { x: 500, y: -40, width: 640, height: 480 } };
    screen.emit("display-removed");
    assert.deepEqual(pet.getBounds(), preferred());
    assert.equal(runtime().edgeActive, null);
    begin("bottom");
    stalePrimary = display;
    display = {
      ...display,
      workArea: { x: 500, y: -40, width: 240, height: 240 },
    };
    screen.emit("display-metrics-changed");
    stalePrimary = null;
    assert.deepEqual(pet.getBounds(), preferred());
    assert.equal(runtime().edgeActive, null);
    begin("right");
    setting("pet:peek-frequency", "off");
    assert.equal(runtime().edgeActive, null);
    assert.equal(
      JSON.parse(readFileSync(join(root, "settings.json"), "utf8"))
        .peekFrequency,
      "off",
    );
    t.mock.timers.enable({ apis: ["setTimeout"] });
    begin("bottom");
    t.mock.timers.tick(12001);
    assert.equal(runtime().edgeActive, null);
    assert.deepEqual(pet.getBounds(), preferred());
    t.mock.timers.reset();
    assert.throws(
      () => petCall("pet:edge-begin", "top", "peek", 0, null),
      /Invalid edge/,
    );
    assert.throws(
      () => invoke(settings, "pet:edge-home", 0),
      /Untrusted pet caller/,
    );
    assert.throws(
      () => setting("pet:peek-frequency", "always"),
      /Invalid peek frequency/,
    );
    secondary = {
      id: 33,
      label: "Secondary",
      workArea: { x: -800, y: -15, width: 800, height: 600 },
    };
    screen.emit("display-added");
    setting("companion:update-settings", { preferredDisplayId: 33, scale: 4 });
    assert.deepEqual(
      pet.getBounds(),
      surfaceBounds(secondary.workArea, "bottom-right", 4),
    );
    secondary = null;
    screen.emit("display-removed");
    assert.deepEqual(
      pet.getBounds(),
      surfaceBounds(display.workArea, "bottom-right", 4),
    );
    assert.equal(setting("companion:get-state").preferredDisplayId, 33);
    secondary = {
      id: 33,
      label: "Secondary",
      workArea: { x: -800, y: -15, width: 800, height: 600 },
    };
    screen.emit("display-added");
    assert.deepEqual(
      pet.getBounds(),
      surfaceBounds(secondary.workArea, "bottom-right", 4),
    );
    setting("companion:update-settings", { paused: true });
    assert.deepEqual(runtime().walkDirections, []);
    assert.equal(runtime().paused, true);
    focusShortcut();
    assert.equal(runtime().focusMode, true);
    focusShortcut();
    assert.equal(runtime().focusMode, false);
    assert.throws(
      () => petCall("companion:update-settings", { scale: 2 }),
      /Untrusted caller/,
    );
  } finally {
    app.quit();
  }
});
