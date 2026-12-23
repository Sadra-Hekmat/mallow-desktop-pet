import {
  app,
  BrowserWindow,
  ipcMain,
  globalShortcut,
  Notification,
  powerMonitor,
  screen,
  session,
  type IpcMainInvokeEvent,
} from "electron";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  requireVisibility,
  requireCorner,
  surfaceBounds,
  type CompanionState,
} from "./surface";
import { createCompanionTray } from "./tray-menu";
import { loadNeeds, saveNeeds } from "./needs-store";
import { decodeNeeds, type PetNeeds } from "../core/behavior/needs";
import {
  clampX,
  movementRange,
  type Direction,
} from "../core/movement/geometry";
import { MotionController } from "../core/movement/controller";
import {
  availableEdges,
  edgePlacement,
  peekCooldown,
  type Edge,
  type Rect,
} from "../core/movement/edges";
import {
  cursorSamplingAllowed,
  CURSOR_SAMPLE_MS,
  selectCursorCue,
  selectPounce,
  spritePivot,
  type CursorCue,
} from "../core/movement/cursor";
import { SettingsStore } from "./settings-store";
import { changeLoginPreference, readLoginPreference } from "./login-item";
import { validateSettingsPatch, type UserSettings } from "../core/settings";
import { NativeHitGate } from "./input-gate";
import { ReminderStore } from "./reminder-store";
import { loadFactState, saveFactState } from "./fact-store";
import {
  selectFact,
  recordFactShown,
  updateFactSettings,
  nextFactEligibleAt,
  type Fact,
  type FactSettings,
} from "../core/content/facts";
import {
  reactionFor,
  type ContentCard,
  type ContentAction,
  type ContentAnimation,
} from "../core/content/presentation";
import {
  bodyHitClips,
  bellyHitClips,
  type HitMasks,
  type HitMode,
} from "../core/interaction/hit-regions";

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
  if (app.isPackaged && process.platform === "win32")
    app.setAppUserModelId("com.sadra.mallow");
  const local = session.defaultSession;
  local.setPermissionRequestHandler((_contents, _permission, respond) =>
    respond(false),
  );
  local.setPermissionCheckHandler(() => false);
  const paths = {
    settings: join(__dirname, "../renderer/settings.html"),
    pet: join(__dirname, "../renderer/pet.html"),
    content: join(__dirname, "../renderer/content.html"),
  };
  const settingsStore = new SettingsStore(app.getPath("userData"));
  function displayChoices() {
    return screen.getAllDisplays().map((display, index) => ({
      id: display.id,
      label: display.label || `Display ${index + 1}`,
    }));
  }
  const loginSupported = app.isPackaged && process.platform === "win32";
  const state: CompanionState = {
    ...settingsStore.get(),
    outline: false,
    mood: "content",
    activity: "standing",
    displays: displayChoices(),
    loginSupported,
    focusShortcut: null,
  };
  function preferredDisplay() {
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    return (
      displays.find((display) => display.id === state.preferredDisplayId) ??
      displays.find((display) => display.id === primary.id) ??
      primary
    );
  }
  if (loginSupported) {
    try {
      const actualLogin = readLoginPreference(app);
      if (actualLogin !== state.launchAtLogin)
        Object.assign(
          state,
          settingsStore.update({ launchAtLogin: actualLogin }),
        );
    } catch {
      state.loginSupported = false;
    }
  }
  const development = !app.isPackaged;
  const previewClips: string[] = development
    ? JSON.parse(
        readFileSync(join(__dirname, "../renderer/clip-index.json"), "utf8"),
      )
    : [];
  const needsPath = join(app.getPath("userData"), "needs.json");
  let needs: PetNeeds = loadNeeds(needsPath);
  let savedFingerprint = JSON.stringify(needs);
  let suspended = false;
  const reminders = new ReminderStore(
    join(app.getPath("userData"), "reminders.json"),
    () => Date.now(),
  );
  const factPath = join(app.getPath("userData"), "facts-state.json");
  let facts = loadFactState(factPath);
  let library: Fact[] = [];
  try {
    library = JSON.parse(
      readFileSync(join(__dirname, "../renderer/facts.json"), "utf8"),
    );
  } catch {
    /* No facts available. */
  }
  const categories = [...new Set(library.map((fact) => fact.category))].sort();
  let activeCard: ContentCard | null = null;
  let deferredReminder: ContentCard | null = null;
  let contentAnimation: ContentAnimation | null = null;
  let cardWindow: BrowserWindow | null = null;
  let contentTimer: ReturnType<typeof setTimeout> | undefined;
  let contentReady = false;
  let quietDue = true;
  let hiddenNotification: Notification | null = null;
  let reactionUntil = 0;
  let factExpires = 0;
  let resumeRevision = 0;
  const seedArg = development
    ? app.commandLine.getSwitchValue("mallow-seed")
    : "";
  const fixedSeed = /^\d{1,10}$/.test(seedArg) ? Number(seedArg) : NaN;
  const seed =
    Number.isSafeInteger(fixedSeed) && fixedSeed <= 0xffffffff
      ? fixedSeed
      : randomBytes(4).readUInt32LE();
  function flushNeeds() {
    const fingerprint = JSON.stringify(needs);
    if (fingerprint === savedFingerprint) return;
    try {
      saveNeeds(needsPath, needs);
      savedFingerprint = fingerprint;
    } catch (error) {
      console.error("Could not save companion needs", (error as Error).name);
    }
  }
  const saveTimer = setInterval(flushNeeds, 30_000);
  let previewClip: string | null = null;
  let previewRevision = 0;
  let movementRevision = 0;
  let playRevision = 0;
  let edgeTriggerCounter = 0;
  let edgeTrigger: {
    edge: Edge;
    kind: "peek" | "spawn";
    revision: number;
  } | null = null;
  let lastEdgeFinishedMs = performance.now();
  let edgeSession: {
    edge: Edge;
    displayId: number;
    recovery: Rect;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  let affectionTrigger: {
    kind: "kiss-left" | "kiss-right" | "belly";
    revision: number;
  } | null = null;
  let nextPounceAllowedMs = 0;
  let lastCursorSampleMs = -Infinity;
  let lastCue: CursorCue | null = null;
  let activeDisplayId = preferredDisplay().id;
  let motion: {
    kind: "walk" | "pounce" | "kiss";
    controller: MotionController;
    timer: ReturnType<typeof setInterval>;
    finish: (arrived: boolean) => void;
  } | null = null;
  function runtimeState() {
    return {
      visible: state.visible,
      paused: state.paused,
      reducedMotion: state.reducedMotion,
      muted: state.muted,
      volume: state.volume,
      development,
      previewClip,
      previewRevision,
      needs: { ...needs },
      seed,
      suspended,
      resumeRevision,
      movementRevision,
      playRevision,
      cursorPlay: state.cursorPlay,
      pounceEnabled: state.pounceEnabled,
      focusMode: state.focusMode,
      clickReactions: state.clickReactions,
      affectionTrigger,
      peekFrequency: state.peekFrequency,
      edgeDirections: availablePeekDirections(),
      edgeActive: edgeSession?.edge ?? null,
      edgeTrigger,
      walkDirections: availableWalkDirections(),
      contentAnimation,
    };
  }
  const isolated = {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    devTools: development,
  };
  const pet = new BrowserWindow({
    ...surfaceBounds(preferredDisplay().workArea, state.corner, state.scale),
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: state.alwaysOnTop,
    resizable: false,
    // macOS otherwise nudges a flush window inward after setBounds.
    // All requested bounds remain within the selected display's work area.
    enableLargerThanScreen: true,
    focusable: false,
    skipTaskbar: true,
    webPreferences: { ...isolated, preload: join(__dirname, "pet-preload.js") },
  });
  pet.setIgnoreMouseEvents(true);
  const settings = new BrowserWindow({
    width: 420,
    height: development ? 850 : 670,
    minWidth: 360,
    minHeight: 420,
    useContentSize: true,
    backgroundColor: "#fcf8f0",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      ...isolated,
      preload: join(__dirname, "preload.js"),
      additionalArguments: development ? ["--mallow-animation-debug"] : [],
    },
  });
  protect(pet);
  protect(settings);
  const hitMasks: HitMasks = JSON.parse(
    readFileSync(join(__dirname, "../renderer/hit-masks.json"), "utf8"),
  );
  const inputGate = new NativeHitGate(
    pet,
    hitMasks,
    () => affectionEnabled() && motion === null,
    () => screen.getCursorScreenPoint(),
    process.platform,
    () => !state.outline,
  );

  function activeDisplay() {
    return screen
      .getAllDisplays()
      .find((display) => display.id === activeDisplayId);
  }
  function movementAllowed() {
    return !state.reducedMotion && interactionAllowed();
  }
  function interactionAllowed() {
    return (
      state.visible &&
      !state.paused &&
      !suspended &&
      previewClip === null &&
      contentAnimation === null &&
      !pet.isDestroyed() &&
      !edgeSession
    );
  }
  function edgeEnabled() {
    return (
      !state.reducedMotion &&
      state.visible &&
      !state.paused &&
      !suspended &&
      previewClip === null &&
      contentAnimation === null &&
      !state.focusMode &&
      !pet.isDestroyed()
    );
  }
  function availablePeekDirections(): Edge[] {
    const display = activeDisplay();
    return display &&
      edgeEnabled() &&
      !edgeSession &&
      !motion &&
      state.peekFrequency !== "off"
      ? availableEdges(display.workArea, pet.getBounds(), state.scale)
      : [];
  }
  function queueSpawn() {
    if (state.peekFrequency !== "off" && edgeEnabled())
      edgeTrigger = {
        edge: "bottom",
        kind: "spawn",
        revision: ++edgeTriggerCounter,
      };
  }
  function restoreEdgePosition(): boolean {
    const session = edgeSession;
    if (!session) return false;
    edgeSession = null;
    clearTimeout(session.timer);
    lastEdgeFinishedMs = performance.now();
    if (pet.isDestroyed()) return false;
    const display = screen
      .getAllDisplays()
      .find((item) => item.id === session.displayId);
    if (!display) {
      activeDisplayId = preferredDisplay().id;
      placePet(true);
      return false;
    }
    activeDisplayId = display.id;
    const preferred = surfaceBounds(
      display.workArea,
      state.corner,
      state.scale,
    );
    const range = movementRange(display.workArea, preferred);
    pet.setBounds({
      ...preferred,
      x: Math.round(clampX(session.recovery.x, range)),
      y: Math.round(range.y),
    });
    return true;
  }
  function beginEdge(
    edge: Edge,
    kind: "peek" | "spawn",
    revision: number,
    triggerRevision: number | null,
  ): { corner: Direction | null } | null {
    if (
      revision !== movementRevision ||
      !edgeEnabled() ||
      edgeSession ||
      motion
    )
      return null;
    const triggered =
      triggerRevision !== null &&
      edgeTrigger?.revision === triggerRevision &&
      edgeTrigger.edge === edge &&
      edgeTrigger.kind === kind;
    if (triggerRevision !== null && !triggered) return null;
    if (triggered) {
      edgeTrigger = null;
    } else if (
      kind !== "peek" ||
      !availablePeekDirections().includes(edge) ||
      performance.now() - lastEdgeFinishedMs < peekCooldown(state.peekFrequency)
    ) {
      return null;
    }
    const display = activeDisplay();
    const placement =
      display &&
      edgePlacement(display.workArea, pet.getBounds(), edge, state.scale);
    if (!display || !placement) return null;
    edgeSession = {
      edge,
      displayId: display.id,
      recovery: placement.recoveryBounds,
      timer: setTimeout(() => {
        cancelMovement();
        publishRuntime();
      }, 12000),
    };
    invalidateCursor();
    pet.setBounds(placement.edgeBounds);
    const actual = pet.getBounds();
    if (
      actual.x !== placement.edgeBounds.x ||
      actual.y !== placement.edgeBounds.y ||
      actual.width !== placement.edgeBounds.width ||
      actual.height !== placement.edgeBounds.height
    ) {
      restoreEdgePosition();
      publishRuntime();
      return null;
    }
    publishRuntime();
    return { corner: placement.corner };
  }
  function affectionEnabled() {
    return interactionAllowed() && state.clickReactions && !state.focusMode;
  }
  function availableWalkDirections(): Direction[] {
    const display = activeDisplay();
    if (!movementAllowed() || !display || motion) return [];
    const bounds = pet.getBounds();
    const range = movementRange(display.workArea, bounds);
    const x = clampX(bounds.x, range);
    const directions: Direction[] = [];
    if (x - range.minX >= 8) directions.push("left");
    if (range.maxX - x >= 8) directions.push("right");
    return directions;
  }
  function finishMotion(arrived: boolean) {
    if (!motion) return;
    const current = motion;
    motion = null;
    clearInterval(current.timer);
    current.controller.cancel();
    if (current.kind === "pounce")
      nextPounceAllowedMs = performance.now() + 60_000;
    current.finish(arrived);
  }
  function invalidateCursor() {
    playRevision += 1;
    lastCue = null;
    lastCursorSampleMs = -Infinity;
    inputGate.release();
    if (motion?.kind === "pounce" || motion?.kind === "kiss")
      finishMotion(false);
  }
  function cancelMovement() {
    movementRevision += 1;
    edgeTrigger = null;
    invalidateCursor();
    finishMotion(false);
    restoreEdgePosition();
  }
  function cursorAllowed() {
    if (!movementAllowed() || !state.cursorPlay || state.focusMode)
      return false;
    try {
      return cursorSamplingAllowed({
        visible: state.visible,
        suspended,
        preview: previewClip !== null,
        cursorPlay: state.cursorPlay,
        focusMode: state.focusMode,
        idleSeconds: powerMonitor.getSystemIdleTime(),
      });
    } catch {
      return false;
    }
  }
  function sampleCursor(revision: number, fresh = false): CursorCue | null {
    if (
      revision !== playRevision ||
      motion ||
      performance.now() < nextPounceAllowedMs ||
      !["standing", "playing"].includes(state.activity) ||
      !cursorAllowed()
    ) {
      lastCue = null;
      lastCursorSampleMs = -Infinity;
      return null;
    }
    const now = performance.now();
    if (!fresh && now - lastCursorSampleMs < CURSOR_SAMPLE_MS) return lastCue;
    lastCursorSampleMs = now;
    const display = activeDisplay();
    if (!display) return (lastCue = null);
    const bounds = pet.getBounds();
    const range = movementRange(display.workArea, bounds);
    const anchor = spritePivot(bounds);
    // The global point stays in this call. Only a bounded, pet-relative cue is returned.
    const point = screen.getCursorScreenPoint();
    lastCue = selectCursorCue(
      {
        x: point.x - bounds.x - anchor.x,
        y: point.y - bounds.y - anchor.y,
      },
      {
        minOffset: range.minX - bounds.x,
        maxOffset: range.maxX - bounds.x,
      },
      screen.getDisplayNearestPoint(point).id === display.id,
    );
    return lastCue;
  }
  function placePet(reset = true) {
    if (pet.isDestroyed()) return;
    const previousDisplay = activeDisplay();
    const display = preferredDisplay();
    const changedDisplay = previousDisplay?.id !== display.id;
    activeDisplayId = display.id;
    const preferred = surfaceBounds(
      display.workArea,
      state.corner,
      state.scale,
    );
    const range = movementRange(display.workArea, preferred);
    pet.setBounds({
      ...preferred,
      x: Math.round(
        clampX(
          reset || changedDisplay ? preferred.x : pet.getBounds().x,
          range,
        ),
      ),
      y: Math.round(range.y),
    });
  }
  function recoverDisplay() {
    cancelMovement();
    placePet(false);
    state.displays = displayChoices();
    publishRuntime();
    publish();
    if (cardWindow?.isVisible()) cardWindow.setBounds(cardBounds());
  }
  function beginWalk(direction: Direction, revision: number): Promise<boolean> {
    const display = activeDisplay();
    if (
      revision !== movementRevision ||
      !display ||
      !availableWalkDirections().includes(direction)
    ) {
      return Promise.resolve(false);
    }
    return beginMotion(
      direction,
      direction === "left" ? -120 : 120,
      40,
      "walk",
      revision,
    );
  }
  function beginPounce(
    direction: Direction,
    intentionalMiss: boolean,
    revision: number,
  ): Promise<"hit" | "miss" | "cancelled"> {
    if (!state.pounceEnabled || state.activity !== "playing")
      return Promise.resolve("cancelled");
    const cue = sampleCursor(revision, true);
    const target = cue && selectPounce(cue, intentionalMiss);
    if (!target || target.direction !== direction)
      return Promise.resolve("cancelled");
    nextPounceAllowedMs = performance.now() + 60_000;
    lastCue = null;
    return beginMotion(
      direction,
      target.offset,
      Math.abs(target.offset) / 0.38,
      "pounce",
      movementRevision,
    ).then((arrived) => (arrived ? target.result : "cancelled"));
  }
  function beginMotion(
    direction: Direction,
    offset: number,
    speed: number,
    kind: "walk" | "pounce" | "kiss",
    revision: number,
  ): Promise<boolean> {
    const display = activeDisplay();
    if (
      !display ||
      motion ||
      !movementAllowed() ||
      revision !== movementRevision
    )
      return Promise.resolve(false);
    const bounds = pet.getBounds();
    const range = movementRange(display.workArea, bounds);
    const startX = clampX(bounds.x, range);
    const target = clampX(startX + offset, range);
    const controller = new MotionController(
      startX,
      target,
      direction,
      performance.now(),
      range,
      speed,
    );
    inputGate.release();
    return new Promise((finish) => {
      const timer = setInterval(() => {
        const currentDisplay = activeDisplay();
        if (
          !movementAllowed() ||
          !currentDisplay ||
          revision !== movementRevision
        ) {
          recoverDisplay();
          return;
        }
        if (kind === "pounce" && !cursorAllowed()) {
          invalidateCursor();
          publishRuntime();
          return;
        }
        if (kind === "kiss" && !affectionEnabled()) {
          invalidateCursor();
          publishRuntime();
          return;
        }
        const currentBounds = pet.getBounds();
        const preferred = surfaceBounds(
          currentDisplay.workArea,
          state.corner,
          state.scale,
        );
        if (
          preferred.width !== currentBounds.width ||
          preferred.height !== currentBounds.height
        ) {
          recoverDisplay();
          return;
        }
        const currentRange = movementRange(
          currentDisplay.workArea,
          currentBounds,
        );
        const next = controller.step(performance.now(), currentRange);
        const x = Math.round(clampX(next.x, currentRange));
        const y = Math.round(currentRange.y);
        if (x !== currentBounds.x || y !== currentBounds.y)
          pet.setPosition(x, y);
        if (next.done) {
          finishMotion(true);
          publishRuntime();
        }
      }, 25);
      motion = { kind, controller, timer, finish };
    });
  }
  function showSettings() {
    if (settings.isDestroyed()) return;
    if (settings.isMinimized()) settings.restore();
    settings.show();
    settings.focus();
  }
  function trayUpdate(patch: Partial<UserSettings>) {
    try {
      applyUserSettings(patch);
    } catch {
      console.error("Could not change companion settings");
    }
  }
  const tray = createCompanionTray(join(__dirname, "../renderer/tray.png"), {
    show: () => trayUpdate({ visible: true }),
    hide: () => trayUpdate({ visible: false }),
    pause: () => trayUpdate({ paused: true }),
    resume: () => trayUpdate({ paused: false }),
    focus: () => trayUpdate({ focusMode: !state.focusMode }),
    reset: () => resetPosition(),
    settings: showSettings,
    quit: () => app.quit(),
  });
  function companionSnapshot(): CompanionState {
    return {
      ...state,
      activity:
        !state.visible || suspended
          ? "hidden"
          : state.paused
            ? "paused"
            : previewClip !== null
              ? "preview"
              : contentAnimation?.startsWith("reminder_")
                ? "reminder"
                : contentAnimation
                  ? "fact"
                  : state.activity,
    };
  }
  function notifySettings() {
    if (!settings.isDestroyed())
      settings.webContents.send("companion:state", companionSnapshot());
  }
  function publish() {
    tray.refresh(state);
    notifySettings();
  }
  function publishRuntime() {
    if (!pet.isDestroyed()) pet.webContents.send("pet:runtime", runtimeState());
  }
  function contentAllowed() {
    return (
      contentReady &&
      !suspended &&
      !state.paused &&
      !state.focusMode &&
      previewClip === null
    );
  }
  function cardBounds() {
    const area = (activeDisplay() ?? screen.getPrimaryDisplay()).workArea;
    const petBounds = pet.getBounds();
    const width = Math.min(344, area.width);
    const height = Math.min(280, area.height);
    return {
      width,
      height,
      x: Math.max(
        area.x,
        Math.min(
          petBounds.x + petBounds.width / 2 - width / 2,
          area.x + area.width - width,
        ),
      ),
      y: Math.max(
        area.y,
        Math.min(petBounds.y - height - 8, area.y + area.height - height),
      ),
    };
  }
  function setContentAnimation(animation: ContentAnimation | null) {
    if (contentAnimation === animation) return;
    if (animation !== null) cancelMovement();
    contentAnimation = animation;
    publishRuntime();
    notifySettings();
  }
  function cardPresentation(): ContentCard | null {
    return activeCard
      ? { ...activeCard, petName: state.name ?? "Mallow" }
      : null;
  }
  async function showCard() {
    if (!activeCard || !contentAllowed() || !state.visible) return;
    if (!cardWindow || cardWindow.isDestroyed()) {
      const card = new BrowserWindow({
        ...cardBounds(),
        show: false,
        frame: false,
        alwaysOnTop: state.alwaysOnTop,
        resizable: false,
        skipTaskbar: true,
        backgroundColor: "#fcf8f0",
        webPreferences: {
          ...isolated,
          preload: join(__dirname, "content-preload.js"),
        },
      });
      cardWindow = card;
      protect(card);
      card.on("closed", () => {
        if (cardWindow === card) cardWindow = null;
      });
      await card.loadFile(paths.content);
    }
    if (
      !cardWindow ||
      cardWindow.isDestroyed() ||
      !activeCard ||
      !contentAllowed() ||
      !state.visible
    )
      return;
    cardWindow.setBounds(cardBounds());
    cardWindow.webContents.send("content:card", cardPresentation());
    cardWindow.showInactive();
  }
  function hideCard() {
    if (cardWindow && !cardWindow.isDestroyed()) cardWindow.hide();
  }
  function clearCard(reaction: ContentAnimation | null = null) {
    activeCard = null;
    factExpires = 0;
    hideCard();
    hiddenNotification?.close();
    hiddenNotification = null;
    reactionUntil =
      reaction && state.visible && contentAllowed() ? Date.now() + 1800 : 0;
    setContentAnimation(reactionUntil ? reaction : null);
  }
  function scheduleContent() {
    if (!contentReady) return;
    clearTimeout(contentTimer);
    const now = Date.now();
    let due = now + 60_000;
    if (contentAllowed()) {
      if (reactionUntil) due = Math.min(due, reactionUntil);
      else if (!activeCard || activeCard.kind === "fact") {
        const nextReminder = state.remindersEnabled
          ? reminders.nextDue()
          : null;
        if (nextReminder !== null) due = Math.min(due, nextReminder);
        if (factExpires) due = Math.min(due, factExpires);
        else if (state.visible && facts.settings.enabled && library.length) {
          const nextFact = nextFactEligibleAt(facts, now);
          if (nextFact > now) due = Math.min(due, nextFact);
        }
      }
    }
    contentTimer = setTimeout(
      () => refreshContent(),
      Math.max(1000, due - now),
    );
    contentTimer.unref();
  }
  function refreshContent() {
    if (!contentReady) return;
    try {
      if (!contentAllowed()) {
        quietDue = true;
        hideCard();
        hiddenNotification?.close();
        hiddenNotification = null;
        if (activeCard?.kind === "fact") clearCard();
        setContentAnimation(null);
        reactionUntil = 0;
        return;
      }
      const now = Date.now();
      if (reactionUntil && now < reactionUntil) return;
      if (reactionUntil) {
        reactionUntil = 0;
        setContentAnimation(null);
      }
      if (!state.remindersEnabled && activeCard?.kind === "reminder") {
        deferredReminder = activeCard;
        clearCard();
      }
      if (state.remindersEnabled && deferredReminder) {
        if (activeCard?.kind === "fact") clearCard();
        activeCard = { ...deferredReminder, quiet: true } as ContentCard;
        deferredReminder = null;
      }
      const nextDue = state.remindersEnabled ? reminders.nextDue() : null;
      if (
        activeCard?.kind === "fact" &&
        (now >= factExpires || (nextDue !== null && nextDue <= now))
      )
        clearCard();
      if (!activeCard && state.remindersEnabled) {
        const occurrence = reminders.takeDue(quietDue);
        quietDue = false;
        if (occurrence)
          activeCard = {
            kind: "reminder",
            id: occurrence.id,
            title: occurrence.title,
            note: occurrence.note,
            quiet: occurrence.quiet,
          };
      }
      if (
        !activeCard &&
        state.visible &&
        facts.settings.enabled &&
        library.length
      ) {
        const idle = powerMonitor.getSystemIdleTime();
        const fact = selectFact(
          library,
          facts,
          {
            focused: state.focusMode,
            recentInputUntil: idle < 10 ? now + 10_000 : now,
            reminderActive: nextDue !== null && nextDue <= now,
          },
          now,
        );
        if (fact) {
          facts = saveFactState(factPath, recordFactShown(facts, fact, now));
          activeCard = {
            kind: "fact",
            id: fact.id,
            text: fact.text,
            source: fact.source.name,
          };
          factExpires = now + 30_000;
        }
      }
      if (activeCard && state.visible) {
        hiddenNotification?.close();
        hiddenNotification = null;
        setContentAnimation(
          activeCard.kind === "reminder"
            ? "reminder_hold_sign"
            : "fact_present",
        );
        void showCard().catch(() =>
          console.error("Could not display content card"),
        );
      } else {
        hideCard();
        setContentAnimation(null);
        if (activeCard?.kind === "fact") clearCard();
        if (
          activeCard?.kind === "reminder" &&
          !hiddenNotification &&
          Notification.isSupported()
        ) {
          hiddenNotification = new Notification({
            title: "Mallow",
            body: "You have a reminder.",
            silent: true,
          });
          hiddenNotification.on("click", () => trayUpdate({ visible: true }));
          hiddenNotification.show();
        }
      }
    } catch {
      console.error("Could not update companion content");
    } finally {
      scheduleContent();
    }
  }
  function contentSettings() {
    return { reminders: reminders.list(), facts: facts.settings, categories };
  }
  function reconcileReminderCard() {
    function updated(card: ContentCard | null): ContentCard | null {
      if (card?.kind !== "reminder") return card;
      const entry = reminders
        .list()
        .find(
          (item) => item.lastOccurrence === card.id && item.status === "shown",
        );
      return entry ? { ...card, title: entry.title, note: entry.note } : null;
    }
    deferredReminder = updated(deferredReminder);
    const updatedCard = updated(activeCard);
    if (activeCard && !updatedCard) clearCard();
    else activeCard = updatedCard;
  }
  function syncVisibility(wasVisible: boolean) {
    if (!state.visible) flushNeeds();
    if (state.visible) {
      placePet(false);
      const position = pet.getBounds();
      pet.showInactive();
      pet.setBounds(position);
      if (!wasVisible) queueSpawn();
    } else pet.hide();
  }
  function resetPosition() {
    cancelMovement();
    placePet();
    publishRuntime();
    if (cardWindow?.isVisible()) cardWindow.setBounds(cardBounds());
  }
  function applyUserSettings(value: unknown): CompanionState {
    const patch = validateSettingsPatch(value);
    if (patch.name === null) throw new TypeError("Choose a non-empty name");
    if (
      patch.preferredDisplayId !== undefined &&
      patch.preferredDisplayId !== null &&
      !state.displays.some((display) => display.id === patch.preferredDisplayId)
    )
      throw new TypeError("Unknown display");
    const previous = settingsStore.get();
    const loginChanged =
      patch.launchAtLogin !== undefined &&
      patch.launchAtLogin !== previous.launchAtLogin;
    if (loginChanged && !state.loginSupported)
      throw new Error(
        "Launch at login is available in the packaged Windows app",
      );
    const save = () => settingsStore.update(patch);
    Object.assign(
      state,
      loginChanged
        ? changeLoginPreference(app, patch.launchAtLogin!, save)
        : save(),
    );
    const geometryChanged =
      previous.corner !== state.corner ||
      previous.scale !== state.scale ||
      previous.preferredDisplayId !== state.preferredDisplayId;
    const visibilityChanged = previous.visible !== state.visible;
    const pausedChanged = previous.paused !== state.paused;
    const reducedChanged = previous.reducedMotion !== state.reducedMotion;
    const focusChanged = previous.focusMode !== state.focusMode;
    if (
      geometryChanged ||
      visibilityChanged ||
      pausedChanged ||
      reducedChanged ||
      (((focusChanged && state.focusMode) ||
        previous.peekFrequency !== state.peekFrequency) &&
        (edgeSession || edgeTrigger))
    )
      cancelMovement();
    else if (
      focusChanged ||
      previous.cursorPlay !== state.cursorPlay ||
      previous.pounceEnabled !== state.pounceEnabled ||
      previous.clickReactions !== state.clickReactions
    )
      invalidateCursor();
    if (geometryChanged) placePet();
    if (visibilityChanged) syncVisibility(previous.visible);
    if (pausedChanged) {
      if (state.paused) flushNeeds();
      else resumeRevision += 1;
    }
    if (previous.alwaysOnTop !== state.alwaysOnTop) {
      pet.setAlwaysOnTop(state.alwaysOnTop);
      cardWindow?.setAlwaysOnTop(state.alwaysOnTop);
    }
    if (previous.muted !== state.muted || previous.volume !== state.volume)
      pet.webContents.setAudioMuted(state.muted || state.volume === 0);
    if (previous.remindersEnabled !== state.remindersEnabled) quietDue = true;
    if (cardWindow?.isVisible()) cardWindow.setBounds(cardBounds());
    publishRuntime();
    publish();
    refreshContent();
    return companionSnapshot();
  }
  function setVisibility(value: unknown) {
    return applyUserSettings({ visible: requireVisibility(value) }).visible;
  }

  let quitting = false;
  app.on("before-quit", () => {
    quitting = true;
    cancelMovement();
    clearInterval(saveTimer);
    clearTimeout(contentTimer);
    flushNeeds();
  });
  powerMonitor.on("suspend", () => {
    suspended = true;
    cancelMovement();
    flushNeeds();
    publishRuntime();
    notifySettings();
    refreshContent();
  });
  powerMonitor.on("resume", () => {
    suspended = false;
    cancelMovement();
    placePet(false);
    resumeRevision += 1;
    publishRuntime();
    notifySettings();
    quietDue = true;
    refreshContent();
  });
  app.on("will-quit", () => {
    globalShortcut?.unregisterAll();
    tray.destroy();
  });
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
  screen.on("display-added", recoverDisplay);
  screen.on("display-removed", recoverDisplay);
  screen.on("display-metrics-changed", recoverDisplay);

  function authorize(event: IpcMainInvokeEvent) {
    if (
      event.sender !== settings.webContents ||
      event.senderFrame !== settings.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(paths.settings).href
    ) {
      throw new Error("Untrusted caller");
    }
  }
  function authorizePet(event: IpcMainInvokeEvent) {
    if (
      event.sender !== pet.webContents ||
      event.senderFrame !== pet.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(paths.pet).href
    ) {
      throw new Error("Untrusted pet caller");
    }
  }
  function authorizeCard(event: IpcMainInvokeEvent) {
    if (
      !cardWindow ||
      event.sender !== cardWindow.webContents ||
      event.senderFrame !== cardWindow.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(paths.content).href
    )
      throw new Error("Untrusted card caller");
  }
  ipcMain.handle("content:get-card", (event) => {
    authorizeCard(event);
    return cardPresentation();
  });
  ipcMain.handle("content:act", (event, id: unknown, action: unknown) => {
    authorizeCard(event);
    if (
      !contentAllowed() ||
      !state.visible ||
      !activeCard ||
      id !== activeCard.id ||
      typeof action !== "string"
    )
      return false;
    const reaction = reactionFor(activeCard, action as ContentAction);
    if (!reaction) return false;
    if (
      activeCard.kind === "reminder" &&
      ((action !== "done" &&
        action !== "dismiss" &&
        action !== "snooze5" &&
        action !== "snooze10") ||
        !reminders.act(activeCard.id, action))
    )
      return false;
    clearCard(reaction);
    scheduleContent();
    return true;
  });
  ipcMain.handle("content:settings", (event) => {
    authorize(event);
    return contentSettings();
  });
  ipcMain.handle("content:add-reminder", (event, input: unknown) => {
    authorize(event);
    const item = reminders.add(input);
    refreshContent();
    return item;
  });
  ipcMain.handle(
    "content:edit-reminder",
    (event, id: unknown, input: unknown) => {
      authorize(event);
      if (typeof id !== "string") throw new TypeError("Invalid reminder");
      const item = reminders.edit(id, input);
      reconcileReminderCard();
      refreshContent();
      return item;
    },
  );
  ipcMain.handle("content:remove-reminder", (event, id: unknown) => {
    authorize(event);
    if (typeof id !== "string") throw new TypeError("Invalid reminder");
    const removed = reminders.remove(id);
    reconcileReminderCard();
    refreshContent();
    return removed;
  });
  ipcMain.handle("content:fact-settings", (event, patch: unknown) => {
    authorize(event);
    if (
      !patch ||
      typeof patch !== "object" ||
      Array.isArray(patch) ||
      Object.keys(patch).some(
        (key) => !["enabled", "dailyCap", "categories"].includes(key),
      )
    )
      throw new TypeError("Invalid fact settings");
    const next = updateFactSettings(facts, patch as Partial<FactSettings>);
    if (
      next.settings.categories.some(
        (category) => !categories.includes(category),
      )
    )
      throw new TypeError("Unknown fact category");
    facts = saveFactState(factPath, next);
    if (activeCard?.kind === "fact") clearCard();
    refreshContent();
    return facts.settings;
  });
  ipcMain.handle("pet:get-runtime", (event) => {
    authorizePet(event);
    return runtimeState();
  });
  ipcMain.handle(
    "pet:edge-begin",
    (
      event,
      edge: unknown,
      kind: unknown,
      revision: unknown,
      trigger: unknown,
    ) => {
      authorizePet(event);
      if (
        (edge !== "left" && edge !== "right" && edge !== "bottom") ||
        (kind !== "peek" && kind !== "spawn")
      )
        throw new TypeError("Invalid edge request");
      return beginEdge(
        edge,
        kind,
        requireRevision(revision),
        trigger === null ? null : requireRevision(trigger),
      );
    },
  );
  ipcMain.handle("pet:edge-home", (event, revision: unknown) => {
    authorizePet(event);
    if (requireRevision(revision) !== movementRevision || !edgeSession)
      return false;
    const arrived = restoreEdgePosition();
    publishRuntime();
    return arrived;
  });
  ipcMain.handle("pet:hit-masks", (event) => {
    authorizePet(event);
    return hitMasks;
  });
  ipcMain.handle(
    "pet:hit-frame",
    (
      event,
      clip: unknown,
      frame: unknown,
      mode: unknown,
      revision: unknown,
    ) => {
      authorizePet(event);
      if (requireRevision(revision) !== playRevision) return;
      if (
        typeof clip !== "string" ||
        typeof frame !== "string" ||
        !Object.hasOwn(hitMasks.clips, clip) ||
        !hitMasks.clips[clip].includes(frame) ||
        !Object.hasOwn(hitMasks.masks, frame) ||
        (mode !== "none" && mode !== "body" && mode !== "belly") ||
        (mode === "body" && !bodyHitClips.has(clip)) ||
        (mode === "belly" && !bellyHitClips.has(clip))
      ) {
        inputGate.release();
        throw new TypeError("Invalid interaction frame");
      }
      inputGate.update(
        frame,
        mode as HitMode,
        mode !== "none" && !(state.reducedMotion && mode === "belly"),
      );
    },
  );
  ipcMain.handle("pet:pointer", (event, point: unknown, revision: unknown) => {
    authorizePet(event);
    if (requireRevision(revision) !== playRevision) return;
    if (point === null) return inputGate.pointer(null);
    if (
      !point ||
      typeof point !== "object" ||
      !("x" in point) ||
      !("y" in point) ||
      typeof point.x !== "number" ||
      typeof point.y !== "number" ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      inputGate.release();
      throw new TypeError("Invalid local pointer");
    }
    inputGate.pointer({ x: point.x, y: point.y });
  });
  ipcMain.handle(
    "pet:kiss-approach",
    (event, direction: unknown, offset: unknown, revision: unknown) => {
      authorizePet(event);
      if (
        (direction !== "left" && direction !== "right") ||
        typeof offset !== "number" ||
        !Number.isFinite(offset) ||
        Math.abs(offset) < 8 ||
        Math.abs(offset) > 64 ||
        offset < 0 !== (direction === "left")
      )
        throw new TypeError("Invalid kiss approach");
      if (
        requireRevision(revision) !== playRevision ||
        state.activity !== "affection" ||
        !affectionEnabled() ||
        state.reducedMotion ||
        motion
      )
        return false;
      return beginMotion(direction, offset, 90, "kiss", movementRevision);
    },
  );
  ipcMain.handle("pet:walk", (event, direction: unknown, revision: unknown) => {
    authorizePet(event);
    if (
      (direction !== "left" && direction !== "right") ||
      typeof revision !== "number" ||
      !Number.isSafeInteger(revision) ||
      revision < 0
    ) {
      throw new TypeError("Invalid walk request");
    }
    return beginWalk(direction, revision);
  });
  function requireRevision(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
      throw new TypeError("Invalid revision");
    return value;
  }
  ipcMain.handle("pet:cursor-sample", (event, revision: unknown) => {
    authorizePet(event);
    return sampleCursor(requireRevision(revision));
  });
  ipcMain.handle(
    "pet:pounce",
    (event, direction: unknown, miss: unknown, revision: unknown) => {
      authorizePet(event);
      if (direction !== "left" && direction !== "right")
        throw new TypeError("Invalid pounce direction");
      return beginPounce(
        direction,
        requireVisibility(miss),
        requireRevision(revision),
      );
    },
  );
  ipcMain.handle(
    "pet:report-needs",
    (event, value: unknown, activity: unknown, mood: unknown) => {
      authorizePet(event);
      const decoded = decodeNeeds(value);
      if (
        !decoded ||
        typeof activity !== "string" ||
        ![
          "standing",
          "walking",
          "playing",
          "affection",
          "peeking",
          "seated",
          "transition",
          "sleeping",
          "waking",
          "hidden",
        ].includes(activity) ||
        typeof mood !== "string" ||
        ![
          "content",
          "sleepy",
          "annoyed",
          "affectionate",
          "curious",
          "playful",
        ].includes(mood)
      ) {
        throw new TypeError("Invalid behavior snapshot");
      }
      needs = decoded;
      if (state.activity !== activity || state.mood !== mood) {
        state.activity = activity;
        state.mood = mood;
        notifySettings();
      }
    },
  );
  if (development) {
    ipcMain.handle("preview:get-clips", (event) => {
      authorize(event);
      return { clips: previewClips, selected: previewClip };
    });
    ipcMain.handle("preview:play", (event, value: unknown) => {
      authorize(event);
      if (
        value !== null &&
        (typeof value !== "string" || !previewClips.includes(value))
      ) {
        throw new TypeError("Unknown preview clip");
      }
      previewClip = value;
      previewRevision += 1;
      cancelMovement();
      publishRuntime();
      notifySettings();
      refreshContent();
      return previewClip;
    });
    ipcMain.handle("preview:affection", (event, kind: unknown) => {
      authorize(event);
      if (kind !== "kiss-left" && kind !== "kiss-right" && kind !== "belly")
        throw new TypeError("Unknown affection preview");
      if (!affectionEnabled() || state.reducedMotion)
        throw new Error("Affection interaction unavailable");
      cancelMovement();
      affectionTrigger = {
        kind,
        revision: (affectionTrigger?.revision ?? 0) + 1,
      };
      publishRuntime();
    });
    ipcMain.handle("preview:edge", (event, edge: unknown) => {
      authorize(event);
      if (edge !== "left" && edge !== "right" && edge !== "bottom")
        throw new TypeError("Unknown edge preview");
      if (!edgeEnabled()) throw new Error("Edge preview unavailable");
      cancelMovement();
      edgeTrigger = { edge, kind: "peek", revision: ++edgeTriggerCounter };
      publishRuntime();
    });
  }
  ipcMain.handle("companion:get-state", (event) => {
    authorize(event);
    return companionSnapshot();
  });
  ipcMain.handle("companion:update-settings", (event, patch: unknown) => {
    authorize(event);
    return applyUserSettings(patch);
  });
  if (development) {
    ipcMain.handle("pet:outline", (event, value: unknown) => {
      authorize(event);
      state.outline = requireVisibility(value);
      pet.webContents.send("pet:outline", state.outline);
      publish();
      return state.outline;
    });
  }
  ipcMain.handle("pet:corner", (event, value: unknown) => {
    authorize(event);
    const corner = requireCorner(value);
    if (corner === state.corner) resetPosition();
    else applyUserSettings({ corner });
    return corner;
  });
  ipcMain.handle("pet:reset-position", (event) => {
    authorize(event);
    resetPosition();
  });
  ipcMain.handle("pet:cursor-play", (event, value: unknown) => {
    authorize(event);
    return applyUserSettings({ cursorPlay: requireVisibility(value) })
      .cursorPlay;
  });
  ipcMain.handle("pet:focus-mode", (event, value: unknown) => {
    authorize(event);
    return applyUserSettings({ focusMode: requireVisibility(value) }).focusMode;
  });
  ipcMain.handle("pet:click-reactions", (event, value: unknown) => {
    authorize(event);
    return applyUserSettings({ clickReactions: requireVisibility(value) })
      .clickReactions;
  });
  ipcMain.handle("pet:peek-frequency", (event, value: unknown) => {
    authorize(event);
    return applyUserSettings({ peekFrequency: value }).peekFrequency;
  });
  ipcMain.handle("pet:visibility", (event, value: unknown) => {
    authorize(event);
    return setVisibility(value);
  });
  ipcMain.handle("app:quit", (event) => {
    authorize(event);
    app.quit();
  });
  pet.webContents.on("did-finish-load", () => {
    pet.webContents.send("pet:outline", state.outline);
    publishRuntime();
  });
  await pet.loadFile(paths.pet);
  await settings.loadFile(paths.settings);
  pet.webContents.setAudioMuted(state.muted || state.volume === 0);
  if (state.visible) pet.showInactive();
  if (!app.commandLine.hasSwitch("mallow-login") || state.name === null)
    settings.show();
  try {
    if (
      globalShortcut?.register("CommandOrControl+Alt+Shift+M", () =>
        trayUpdate({ focusMode: !state.focusMode }),
      )
    )
      state.focusShortcut =
        process.platform === "darwin"
          ? "Cmd+Option+Shift+M"
          : "Ctrl+Alt+Shift+M";
  } catch {
    /* The shortcut can be unavailable on this desktop. */
  }
  // macOS may adjust the constructor position when a window is first shown.
  placePet();
  queueSpawn();
  publishRuntime();
  publish();
  contentReady = true;
  refreshContent();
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
