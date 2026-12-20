export type ClipDefinition = {
  id: string;
  loop: boolean;
  frames: { id: string; durationMs: number }[];
  safeAfter: number[];
  next: string | null;
};

export type AnimationSnapshot = {
  clipId: string;
  frameId: string;
  frameIndex: number;
  completed: string[];
  nextChangeMs: number | null;
  paused: boolean;
};

type RegisteredClip = ClipDefinition & { durationMs: number };

function registerClips(clips: ClipDefinition[]): Map<string, RegisteredClip> {
  const registry = new Map<string, RegisteredClip>();
  for (const clip of clips) {
    if (
      !clip.id ||
      typeof clip.id !== "string" ||
      registry.has(clip.id) ||
      typeof clip.loop !== "boolean" ||
      !Array.isArray(clip.frames) ||
      !clip.frames.length ||
      !Array.isArray(clip.safeAfter) ||
      (clip.next !== null && typeof clip.next !== "string") ||
      (clip.loop && clip.next !== null)
    ) {
      throw new Error(`Invalid clip: ${clip.id}`);
    }
    let durationMs = 0;
    for (const frame of clip.frames) {
      if (
        typeof frame.id !== "string" ||
        !frame.id ||
        !Number.isInteger(frame.durationMs) ||
        frame.durationMs < 16 ||
        frame.durationMs > 5000
      ) {
        throw new Error(`Invalid frame in clip: ${clip.id}`);
      }
      durationMs += frame.durationMs;
    }
    if (
      durationMs > 15000 ||
      (clip.loop && clip.safeAfter.length === 0) ||
      new Set(clip.safeAfter).size !== clip.safeAfter.length ||
      clip.safeAfter.some(
        (index) =>
          !Number.isInteger(index) || index < 0 || index >= clip.frames.length,
      )
    ) {
      throw new Error(`Invalid timing or safe boundary in clip: ${clip.id}`);
    }
    registry.set(clip.id, {
      ...clip,
      frames: clip.frames.map((frame) => ({ ...frame })),
      safeAfter: [...clip.safeAfter],
      durationMs,
    });
  }
  for (const clip of registry.values()) {
    const path = new Set([clip.id]);
    let next = clip.next;
    while (next !== null) {
      if (path.has(next))
        throw new Error(`Cyclic next chain for clip: ${clip.id}`);
      const target = registry.get(next);
      if (!target) throw new Error(`Unknown clip: ${next}`);
      path.add(next);
      next = target.next;
    }
  }
  return registry;
}

export class AnimationPlayer {
  private readonly registry: Map<string, RegisteredClip>;
  private clip: RegisteredClip;
  private frameIndex = 0;
  private remainingMs: number;
  private pending: RegisteredClip | null = null;
  private held = false;
  private paused = false;
  private atSafeBoundary = false;
  private nowMs: number;

  constructor(clips: ClipDefinition[], initialId: string, nowMs: number) {
    if (!Number.isFinite(nowMs)) throw new RangeError("Invalid clock time");
    this.registry = registerClips(clips);
    this.clip = this.getClip(initialId);
    this.remainingMs = this.clip.frames[0].durationMs;
    this.nowMs = nowMs;
  }

  private getClip(id: string): RegisteredClip {
    const clip = this.registry.get(id);
    if (!clip) throw new Error(`Unknown clip: ${id}`);
    return clip;
  }

  private start(clip: RegisteredClip): void {
    this.clip = clip;
    this.frameIndex = 0;
    this.remainingMs = clip.frames[0].durationMs;
    this.held = false;
    this.atSafeBoundary = false;
  }

  private snapshot(completed: string[]): AnimationSnapshot {
    return {
      clipId: this.clip.id,
      frameId: this.clip.frames[this.frameIndex].id,
      frameIndex: this.frameIndex,
      completed,
      nextChangeMs:
        this.held || this.paused ? null : this.nowMs + this.remainingMs,
      paused: this.paused,
    };
  }

  advance(nowMs: number): AnimationSnapshot {
    let elapsed = nowMs - this.nowMs;
    if (!Number.isFinite(nowMs) || !Number.isFinite(elapsed) || elapsed < 0) {
      throw new RangeError("Clock time must increase monotonically");
    }
    this.nowMs = nowMs;
    const completed: string[] = [];
    if (this.paused || this.held) return this.snapshot(completed);
    if (elapsed > 0) this.atSafeBoundary = false;

    while (elapsed >= this.remainingMs) {
      // A looping clip with no reachable request can skip complete revolutions.
      if (
        this.clip.loop &&
        !this.pending &&
        this.frameIndex === 0 &&
        this.remainingMs === this.clip.frames[0].durationMs &&
        elapsed >= this.clip.durationMs
      ) {
        elapsed %= this.clip.durationMs;
        this.atSafeBoundary =
          elapsed === 0 &&
          this.clip.safeAfter.includes(this.clip.frames.length - 1);
        if (elapsed < this.remainingMs) break;
      }
      elapsed -= this.remainingMs;
      const safe = this.clip.safeAfter.includes(this.frameIndex);
      const finished = this.frameIndex === this.clip.frames.length - 1;
      if (finished && !this.clip.loop) completed.push(this.clip.id);

      if (
        this.pending &&
        (safe || (finished && !this.clip.loop && this.clip.next === null))
      ) {
        const requested = this.pending;
        this.pending = null;
        this.start(requested);
        this.atSafeBoundary = safe && elapsed === 0;
      } else if (finished && !this.clip.loop) {
        if (this.clip.next !== null) {
          this.start(this.getClip(this.clip.next));
          this.atSafeBoundary = safe && elapsed === 0;
        } else {
          this.held = true;
          return this.snapshot(completed);
        }
      } else {
        this.frameIndex = (this.frameIndex + 1) % this.clip.frames.length;
        this.remainingMs = this.clip.frames[this.frameIndex].durationMs;
        this.atSafeBoundary = safe && elapsed === 0;
      }
    }

    this.remainingMs -= elapsed;
    return this.snapshot(completed);
  }

  request(clipId: string, nowMs: number): AnimationSnapshot {
    const clip = this.getClip(clipId);
    const { completed } = this.advance(nowMs);
    if (this.held || this.atSafeBoundary) {
      this.pending = null;
      this.start(clip);
    } else {
      this.pending = clip;
    }
    return this.snapshot(completed);
  }

  cancelPending(): void {
    this.pending = null;
  }

  // A system suspend can prevent the renderer from observing the pause event.
  // Resume from the existing frame without processing elapsed wall-clock time.
  rebaseClock(nowMs: number): AnimationSnapshot {
    if (!Number.isFinite(nowMs) || nowMs < this.nowMs) {
      throw new RangeError("Clock time must increase monotonically");
    }
    this.nowMs = nowMs;
    return this.snapshot([]);
  }

  pause(nowMs: number): AnimationSnapshot {
    const { completed } = this.advance(nowMs);
    this.paused = true;
    return this.snapshot(completed);
  }

  resume(nowMs: number): AnimationSnapshot {
    const { completed } = this.advance(nowMs);
    this.paused = false;
    return this.snapshot(completed);
  }
}
