import {
  applyNeedsEvent,
  decodeNeeds,
  defaultNeeds,
  selectMood,
  updateNeeds,
  type MoodState,
  type NeedsEvent,
  type PetNeeds,
} from "./needs.js";

import type { CursorCue } from "../movement/cursor.js";

import {
  peekCooldown,
  type Edge,
  type PeekFrequency,
} from "../movement/edges.js";

export type PrimaryState =
  | "standing"
  | "seated"
  | "transition"
  | "sleeping"
  | "waking"
  | "affection"
  | "peeking"
  | "playing"
  | "walking"
  | "hidden";
export type WalkDirection = "left" | "right";
export type MovementState = {
  available: readonly WalkDirection[];
  active: boolean;
};
export type BehaviorSnapshot = {
  primary: PrimaryState;
  needs: PetNeeds;
  mood: MoodState["mood"];
  requestClip: string | null;
  requestWalk: WalkDirection | null;
  requestPlay: boolean;
  requestEdge: Edge | null;
  canObserveCursor: boolean;
  nextEvaluationMs: number | null;
};
type AnimationState = { clipId: string; completed: readonly string[] };

const standingActions = [
  { clip: "idle_blink", cooldown: 15_000 },
  { clip: "idle_ear_twitch_left", cooldown: 20_000 },
  { clip: "idle_ear_twitch_right", cooldown: 20_000 },
  { clip: "idle_tail_flick", cooldown: 20_000 },
  { clip: "idle_clover_sway", cooldown: 25_000 },
  { clip: "idle_look_around", cooldown: 25_000 },
  { clip: "stand_to_sit", cooldown: 30_000 },
];
const standingIdle = new Set(["idle_stand", "idle_breathe"]);
const transitions = new Set([
  "stand_to_sit",
  "sit_to_stand",
  "sleepy_yawn",
  "sleep_prepare",
  "sleep_curl",
]);
function primaryFor(clip: string): PrimaryState {
  if (clip === "idle_sit") return "seated";
  if (clip === "sleep_breathe") return "sleeping";
  if (clip === "wake_gentle" || clip === "wake_startled") return "waking";
  if (transitions.has(clip)) return "transition";
  return "standing";
}

export class BehaviorScheduler {
  private needs: PetNeeds;
  private mood: MoodState;
  private seed: number;
  private nowMs: number;
  private nextEvaluationMs: number;
  private remainingTickMs = 1000;
  private paused = false;
  private clip: string | null = null;
  private pending: string | null = null;
  private cooldowns = new Map<string, number>();
  private restUntilMs: number;
  private napElapsedMs = 0;
  private napDurationMs = 40_000;
  private returningFromNap = false;
  private cursorNearby = false;
  private movementActive = false;
  private walkCooldownUntilMs = 0;
  private playActive = false;
  private edgeActive = false;
  private edgeCooldownUntilMs = 0;
  private edgeFrequency: PeekFrequency = "off";
  private affectionActive = false;
  private playCooldownUntilMs = 0;

  constructor(seed: number, nowMs: number, initialNeeds?: PetNeeds) {
    if (!Number.isFinite(nowMs)) throw new RangeError("Invalid clock time");
    this.seed = seed >>> 0;
    this.nowMs = nowMs;
    this.nextEvaluationMs = nowMs + 1000;
    this.restUntilMs = nowMs + 5000;
    this.needs = decodeNeeds(initialNeeds) ?? defaultNeeds();
    this.mood = selectMood(
      this.needs,
      { mood: "content", sinceMs: nowMs - 5000 },
      nowMs,
    );
  }

  private random(): number {
    // Mulberry32: stable unsigned 32-bit seeded choices, including seed zero.
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let value = this.seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  private elapsed(nowMs: number): number {
    if (!Number.isFinite(nowMs) || nowMs < this.nowMs) {
      throw new RangeError("Clock time must increase monotonically");
    }
    // A delayed callback can recover up to five seconds; never replay an arbitrary backlog.
    const delta = Math.min(nowMs - this.nowMs, 5000);
    this.nowMs = nowMs;
    return delta;
  }

  setPaused(paused: boolean, nowMs: number): void {
    this.elapsed(nowMs);
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused && this.playActive) {
      this.cursorNearby = false;
      this.playActive = false;
      this.playCooldownUntilMs = nowMs + 60_000;
    }
    if (paused && this.affectionActive) {
      this.affectionActive = false;
      this.cursorNearby = false;
    }
    this.pending = null;
    if (!paused) {
      this.nextEvaluationMs = nowMs + 1000;
      this.restUntilMs = nowMs + 5000;
    }
  }

