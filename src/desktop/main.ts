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
import { requireVisibility, surfaceBounds } from "./surface";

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
  const isolated = {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
  };
  const pet = new BrowserWindow({
    ...surfaceBounds(screen.getPrimaryDisplay().workArea),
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
  // Until there's a tray, the app must never leave an invisible window running.
  settings.on("closed", () => {
    if (!pet.isDestroyed()) pet.close();
  });
  pet.on("closed", () => {
    if (!settings.isDestroyed()) settings.close();
  });

  function authorize(event: IpcMainInvokeEvent) {
    if (
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(paths.settings).href
    ) {
      throw new Error("Untrusted caller");
    }
  }
  ipcMain.handle("pet:outline", (event, value: unknown) => {
    authorize(event);
    const visible = requireVisibility(value);
    pet.webContents.send("pet:outline", visible);
    return visible;
  });
  ipcMain.handle("app:quit", (event) => {
    authorize(event);
    app.quit();
  });
  settings.webContents.on("did-finish-load", () =>
    pet.webContents.send("pet:outline", false),
  );
  await pet.loadFile(paths.pet);
  await settings.loadFile(paths.settings);
  pet.showInactive();
  settings.show();
  debug("Pet and settings windows opened");
}

app.on("window-all-closed", () => app.quit());
app
  .whenReady()
  .then(start)
  .catch((error) => {
    console.error("Startup failed", error.name);
    app.exit(1);
  });
