import "pixi.js/unsafe-eval";
import { Application, Texture, Rectangle, Sprite, Graphics } from "pixi.js";
import masterImage from "../../assets/atlases/master.png?inline";
import idleImage from "../../assets/atlases/idle.png?inline";
import motionImage from "../../assets/atlases/motion.png?inline";
import sleepImage from "../../assets/atlases/sleep.png?inline";
import runImage from "../../assets/atlases/run.png?inline";
import cursorImage from "../../assets/atlases/cursor.png?inline";
import affectionImage from "../../assets/atlases/affection.png?inline";
import bellyImage from "../../assets/atlases/belly.png?inline";
import edgeImage from "../../assets/atlases/edges.png?inline";
import contentImage from "../../assets/atlases/content.png?inline";
import master from "../../assets/atlases/master.json";
import manifest from "../../assets/atlases/clips.json";
import {
  AnimationPlayer,
  type AnimationSnapshot,
} from "../core/animation/player";
import "./pet.css";

import {
  BehaviorScheduler,
  type WalkDirection,
} from "../core/behavior/scheduler";
import { CursorPlaySequence } from "../core/behavior/cursor-play";
import {
  ClickTracker,
  HoverInvitation,
  KissSequence,
  BellySequence,
} from "../core/behavior/affection";
import {
  bodyHitClips,
  bellyHitClips,
  cellPoint,
  isOpaque,
  hitRegion,
  type HitMode,
} from "../core/interaction/hit-regions";
import {
  CURSOR_SAMPLE_MS,
  spritePivot,
  type CursorCue,
} from "../core/movement/cursor";
import { edgeSpriteOffset, type Edge } from "../core/movement/edges";
import { spriteLayout } from "../core/movement/sprite-layout";
import { EdgeSequence } from "../core/behavior/edge-peek";
import { PetAudio } from "./pet-audio";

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
  const [
    masterSheet,
    idleSheet,
    motionSheet,
    sleepSheet,
    runSheet,
    cursorSheet,
    affectionSheet,
    bellySheet,
    edgeSheet,
    contentSheet,
  ] = await Promise.all([
    loadSheet(masterImage),
    loadSheet(idleImage),
    loadSheet(motionImage),
    loadSheet(sleepImage),
    loadSheet(runImage),
    loadSheet(cursorImage),
    loadSheet(affectionImage),
    loadSheet(bellyImage),
    loadSheet(edgeImage),
    loadSheet(contentImage),
  ]);
  const sheets = new Map([
    ["master.png", masterSheet],
    ["idle.png", idleSheet],
    ["motion.png", motionSheet],
    ["sleep.png", sleepSheet],
    ["run.png", runSheet],
    ["cursor.png", cursorSheet],
    ["affection.png", affectionSheet],
    ["belly.png", bellySheet],
    ["edges.png", edgeSheet],
    ["content.png", contentSheet],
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
  let alignedEdge: Edge | null = null;
  function render() {
    app.render();
    app.canvas.dataset.renderCount = String(++renderCount);
  }
  function layout() {
    const { scale, x: centeredX, y: centeredY } = spriteLayout(app.screen);
    const offset = edgeSpriteOffset(app.screen, alignedEdge);
    const x = centeredX + offset.x;
    const y = centeredY + offset.y;
    const pivot = spritePivot(app.screen);
    const pivotX = pivot.x + offset.x;
    const pivotY = pivot.y + offset.y;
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
  const audio = new PetAudio();
  function syncAudio() {
    audio.update({
      muted: state.muted,
      volume: state.volume / 100,
      visible: state.visible,
      paused: state.paused,
      suspended: state.suspended,
      focusMode: state.focusMode,
      reduced: state.reducedMotion,
      preview: state.previewClip !== null,
    });
  }
  syncAudio();
  const hitMasks = await window.petRuntime.getHitMasks();
  const start = performance.now();
  let player = new AnimationPlayer(
    manifest.clips,
    safeClip(
      state.previewClip ??
        (state.reducedMotion ? null : state.contentAnimation),
    ),
    start,
  );
  const scheduler = new BehaviorScheduler(state.seed, start, state.needs);
  function running(runtime: PetRuntimeState) {
    return runtime.visible && !runtime.suspended && !runtime.paused;
  }
  function automatic(runtime: PetRuntimeState) {
    return (
      running(runtime) &&
      runtime.previewClip === null &&
      runtime.contentAnimation === null
    );
  }
  function cursorEnabled(runtime: PetRuntimeState) {
    return (
      automatic(runtime) &&
      !runtime.reducedMotion &&
      runtime.cursorPlay &&
      !runtime.focusMode
    );
  }
  function affectionEnabled(runtime: PetRuntimeState) {
    return automatic(runtime) && runtime.clickReactions && !runtime.focusMode;
  }
  function edgeEnabled(runtime: PetRuntimeState) {
    return automatic(runtime) && !runtime.reducedMotion && !runtime.focusMode;
  }
  scheduler.setPaused(!automatic(state), start);
  let snapshot = running(state) ? player.advance(start) : player.pause(start);
  let timer: number | undefined;
  let nextEvaluation: number | null = null;
  let nextEdgeDeadline: number | null = null;
  let lastTick = start;
  let lastReported = "";
  type Walk = { direction: WalkDirection; revision: number; started: boolean };
  let walk: Walk | null = null;
  type Play = { sequence: CursorPlaySequence; revision: number };
  let play: Play | null = null;
  let playAttempts = 0;
  let cursorCue: CursorCue | null = null;
  let cursorTimer: number | undefined;
  let cursorReading = false;
  let observingCursor = false;
  let cursorEpoch = 0;
  type Point = { x: number; y: number };
  type Kiss = { kind: "kiss"; sequence: KissSequence; revision: number };
  type Affection =
    | Kiss
    | { kind: "belly"; sequence: BellySequence }
    | { kind: "click"; started: boolean };
  let affection: Affection | null = null;
  const clickTracker = new ClickTracker();
  const hoverInvitation = new HoverInvitation();
  let localPointer: Point | null = null;
  let hitMode: HitMode = "none";
  let hitFingerprint = "";
  let lastHitReport = -Infinity;
  let lastAffectionTrigger = 0;
  let currentNeeds = state.needs;
  type EdgeRun = {
    edge: Edge;
    sequence: EdgeSequence | null;
    revision: number;
    started: boolean;
    hidden: boolean;
  };
  let edgeRun: EdgeRun | null = null;
  let lastEdgeTrigger = 0;

  function startEdge(
    edge: Edge,
    kind: "peek" | "spawn",
    triggerRevision: number | null,
  ) {
    if (edgeRun || !edgeEnabled(state)) return;
    const current: EdgeRun = {
      edge,
      sequence: null,
      revision: state.movementRevision,
      started: false,
      hidden: true,
    };
    edgeRun = current;
    player.cancelPending();
    observeCursor(false);
    localPointer = null;
    void window.petRuntime
      .beginEdge(edge, kind, current.revision, triggerRevision)
      .then(
        (result) => {
          if (edgeRun !== current) return;
          if (!result) {
            edgeRun = null;
            tick();
            return;
          }
          current.sequence = new EdgeSequence(edge, kind, result.corner);
          const now = performance.now();
          lastTick = now;
          evaluateBehavior(
            player.request(current.sequence.initialClip, now),
            now,
          );
          schedule();
        },
        () => {
          if (edgeRun === current) {
            edgeRun = null;
            tick();
          }
        },
      );
  }

  function cellAt(point: Point | null) {
    return point && cellPoint(point, app.screen);
  }
  function currentHitMode(next: AnimationSnapshot, now: number): HitMode {
    if (!affectionEnabled(state) || walk || play || edgeRun || next.paused)
      return "none";
    if (affection?.kind === "belly")
      return affection.sequence.exposed && bellyHitClips.has(next.clipId)
        ? "belly"
        : "none";
    if (affection?.kind === "kiss") return "none";
    return clickTracker.canCapture(now) && bodyHitClips.has(next.clipId)
      ? "body"
      : "none";
  }
  function reportHitFrame(next: AnimationSnapshot, now: number) {
    const previousMode = hitMode;
    hitMode = currentHitMode(next, now);
    if (previousMode !== "none" && hitMode === "none") localPointer = null;
    const fingerprint = `${hitMode}:${state.playRevision}:${hitMode === "none" ? "" : next.clipId + ":" + next.frameId}`;
    if (
      fingerprint !== hitFingerprint ||
      (hitMode === "body" && now - lastHitReport >= 700)
    ) {
      hitFingerprint = fingerprint;
      lastHitReport = now;
      void window.petRuntime
        .hitFrame(next.clipId, next.frameId, hitMode, state.playRevision)
        .catch(() => {
          if (hitFingerprint === fingerprint) hitFingerprint = "";
        });
    }
    app.canvas.dataset.hitMode = hitMode;
  }
  function beginAffection(
    kind: "kiss" | "belly",
    direction: WalkDirection | null,
    offset: number,
    now: number,
  ) {
    player.cancelPending();
    observeCursor(false);
    affection =
      kind === "kiss"
        ? {
            kind,
            sequence: new KissSequence(direction, offset),
            revision: state.playRevision,
          }
        : { kind, sequence: new BellySequence(now) };
    localPointer = null;
    return player.request(affection.sequence.initialClip, now);
  }
  function localEventPoint(event: MouseEvent): Point {
    return { x: event.clientX, y: event.clientY };
  }
  function pointerMoved(event: MouseEvent) {
    if (!affectionEnabled(state) || hitMode === "none") return;
    localPointer = localEventPoint(event);
    if (hitMode === "body")
      void window.petRuntime
        .pointer(localPointer, state.playRevision)
        .catch(() => {});
    if (affection?.kind === "belly" && affection.sequence.exposed) {
      const region = hitRegion(
        hitMasks.masks[snapshot.frameId],
        cellAt(localPointer),
      );
      if (
        affection.sequence.move(
          performance.now(),
          region === "belly" ? localPointer : null,
        )
      ) {
        scheduler.event("PET_BELLY_PETTED", true);
        tick();
      }
    }
  }
  function pointerLeft() {
    localPointer = null;
    void window.petRuntime.pointer(null, state.playRevision).catch(() => {});
    if (affection?.kind === "belly")
      affection.sequence.move(performance.now(), null);
  }
  function pointerClicked(event: MouseEvent) {
    if (
      event.button !== 0 ||
      !affectionEnabled(state) ||
      hitMode !== "body" ||
      !isOpaque(
        hitMasks.masks[snapshot.frameId],
        cellAt(localEventPoint(event)),
      )
    )
      return;
    const now = performance.now();
    if (!clickTracker.canCapture(now)) return;
    event.preventDefault();
    const reaction = clickTracker.record(now);
    scheduler.event(reaction.event, true);
    if (state.reducedMotion) {
      tick();
      return;
    }
    const started = affection?.kind === "click" && affection.started;
    affection = { kind: "click", started };
    player.cancelPending();
    observeCursor(false);
    lastTick = now;
    evaluateBehavior(
      player.request(
        snapshot.clipId === "sleep_breathe" ? "wake_startled" : reaction.clip,
        now,
      ),
      now,
    );
    schedule();
  }

  function observeCursor(enabled: boolean) {
    if (observingCursor !== enabled) {
      observingCursor = enabled;
      cursorEpoch += 1;
    }
    if (!enabled) {
      cursorCue = null;
      if (cursorTimer !== undefined) window.clearTimeout(cursorTimer);
      cursorTimer = undefined;
    } else if (cursorTimer === undefined && !cursorReading) {
      cursorTimer = window.setTimeout(readCursor, CURSOR_SAMPLE_MS);
    }
  }
  async function readCursor() {
    cursorTimer = undefined;
    if (!observingCursor) return;
    const epoch = cursorEpoch;
    cursorReading = true;
    let cue: CursorCue | null;
    try {
      cue = await window.petRuntime.sampleCursor(state.playRevision);
    } catch {
      cue = null;
    } finally {
      cursorReading = false;
    }
    if (observingCursor && epoch === cursorEpoch) {
      cursorCue = cue;
      tick();
    }
    observeCursor(observingCursor);
  }
  function present(next: AnimationSnapshot) {
    snapshot = next;
    audio.transition(next.clipId);
    app.canvas.dataset.clip = next.clipId;
    app.canvas.dataset.pose = next.frameId;
    app.canvas.dataset.frameIndex = String(next.frameIndex);
    app.canvas.dataset.paused = String(next.paused);
    const visible = !edgeRun || !edgeRun.hidden;
    const visibilityChanged = pet.visible !== visible;
    pet.visible = visible;
    app.canvas.dataset.edgeHidden = String(!visible);
    app.canvas.dataset.edge = edgeRun?.edge ?? "none";
    if (next.frameId !== lastFrame) {
      pet.texture = frameTexture(next.frameId);
      lastFrame = next.frameId;
      render();
    } else if (visibilityChanged) render();
  }
  function evaluateBehavior(next: AnimationSnapshot, now: number) {
    let startMotion: Walk | null = null;
    let launchPlay: {
      play: Play;
      direction: WalkDirection;
      intentionalMiss: boolean;
    } | null = null;
    let launchKiss: {
      kiss: Kiss;
      direction: WalkDirection;
      offset: number;
    } | null = null;
    let returnHome: EdgeRun | null = null;
    nextEdgeDeadline = null;
    const activeEdgeRun = edgeRun;
    const sequence = activeEdgeRun?.sequence;
    if (activeEdgeRun && sequence) {
      const current = activeEdgeRun;
      if (
        next.clipId === sequence.initialClip ||
        next.completed.includes(sequence.initialClip)
      )
        current.started = true;
      if (current.started) {
        const action = sequence.step(next, now);
        current.hidden = action.hidden;
        nextEdgeDeadline = action.nextDeadlineMs;
        if (action.requestClip)
          next = player.request(safeClip(action.requestClip), now);
        if (action.returnHome) returnHome = current;
        if (action.done) edgeRun = null;
      }
    }
    if (affection?.kind === "kiss") {
      const current = affection;
      let action = current.sequence.step(next, now);
      if (action.success) scheduler.event("KISS_RECEIVED", true);
      if (action.requestClip) {
        next = player.request(safeClip(action.requestClip), now);
        if (action.requestClip.startsWith("kiss_trot_"))
          action = current.sequence.step(next, now);
      }
      if (action.launch) launchKiss = { kiss: current, ...action.launch };
      if (action.done) affection = null;
    } else if (affection?.kind === "belly") {
      const action = affection.sequence.step(next, now);
      if (action.requestClip)
        next = player.request(safeClip(action.requestClip), now);
      if (action.done) affection = null;
    } else if (affection?.kind === "click") {
      if (
        [
          "click_notice",
          "click_happy",
          "click_annoyed_01",
          "emotion_startled",
          "wake_startled",
        ].includes(next.clipId)
      )
        affection.started = true;
      if (affection.started && ["idle_stand", "idle_sit"].includes(next.clipId))
        affection = null;
    }
    const hoverPoint =
      localPointer &&
      isOpaque(hitMasks.masks[next.frameId], cellAt(localPointer))
        ? localPointer
        : null;
    const invite = hoverInvitation.observe(
      now,
      hoverPoint,
      cursorEnabled(state) &&
        affectionEnabled(state) &&
        !affection &&
        !play &&
        !walk &&
        !edgeRun &&
        ["idle_stand", "idle_breathe", "idle_sit"].includes(next.clipId) &&
        currentNeeds.sleepiness <= 75 &&
        currentNeeds.annoyance < 65,
    );
    if (invite && hoverPoint) {
      const delta = hoverPoint.x - spritePivot(app.screen).x;
      const offset =
        Math.sign(delta) * Math.min(64, Math.max(0, Math.abs(delta) - 24));
      next = beginAffection(
        invite,
        Math.abs(offset) >= 8 ? (offset < 0 ? "left" : "right") : null,
        offset,
        now,
      );
    }
    if (play) {
      const current = play;
      let action = current.sequence.step(next, cursorCue);
      if (action.success) scheduler.event("POUNCE_SUCCEEDED", true);
      if (action.requestClip) {
        next = player.request(safeClip(action.requestClip), now);
        if (
          action.requestClip.startsWith("pounce_") &&
          !action.requestClip.startsWith("pounce_land_")
        ) {
          action = current.sequence.step(next, cursorCue);
        }
      }
      if (action.launch) launchPlay = { play: current, ...action.launch };
      if (action.done) play = null;
    }
    if (
      walk &&
      !walk.started &&
      next.completed.includes(`turn_${walk.direction}`)
    ) {
      next = player.request(`walk_${walk.direction}`, now);
      walk.started = true;
      startMotion = walk;
    }
    const movement = () => ({
      available: state.reducedMotion ? [] : state.walkDirections,
      active: walk !== null,
    });
    const playContext = () => ({
      cue: cursorEnabled(state) ? cursorCue : null,
      active: play !== null,
    });
    const edgeContext = () => ({
      available: state.edgeDirections,
      active: edgeRun !== null,
      frequency: state.peekFrequency,
    });
    let behavior = scheduler.step(
      now,
      next,
      movement(),
      playContext(),
      affection !== null,
      edgeContext(),
    );
    if (edgeEnabled(state) && behavior.requestEdge) {
      startEdge(behavior.requestEdge, "peek", null);
      behavior = scheduler.step(
        now,
        next,
        movement(),
        playContext(),
        affection !== null,
        edgeContext(),
      );
    }
    if (cursorEnabled(state) && behavior.requestPlay && cursorCue) {
      const intentionalMiss =
        cursorCue.direction !== null && (state.seed + playAttempts++) % 4 === 0;
      play = {
        sequence: new CursorPlaySequence(
          cursorCue,
          intentionalMiss,
          state.pounceEnabled,
        ),
        revision: state.playRevision,
      };
      next = player.request(play.sequence.initialClip, now);
      behavior = scheduler.step(
        now,
        next,
        movement(),
        playContext(),
        affection !== null,
        edgeContext(),
      );
    }
    if (automatic(state) && !state.reducedMotion && behavior.requestWalk) {
      walk = {
        direction: behavior.requestWalk,
        revision: state.movementRevision,
        started: false,
      };
      next = player.request(`turn_${walk.direction}`, now);
      behavior = scheduler.step(
        now,
        next,
        movement(),
        playContext(),
        affection !== null,
        edgeContext(),
      );
    }
    if (automatic(state) && behavior.requestClip) {
      next = player.request(safeClip(behavior.requestClip), now);
      behavior = scheduler.step(
        now,
        next,
        movement(),
        playContext(),
        affection !== null,
        edgeContext(),
      );
    }
    present(next);
    if (returnHome) {
      const current = returnHome;
      void window.petRuntime.returnEdgeHome(current.revision).then(
        (arrived) => resolveEdgeHome(current, arrived),
        () => resolveEdgeHome(current, false),
      );
    }
    if (startMotion) {
      const current = startMotion;
      void window.petRuntime.walk(current.direction, current.revision).then(
        () => finishWalk(current),
        () => finishWalk(current),
      );
    }
    if (launchPlay) {
      const { play: current, direction, intentionalMiss } = launchPlay;
      void window.petRuntime
        .pounce(direction, intentionalMiss, current.revision)
        .then(
          (result) => resolvePounce(current, result),
          () => resolvePounce(current, "cancelled"),
        );
    }
    if (launchKiss) {
      const { kiss: current, direction, offset } = launchKiss;
      void window.petRuntime
        .kissApproach(direction, offset, current.revision)
        .then(
          (arrived) => resolveKiss(current, arrived),
          () => resolveKiss(current, false),
        );
    }
    nextEvaluation = behavior.nextEvaluationMs;
    app.canvas.dataset.behaviorMode = automatic(state)
      ? "automatic"
      : running(state)
        ? "preview"
        : "paused";
    app.canvas.dataset.primary = behavior.primary;
    app.canvas.dataset.mood = behavior.mood;
    currentNeeds = behavior.needs;
    reportHitFrame(next, now);
    observeCursor(
      cursorEnabled(state) &&
        (play ? play.sequence.needsCue : behavior.canObserveCursor),
    );
    if (automatic(state)) {
      const fingerprint = JSON.stringify([
        behavior.needs,
        behavior.primary,
        behavior.mood,
      ]);
      if (fingerprint !== lastReported) {
        lastReported = fingerprint;
        void window.petRuntime
          .reportNeeds(behavior.needs, behavior.primary, behavior.mood)
          .catch(() => {
            if (lastReported === fingerprint) lastReported = "";
            console.warn("Could not report companion needs");
          });
      }
    }
  }
  function resolveEdgeHome(current: EdgeRun, arrived: boolean) {
    if (edgeRun !== current) return;
    current.sequence?.resolveHome(arrived);
    tick();
  }
  function resolveKiss(current: Kiss, arrived: boolean) {
    if (affection !== current) return;
    current.sequence.resolveMotion(arrived);
    tick();
  }
  function resolvePounce(current: Play, result: "hit" | "miss" | "cancelled") {
    if (play !== current) return;
    current.sequence.resolveMotion(result);
    tick();
  }
  function finishWalk(finished: Walk) {
    if (walk !== finished) return;
    walk = null;
    const now = performance.now();
    player.cancelPending();
    lastTick = now;
    evaluateBehavior(player.request("idle_stand", now), now);
    schedule();
  }
  function schedule() {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (snapshot.paused) return;
    const due = Math.min(
      snapshot.nextChangeMs ?? Infinity,
      nextEvaluation ?? Infinity,
      nextEdgeDeadline ?? Infinity,
    );
    if (Number.isFinite(due))
      timer = window.setTimeout(
        tick,
        Math.max(1, Math.ceil(due - performance.now())),
      );
  }
  function tick() {
    const now = performance.now();
    let cancelledEdge = false;
    // A long gap can mean the host suspended before sending the OS event.
    if (now - lastTick > 5000) {
      player.rebaseClock(now);
      scheduler.setPaused(true, now);
      scheduler.setPaused(!automatic(state), now);
      cursorCue = null;
      localPointer = null;
      if (edgeRun) {
        const current = edgeRun;
        edgeRun = null;
        player.cancelPending();
        cancelledEdge = true;
        void window.petRuntime.returnEdgeHome(current.revision).catch(() => {});
      }
    }
    lastTick = now;
    evaluateBehavior(
      cancelledEdge ? player.request("idle_stand", now) : player.advance(now),
      now,
    );
    schedule();
  }
  function applyState(runtime: PetRuntimeState) {
    const now = performance.now();
    const enteringPause = runtime.paused && !state.paused;
    const leavingPause = !runtime.paused && state.paused;
    let next: AnimationSnapshot;
    if (
      runtime.resumeRevision !== state.resumeRevision ||
      (now - lastTick > 5000 && running(state))
    ) {
      player.rebaseClock(now);
      scheduler.setPaused(true, now);
    }
    if (!running(runtime)) {
      next = player.pause(now);
    } else if (!running(state)) {
      next = player.resume(now);
    } else next = player.advance(now);
    scheduler.setPaused(!automatic(runtime), now);
    if (
      edgeRun &&
      (runtime.movementRevision !== edgeRun.revision || !edgeEnabled(runtime))
    ) {
      edgeRun = null;
      player.cancelPending();
      if (runtime.previewClip === null)
        next = player.request("idle_stand", now);
    }
    if (
      runtime.playRevision !== state.playRevision ||
      !affectionEnabled(runtime)
    ) {
      localPointer = null;
      hitFingerprint = "";
      if (affection) {
        const recover =
          affection.kind === "belly" &&
          next.clipId.startsWith("belly_") &&
          next.clipId !== "belly_invite_notice"
            ? "belly_roll_away"
            : "idle_stand";
        affection = null;
        player.cancelPending();
        if (runtime.previewClip === null) next = player.request(recover, now);
      }
    }
    if (
      runtime.playRevision !== state.playRevision ||
      !cursorEnabled(runtime)
    ) {
      observeCursor(false);
      if (play) {
        play = null;
        player.cancelPending();
        if (runtime.previewClip === null)
          next = player.request("idle_stand", now);
      }
    }
    if (
      walk &&
      (runtime.movementRevision !== walk.revision || !automatic(runtime))
    ) {
      walk = null;
      player.cancelPending();
      if (
        runtime.previewClip === null &&
        !["idle_stand", "idle_breathe"].includes(next.clipId)
      ) {
        next = player.request("idle_stand", now);
      }
    }
    if (runtime.previewRevision !== state.previewRevision) {
      if (runtime.previewClip === null) {
        // Preserve the actual posture when leaving manual preview. The scheduler
        // selects a valid transition; discard only the old queued request.
        player.cancelPending();
      } else next = player.request(safeClip(runtime.previewClip), now);
    }
    if (
      runtime.contentAnimation !== state.contentAnimation &&
      runtime.previewClip === null
    ) {
      player.cancelPending();
      next = player.request(
        safeClip(runtime.reducedMotion ? null : runtime.contentAnimation),
        now,
      );
    }
    if (
      enteringPause ||
      leavingPause ||
      runtime.reducedMotion !== state.reducedMotion
    ) {
      // Interrupt an in-flight clipped or airborne pose at a visible idle frame.
      const clip = running(runtime)
        ? (runtime.previewClip ??
          (runtime.reducedMotion ? null : runtime.contentAnimation))
        : null;
      player = new AnimationPlayer(manifest.clips, safeClip(clip), now);
      next = running(runtime) ? player.advance(now) : player.pause(now);
    }
    state = runtime;
    syncAudio();
    if (alignedEdge !== runtime.edgeActive) {
      alignedEdge = runtime.edgeActive;
      layout();
    }
    if (
      runtime.edgeTrigger &&
      runtime.edgeTrigger.revision !== lastEdgeTrigger
    ) {
      lastEdgeTrigger = runtime.edgeTrigger.revision;
      if (edgeEnabled(runtime))
        startEdge(
          runtime.edgeTrigger.edge,
          runtime.edgeTrigger.kind,
          runtime.edgeTrigger.revision,
        );
    }
    if (
      runtime.affectionTrigger &&
      runtime.affectionTrigger.revision !== lastAffectionTrigger
    ) {
      lastAffectionTrigger = runtime.affectionTrigger.revision;
      if (affectionEnabled(runtime) && !runtime.reducedMotion) {
        const kind = runtime.affectionTrigger.kind;
        next = beginAffection(
          kind === "belly" ? "belly" : "kiss",
          kind === "belly" ? null : kind === "kiss-left" ? "left" : "right",
          kind === "kiss-left" ? -48 : kind === "kiss-right" ? 48 : 0,
          now,
        );
      }
    }
    lastTick = now;
    evaluateBehavior(next, now);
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
  root.addEventListener("mousemove", pointerMoved);
  root.addEventListener("mouseleave", pointerLeft);
  root.addEventListener("mousedown", pointerClicked);
  window.addEventListener(
    "pagehide",
    () => {
      if (timer !== undefined) window.clearTimeout(timer);
      audio.release();
      observeCursor(false);
      if (edgeRun)
        void window.petRuntime.returnEdgeHome(edgeRun.revision).catch(() => {});
      void window.petRuntime.pointer(null, state.playRevision).catch(() => {});
      unsubscribe();
    },
    { once: true },
  );
  layout();
  evaluateBehavior(snapshot, performance.now());
  schedule();
}

mountPet().catch((error) =>
  console.error("Could not draw the companion", error),
);
