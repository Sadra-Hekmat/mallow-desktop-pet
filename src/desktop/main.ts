import {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  session,
  type IpcMainInvokeEvent,
} from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  requireVisibility,
  requireCorner,
  surfaceBounds,
  type CompanionState,
} from "./surface";
import { loadCorner, saveCorner } from "./placement";
import { createCompanionTray } from "./tray-menu";

function debug(event: string) {
  if (!app.isPackaged) console.info("[Mallow]", event);
}

function protect(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.webContents.on("render-process-gone", () => {
    console.error("Renderer stopped");
    app.quit();
  });
}

async function start() {
  const local = session.defaultSession;
  local.setPermissionRequestHandler((_contents, _permission, respond) =>
    respond(false),
  );
  local.setPermissionCheckHandler(() => false);
  const paths = {
    settings: join(__dirname, "../renderer/settings.html"),
    pet: join(__dirname, "../renderer/pet.html"),
  };
  const placementPath = join(app.getPath("userData"), "placement.json");
  const state: CompanionState = {
    corner: loadCorner(placementPath),
    visible: true,
    outline: false,
  };
  const isolated = {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
  };
  const pet = new BrowserWindow({
    ...surfaceBounds(screen.getPrimaryDisplay().workArea, state.corner),
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    webPreferences: { ...isolated, preload: join(__dirname, "pet-preload.js") },
  });
  pet.setIgnoreMouseEvents(true);
  const settings = new BrowserWindow({
    width: 420,
    height: 480,
    minWidth: 360,
    minHeight: 420,
    useContentSize: true,
    backgroundColor: "#fcf8f0",
    show: false,
    autoHideMenuBar: true,
    webPreferences: { ...isolated, preload: join(__dirname, "preload.js") },
  });
  protect(pet);
  protect(settings);

  function placePet() {
    pet.setBounds(
      surfaceBounds(screen.getPrimaryDisplay().workArea, state.corner),
    );
  }
  function showSettings() {
    if (settings.isDestroyed()) return;
    if (settings.isMinimized()) settings.restore();
    settings.show();
    settings.focus();
  }
  const tray = createCompanionTray(join(__dirname, "../renderer/tray.png"), {
    show: () => setVisibility(true),
    hide: () => setVisibility(false),
    settings: showSettings,
    quit: () => app.quit(),
  });
  function publish() {
    tray.refresh(state);
    if (!settings.isDestroyed())
      settings.webContents.send("companion:state", { ...state });
  }
  function setVisibility(value: unknown) {
    state.visible = requireVisibility(value);
    if (state.visible) {
      placePet();
      pet.showInactive();
      placePet();
    } else pet.hide();
    publish();
    return state.visible;
  }

  let quitting = false;
  app.on("before-quit", () => {
    quitting = true;
  });
  app.on("will-quit", () => tray.destroy());
  settings.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      settings.hide();
    }
  });
  pet.on("close", (event) => {
    if (!quitting) {
      event.preventDefault();
      setVisibility(false);
    }
  });
  app.on("activate", showSettings);
  app.on("second-instance", showSettings);
  screen.on("display-added", placePet);
  screen.on("display-removed", placePet);
  screen.on("display-metrics-changed", placePet);

  function authorize(event: IpcMainInvokeEvent) {
    if (
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(paths.settings).href
    ) {
      throw new Error("Untrusted caller");
    }
  }
  ipcMain.handle("companion:get-state", (event) => {
    authorize(event);
    return { ...state };
  });
  ipcMain.handle("pet:outline", (event, value: unknown) => {
    authorize(event);
    state.outline = requireVisibility(value);
    pet.webContents.send("pet:outline", state.outline);
    publish();
    return state.outline;
  });
  ipcMain.handle("pet:corner", (event, value: unknown) => {
    authorize(event);
    const corner = requireCorner(value);
    state.corner = saveCorner(placementPath, corner);
    placePet();
    publish();
    return state.corner;
  });
  ipcMain.handle("pet:visibility", (event, value: unknown) => {
    authorize(event);
    return setVisibility(value);
  });
  ipcMain.handle("app:quit", (event) => {
    authorize(event);
    app.quit();
  });
  pet.webContents.on("did-finish-load", () =>
    pet.webContents.send("pet:outline", state.outline),
  );
  await pet.loadFile(paths.pet);
  await settings.loadFile(paths.settings);
  pet.showInactive();
  settings.show();
  // macOS may adjust the constructor position when a window is first shown.
  placePet();
  publish();
  debug("Pet and settings windows opened");
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("window-all-closed", () => app.quit());
  app
    .whenReady()
    .then(start)
    .catch((error) => {
      console.error("Startup failed", error.name);
      app.exit(1);
    });
}
