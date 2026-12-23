import type { NeedsEvent } from "./needs.js";

type Point = { x: number; y: number };
type AnimationState = { clipId: string; completed: readonly string[] };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export class ClickTracker {
  private clicks: number[] = [];
  private blockedUntil = 0;

  canCapture(now: number): boolean {
    return now >= this.blockedUntil;
  }

  record(now: number): {
    clip: string;
    event: NeedsEvent;
    blockedUntil: number;
  } {
    this.clicks = this.clicks.filter((time) => now - time < 3000);
    if (this.canCapture(now)) {
      this.clicks.push(now);
      if (this.clicks.length >= 9) this.blockedUntil = now + 3000;
    }
    const count = this.clicks.length;
    return {
      clip:
        count >= 6
          ? "click_annoyed_01"
          : count >= 3
            ? "emotion_startled"
            : "click_notice",
      event: count >= 3 ? "PET_CLICKED_REPEATEDLY" : "PET_CLICKED",
      blockedUntil: this.blockedUntil,
    };
  }
}

export class HoverInvitation {
  private anchor: Point | null = null;
  private since = 0;
  private next: "kiss" | "belly" = "kiss";
  private cooldownUntil = 0;
  private requiresReentry = false;

  observe(
    now: number,
    point: Point | null,
    eligible: boolean,
  ): "kiss" | "belly" | null {
    if (!point) {
      this.anchor = null;
      this.requiresReentry = false;
      return null;
    }
    if (!eligible || now < this.cooldownUntil || this.requiresReentry) {
      this.anchor = null;
      return null;
    }
    if (!this.anchor || distance(this.anchor, point) > 5) {
      this.anchor = { ...point };
      this.since = now;
      return null;
    }
    if (now - this.since < 1800) return null;
    const invitation = this.next;
    this.next = invitation === "kiss" ? "belly" : "kiss";
    this.cooldownUntil = now + 45000;
    this.requiresReentry = true;
    this.anchor = null;
    return invitation;
  }
}

type KissStep = {
  requestClip: string | null;
  launch: { direction: "left" | "right"; offset: number } | null;
  done: boolean;
  success: boolean;
};

export class KissSequence {
  readonly initialClip = "kiss_notice";
  private clip = this.initialClip;
  private launched = false;
  private arrived: boolean | null = null;
  private finished = false;

  constructor(
    private readonly direction: "left" | "right" | null,
    private readonly offset: number,
  ) {}

  resolveMotion(arrived: boolean): void {
    if (!this.finished && this.arrived === null) this.arrived = arrived;
  }

  step(animation: AnimationState, _now: number): KissStep {
    void _now;
    const result: KissStep = {
      requestClip: null,
      launch: null,
      done: this.finished,
      success: false,
    };
    if (this.finished) return result;
    const request = (clip: string) => {
      this.clip = clip;
      result.requestClip = clip;
    };
    if (
      this.arrived === false &&
      this.clip !== "kiss_recover" &&
      this.clip !== "kiss"
    ) {
      this.finished = true;
      return { ...result, done: true, requestClip: "idle_stand" };
    }
    if (this.clip === "kiss_trot_left" || this.clip === "kiss_trot_right") {
      if (!this.launched && animation.clipId === this.clip && this.direction) {
        this.launched = true;
        result.launch = { direction: this.direction, offset: this.offset };
      }
      if (this.launched && this.arrived) request("kiss_prepare");
      return result;
    }
    if (!animation.completed.includes(this.clip)) return result;
    switch (this.clip) {
      case "kiss_notice":
        request(
          this.direction ? "kiss_trot_" + this.direction : "kiss_prepare",
        );
        break;
      case "kiss_prepare":
        request("kiss");
        break;
      case "kiss":
        request("kiss_recover");
        result.success = true;
        break;
      case "kiss_recover":
        this.finished = true;
        result.done = true;
        break;
    }
    return result;
  }
}

const exposedClips = new Set([
  "belly_wait",
  "belly_rub_light",
  "belly_rub_happy",
  "belly_rub_bliss",
]);

export class BellySequence {
  readonly initialClip = "belly_invite_notice";
  private clip = this.initialClip;
  private observed = false;
  private lastActivity: number;
  private anchor: Point | null = null;
  private strokes = 0;
  private lastStroke = -Infinity;
  private leaving = false;
  private finished = false;

  constructor(now: number) {
    this.lastActivity = now;
  }

  get exposed(): boolean {
    return this.observed && exposedClips.has(this.clip) && !this.leaving;
  }

  move(now: number, point: Point | null): boolean {
    if (!point) {
      this.anchor = null;
      if (exposedClips.has(this.clip) && this.strokes > 0) this.leaving = true;
      return false;
    }
    if (!this.exposed) return false;
    if (!this.anchor) {
      this.anchor = { ...point };
      return false;
    }
    if (now - this.lastStroke < 180 || distance(this.anchor, point) < 6)
      return false;
    this.anchor = { ...point };
    this.lastActivity = now;
    this.lastStroke = now;
    this.strokes += 1;
    return true;
  }

  step(
    animation: AnimationState,
    now: number,
  ): { requestClip: string | null; done: boolean } {
    if (this.finished) return { requestClip: null, done: true };
    const request = (clip: string) => {
      this.clip = clip;
      this.observed = false;
      return { requestClip: clip, done: false };
    };
    if (!this.observed && animation.clipId === this.clip) {
      this.observed = true;
      if (this.clip === "belly_wait") this.lastActivity = now;
    }
    if (animation.completed.includes(this.clip)) {
      switch (this.clip) {
        case "belly_invite_notice":
          return request("belly_roll_side");
        case "belly_roll_side":
          return request("belly_roll_back");
        case "belly_roll_back":
          return request("belly_wait");
        case "belly_overstimulated":
          return request("belly_roll_away");
        case "belly_roll_away":
          this.finished = true;
          return { requestClip: null, done: true };
      }
    }
    if (exposedClips.has(this.clip) && this.observed) {
      if (this.leaving || now - this.lastActivity >= 5000)
        return request("belly_roll_away");
      if (this.strokes >= 15) return request("belly_overstimulated");
      const next =
        this.strokes >= 9
          ? "belly_rub_bliss"
          : this.strokes >= 4
            ? "belly_rub_happy"
            : this.strokes >= 1
              ? "belly_rub_light"
              : "belly_wait";
      if (next !== this.clip) return request(next);
    }
    return { requestClip: null, done: false };
  }
}