  // Future interactions may feed typed events and cursor proximity without polling from the core.
  event(event: NeedsEvent, cursorNearby = this.cursorNearby): void {
    this.cursorNearby = cursorNearby;
    if (!this.paused) this.needs = applyNeedsEvent(this.needs, event);
  }

  private observeClip(clip: string): void {
    const previous = this.clip;
    if (clip === previous) return;
    this.clip = clip;
    if (standingIdle.has(clip)) {
      this.returningFromNap = false;
      this.restUntilMs = this.nowMs + 5000 + this.random() * 4000;
    } else if (clip === "idle_sit") {
      this.returningFromNap =
        previous === "wake_gentle" ||
        previous === "wake_startled" ||
        this.returningFromNap;
      this.restUntilMs = this.nowMs + 7000 + this.random() * 5000;
    } else if (clip === "sleep_breathe") {
      this.napElapsedMs = 0;
      this.napDurationMs = 36_000 + this.random() * 8000;
    }
  }

  private request(clip: string, cooldown = 0): string {
    this.pending = clip;
    this.cooldowns.set(clip, this.nowMs + cooldown);
    return clip;
  }

  private choose(clip: string): string | null {
    if (this.pending || this.nowMs < this.restUntilMs) return null;
    // Posture and sleep transitions finish through the player's manifest chains.
    if (transitions.has(clip) || primaryFor(clip) === "waking") return null;
    if (clip === "sleep_breathe") {
      if (this.napElapsedMs >= this.napDurationMs) {
        this.returningFromNap = true;
        return this.request("wake_gentle");
      }
      return null;
    }
    if (clip === "idle_sit") {
      if (!this.returningFromNap && this.needs.sleepiness > 75)
        return this.request("sleepy_yawn");
      return this.request("sit_to_stand");
    }
    if (standingIdle.has(clip)) {
      if (this.needs.sleepiness > 75)
        return this.request("stand_to_sit", 30_000);
      const choices = standingActions.filter(
        (action) => (this.cooldowns.get(action.clip) ?? 0) <= this.nowMs,
      );
      if (choices.length === 0) return null;
      const action = choices[Math.floor(this.random() * choices.length)];
      return this.request(action.clip, action.cooldown);
    }
    if (standingActions.some((action) => action.clip === clip)) return null;
    // Debug playback may leave the renderer holding a side pose or movement loop.
    return this.request("idle_stand");
  }

