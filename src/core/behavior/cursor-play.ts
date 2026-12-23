import type { CursorCue } from "../movement/cursor.js";

type AnimationState = { clipId: string; completed: readonly string[] };
type MotionResult = "hit" | "miss" | "cancelled";
type PlayStep = {
  requestClip: string | null;
  launch: { direction: "left" | "right"; intentionalMiss: boolean } | null;
  done: boolean;
  success: boolean;
};

export class CursorPlaySequence {
  readonly initialClip = "cursor_notice";
  private clip = this.initialClip;
  private readonly anticipation: string[];
  private launched = false;
  private pounceCompleted = false;
  private motionResult: MotionResult | null = null;
  private finished = false;

  constructor(
    private readonly cue: CursorCue,
    private readonly intentionalMiss: boolean,
    private readonly pounceEnabled = true,
  ) {
    this.anticipation = [this.initialClip, "cursor_track_" + cue.look];
    if (cue.direction && pounceEnabled) {
      this.anticipation.push("hunt_focus", "hunt_crouch", "hunt_wiggle");
    }
  }

  get needsCue(): boolean {
    return !this.finished && this.anticipation.includes(this.clip);
  }

  resolveMotion(result: MotionResult): void {
    if (this.launched && !this.finished && this.motionResult === null) {
      this.motionResult = result;
    }
  }

  step(animation: AnimationState, cue: CursorCue | null): PlayStep {
    const result: PlayStep = {
      requestClip: null,
      launch: null,
      done: this.finished,
      success: false,
    };
    if (this.finished) return result;
    const finish = (requestIdle: boolean): PlayStep => {
      this.finished = true;
      return {
        ...result,
        done: true,
        requestClip: requestIdle ? "idle_stand" : null,
      };
    };
    if (this.needsCue) {
      if (
        !cue ||
        cue.direction !== this.cue.direction ||
        cue.look !== this.cue.look ||
        (cue.direction !== null && cue.offset === null)
      ) {
        return finish(true);
      }
      if (!animation.completed.includes(this.clip)) return result;
      const next = this.anticipation[this.anticipation.indexOf(this.clip) + 1];
      if (!next && (!this.cue.direction || !this.pounceEnabled))
        return finish(true);
      this.clip = next ?? "pounce_" + this.cue.direction;
      result.requestClip = this.clip;
      return result;
    }
    if (this.motionResult === "cancelled") return finish(true);
    if (this.clip === "pounce_left" || this.clip === "pounce_right") {
      if (
        !this.launched &&
        (animation.clipId === this.clip ||
          animation.completed.includes(this.clip))
      ) {
        this.launched = true;
        result.launch = {
          direction: this.cue.direction!,
          intentionalMiss: this.intentionalMiss,
        };
      }
      if (animation.completed.includes(this.clip)) this.pounceCompleted = true;
      if (this.pounceCompleted && this.motionResult) {
        this.clip =
          this.motionResult === "hit"
            ? "pounce_land_success"
            : "pounce_land_miss";
        result.requestClip = this.clip;
        result.success = this.motionResult === "hit";
      }
      return result;
    }
    if (animation.completed.includes(this.clip)) return finish(false);
    return result;
  }
}
