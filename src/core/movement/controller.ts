import { clampX, type Direction, type MovementRange } from "./geometry.js";

const MAX_STEP_MS = 250;

export class MotionController {
  private x: number;
  private target: number;
  private lastMs: number;
  private done = false;
  readonly animationId: string;

  constructor(
    startX: number,
    targetX: number,
    readonly direction: Direction,
    nowMs: number,
    range: MovementRange,
    readonly speed = 40,
  ) {
    if (!Number.isFinite(nowMs) || !Number.isFinite(speed) || speed <= 0) {
      throw new RangeError("Invalid motion timing");
    }
    this.x = clampX(startX, range);
    this.target = clampX(targetX, range);
    if (
      (direction === "left" && this.target > this.x) ||
      (direction === "right" && this.target < this.x)
    ) {
      throw new RangeError("Target contradicts direction");
    }
    this.animationId = direction === "left" ? "walk_left" : "walk_right";
    this.lastMs = nowMs;
    this.done = this.x === this.target;
  }

  step(
    nowMs: number,
    range: MovementRange,
  ): { x: number; y: number; done: boolean } {
    if (!Number.isFinite(nowMs)) throw new RangeError("Invalid clock time");
    const elapsedMs = Math.min(MAX_STEP_MS, Math.max(0, nowMs - this.lastMs));
    this.lastMs = Math.max(this.lastMs, nowMs);
    this.x = clampX(this.x, range);
    this.target = clampX(this.target, range);
    if (!this.done) {
      const remaining = this.target - this.x;
      const distance = (this.speed * elapsedMs) / 1000;
      this.x =
        Math.abs(remaining) <= distance
          ? this.target
          : this.x + Math.sign(remaining) * distance;
      this.done = this.x === this.target;
    }
    return { x: this.x, y: range.y, done: this.done };
  }

  cancel(): void {
    this.done = true;
  }
}