  step(
    nowMs: number,
    animation: AnimationState,
    movement?: MovementState,
    play?: { cue: CursorCue | null; active: boolean },
    affectionActive = false,
    edge?: {
      available: readonly Edge[];
      active: boolean;
      frequency: PeekFrequency;
    },
  ): BehaviorSnapshot {
    const delta = this.elapsed(nowMs);
    let requestClip: string | null = null;
    let requestWalk: WalkDirection | null = null;
    let requestPlay = false;
    let requestEdge: Edge | null = null;
    if (!this.paused) {
      const frequency = edge?.frequency ?? "off";
      if (
        frequency !== this.edgeFrequency ||
        (this.edgeActive && !edge?.active)
      ) {
        this.edgeCooldownUntilMs =
          nowMs + (frequency === "off" ? 0 : peekCooldown(frequency));
        this.edgeFrequency = frequency;
      }
      if (this.edgeActive && !edge?.active) {
        this.pending = null;
        this.restUntilMs = nowMs + 5000;
        this.cursorNearby = false;
      }
      this.edgeActive = edge?.active ?? false;
      if (this.edgeActive) {
        this.pending = null;
        this.cursorNearby = false;
      }
      if (affectionActive) this.pending = null;
      if (this.affectionActive && !affectionActive) {
        this.restUntilMs = nowMs + 5000;
        this.cursorNearby = false;
      }
      this.affectionActive = affectionActive;
      if (this.playActive && !play?.active) {
        this.restUntilMs = nowMs + 5000;
        this.playCooldownUntilMs = nowMs + 60_000;
        this.cursorNearby = false;
      }
      this.playActive = play?.active ?? false;
      if (this.movementActive && !movement?.active) {
        this.restUntilMs = nowMs + 5000;
        this.walkCooldownUntilMs = nowMs + 60_000;
      }
      this.movementActive = movement?.active ?? false;
      const previousClip = this.clip;
      const previousPending = this.pending;
      const wasSleeping = previousClip === "sleep_breathe";
      this.observeClip(animation.clipId);
      if (
        this.pending &&
        (this.pending === animation.clipId ||
          animation.completed.includes(this.pending))
      ) {
        if (
          standingIdle.has(animation.clipId) &&
          previousClip === animation.clipId
        ) {
          this.restUntilMs = nowMs + 5000 + this.random() * 4000;
        }
        this.pending = null;
      }
      if (wasSleeping) this.napElapsedMs += delta;
      this.remainingTickMs -= delta;
      while (this.remainingTickMs <= 0) {
        this.needs = updateNeeds(this.needs, 1000, wasSleeping);
        this.remainingTickMs += 1000;
      }
      // A completion can arrive before the intermediate action was observed.
      // Check the previous clip or pending request so it is consumed only once.
      if (
        animation.completed.includes("idle_look_around") &&
        (previousClip === "idle_look_around" ||
          previousPending === "idle_look_around") &&
        animation.clipId !== "idle_look_around"
      ) {
        this.needs = applyNeedsEvent(this.needs, "LOOK_COMPLETED");
      }
      this.mood = selectMood(this.needs, this.mood, nowMs, this.cursorNearby);
      if (nowMs >= this.nextEvaluationMs) {
        this.nextEvaluationMs = nowMs + 1000;
        if (
          !this.edgeActive &&
          !this.affectionActive &&
          !this.movementActive &&
          !this.playActive
        ) {
          if (
            play?.cue &&
            standingIdle.has(animation.clipId) &&
            !this.pending &&
            nowMs >= this.restUntilMs &&
            nowMs >= this.playCooldownUntilMs &&
            this.needs.sleepiness <= 75
          ) {
            requestPlay = true;
            this.playActive = true;
            this.playCooldownUntilMs = nowMs + 60_000;
            this.event("CURSOR_MOVED_NEARBY", true);
          } else if (
            edge?.available.length &&
            frequency !== "off" &&
            standingIdle.has(animation.clipId) &&
            !this.pending &&
            nowMs >= this.restUntilMs &&
            nowMs >= this.edgeCooldownUntilMs &&
            this.needs.sleepiness <= 75 &&
            this.random() < 0.12
          ) {
            requestEdge =
              edge.available[Math.floor(this.random() * edge.available.length)];
            this.edgeActive = true;
            this.edgeCooldownUntilMs = nowMs + peekCooldown(frequency);
          } else if (
            movement?.available.length &&
            standingIdle.has(animation.clipId) &&
            !this.pending &&
            nowMs >= this.restUntilMs &&
            nowMs >= this.walkCooldownUntilMs &&
            this.needs.sleepiness <= 75 &&
            this.random() < 0.12
          ) {
            requestWalk =
              movement.available[
                Math.floor(this.random() * movement.available.length)
              ];
            this.walkCooldownUntilMs = nowMs + 60_000;
            this.restUntilMs = nowMs + 5000;
          } else {
            requestClip = this.choose(animation.clipId);
          }
        }
      }
    }
    return {
      primary: this.paused
        ? "hidden"
        : this.edgeActive
          ? "peeking"
          : this.affectionActive
            ? "affection"
            : this.movementActive
              ? animation.clipId.startsWith("walk_")
                ? "walking"
                : "transition"
              : this.playActive
                ? "playing"
                : primaryFor(animation.clipId),
      needs: { ...this.needs },
      mood: this.mood.mood,
      requestClip,
      requestWalk,
      requestPlay,
      requestEdge,
      canObserveCursor:
        !this.paused &&
        !this.edgeActive &&
        !this.affectionActive &&
        !this.movementActive &&
        !this.playActive &&
        standingIdle.has(animation.clipId) &&
        !this.pending &&
        nowMs >= this.playCooldownUntilMs &&
        this.needs.sleepiness <= 75,
      nextEvaluationMs: this.paused ? null : this.nextEvaluationMs,
    };
  }
}
