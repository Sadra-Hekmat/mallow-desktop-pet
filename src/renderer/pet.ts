import "pixi.js/unsafe-eval";
import { Application, Texture, Rectangle, Sprite, Graphics } from "pixi.js";
import masterImage from "../../assets/atlases/master.png?inline";
import idleImage from "../../assets/atlases/idle.png?inline";
import motionImage from "../../assets/atlases/motion.png?inline";
import master from "../../assets/atlases/master.json";
import manifest from "../../assets/atlases/clips.json";
import {
  AnimationPlayer,
  type AnimationSnapshot,
} from "../core/animation/player";
import "./pet.css";

// Deterministic preview while the autonomous scheduler is being developed.
const IDLE_SEQUENCE = [
  "idle_blink",
  "idle_ear_twitch_left",
  "idle_blink",
  "idle_clover_sway",
  "idle_blink",
  "idle_ear_twitch_right",
  "idle_tail_flick",
];

async function loadSheet(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const texture = Texture.from(image);
  texture.source.scaleMode = "nearest";
  return texture;
}

async function mountPet() {
  const root = document.getElementById("root")!;
  const app = new Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundAlpha: 0,
    antialias: false,
    preference: "webgl",
    resolution: window.devicePixelRatio,
    autoDensity: true,
    autoStart: false,
  });
  // Bundled data URLs preserve the local-page content policy and avoid fetch.
  const [masterSheet, idleSheet, motionSheet] = await Promise.all([
    loadSheet(masterImage),
    loadSheet(idleImage),
    loadSheet(motionImage),
  ]);
  const sheets = new Map([
    ["master.png", masterSheet],
    ["idle.png", idleSheet],
    ["motion.png", motionSheet],
  ]);
  const frames = new Map<string, Texture>();
  for (const frame of [
    ...master.frames.map((frame) => ({ ...frame, image: "master.png" })),
    ...manifest.frames,
  ]) {
    const sheet = sheets.get(frame.image);
    if (!sheet) throw new Error("Missing validated sprite sheet");
    frames.set(
      frame.id,
      new Texture({
        source: sheet.source,
        frame: new Rectangle(frame.x, frame.y, manifest.cell, manifest.cell),
      }),
    );
  }
  function frameTexture(id: string) {
    const texture = frames.get(id);
    if (!texture) throw new Error("Missing validated frame: " + id);
    return texture;
  }
  const pet = new Sprite(frameTexture("idle_stand_front"));
  pet.anchor.set(
    manifest.pivot[0] / manifest.cell,
    manifest.pivot[1] / manifest.cell,
  );
  const debug = new Graphics();
  app.stage.addChild(pet, debug);
  root.append(app.canvas);

  let renderCount = 0;
  let lastFrame = "";
  function render() {
    app.render();
    app.canvas.dataset.renderCount = String(++renderCount);
  }
  function layout() {
    const scale = Math.max(
      1,
      Math.min(
        3,
        Math.floor(
          Math.min(app.screen.width, app.screen.height) / manifest.cell,
        ),
      ),
    );
    const x = Math.floor((app.screen.width - manifest.cell * scale) / 2);
    const y = Math.floor((app.screen.height - manifest.cell * scale) / 2);
    const pivotX = x + manifest.pivot[0] * scale;
    const pivotY = y + manifest.pivot[1] * scale;
    pet.scale.set(scale);
    pet.position.set(pivotX, pivotY);
    debug.clear();
    if (root.classList.contains("outlined")) {
      debug
        .rect(x + 6 * scale, y + 10 * scale, 40 * scale, 49 * scale)
        .stroke({ color: 0xb85c58, width: 1 });
      debug
        .moveTo(pivotX - 6, pivotY)
        .lineTo(pivotX + 6, pivotY)
        .moveTo(pivotX, pivotY - 6)
        .lineTo(pivotX, pivotY + 6)
        .stroke({ color: 0x447242, width: 2 });
    }
    app.canvas.dataset.pivot = `${pivotX},${pivotY}`;
    render();
  }

  const clipIds = new Set(manifest.clips.map((clip) => clip.id));
  function safeClip(id: string | null) {
    if (id === null) return "idle_stand";
    if (clipIds.has(id)) return id;
    console.warn("Unknown runtime animation; returning to standing");
    return "idle_stand";
  }
  let state = await window.petRuntime.getState();
  const start = performance.now();
  const player = new AnimationPlayer(
    manifest.clips,
    safeClip(state.previewClip),
    start,
  );
  let snapshot = state.visible ? player.advance(start) : player.pause(start);
  let timer: number | undefined;
  let nextAutoAt = start + 3500;
  let sequenceIndex = 0;
  function autoEnabled() {
    return state.development && state.previewClip === null && state.visible;
  }
  function present(next: AnimationSnapshot) {
    snapshot = next;
    app.canvas.dataset.clip = next.clipId;
    app.canvas.dataset.pose = next.frameId;
    app.canvas.dataset.frameIndex = String(next.frameIndex);
    app.canvas.dataset.paused = String(next.paused);
    if (next.frameId !== lastFrame) {
      pet.texture = frameTexture(next.frameId);
      lastFrame = next.frameId;
      render();
    }
  }
  function schedule() {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (snapshot.paused) return;
    let due = snapshot.nextChangeMs ?? Infinity;
    if (autoEnabled() && snapshot.clipId === "idle_stand")
      due = Math.min(due, nextAutoAt);
    if (Number.isFinite(due))
      timer = window.setTimeout(
        tick,
        Math.max(1, Math.ceil(due - performance.now())),
      );
  }
  function tick() {
    const now = performance.now();
    let next = player.advance(now);
    if (autoEnabled() && next.clipId === "idle_stand" && now >= nextAutoAt) {
      const clip = IDLE_SEQUENCE[sequenceIndex++ % IDLE_SEQUENCE.length];
      next = player.request(safeClip(clip), now);
      nextAutoAt = now + 4200 + (sequenceIndex % 3) * 400;
    }
    present(next);
    schedule();
  }
  function applyState(runtime: PetRuntimeState) {
    const now = performance.now();
    if (runtime.visible !== state.visible) {
      present(runtime.visible ? player.resume(now) : player.pause(now));
      nextAutoAt = now + 3500;
    }
    if (runtime.previewRevision !== state.previewRevision) {
      present(player.request(safeClip(runtime.previewClip), now));
      nextAutoAt = now + 3500;
      sequenceIndex = 0;
    }
    state = runtime;
    schedule();
  }
  // Take another snapshot after subscribing so window/tray changes during
  // texture loading or the first IPC round trip cannot leave timers running.
  let received = false;
  const unsubscribe = window.petRuntime.onStateChange((runtime) => {
    received = true;
    applyState(runtime);
  });
  const latest = await window.petRuntime.getState();
  if (!received) applyState(latest);
  new MutationObserver(layout).observe(root, {
    attributes: true,
    attributeFilter: ["class"],
  });
  window.addEventListener("resize", () => {
    app.renderer.resize(
      window.innerWidth,
      window.innerHeight,
      window.devicePixelRatio,
    );
    layout();
  });
  window.addEventListener(
    "pagehide",
    () => {
      if (timer !== undefined) window.clearTimeout(timer);
      unsubscribe();
    },
    { once: true },
  );
  layout();
  present(snapshot);
  schedule();
}

mountPet().catch((error) =>
  console.error("Could not draw the companion", error),
);
