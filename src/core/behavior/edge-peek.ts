import type { Edge } from "../movement/edges.js";

type AnimationState = { clipId: string; completed: readonly string[] };
type EdgeStep = {
  requestClip: string | null;
  returnHome: boolean;
  done: boolean;
  hidden: boolean;
  nextDeadlineMs: number | null;
};

type Stage =
  | "hide"
  | "peek"
  | "hold"
  | "retreat"
  | "hidden"
  | "spawn"
  | "return"
  | "corner"
  | "done";

export class EdgeSequence {
  readonly initialClip: string;
  private stage: Stage;
  private deadline: number | null = null;
  private arrived: boolean | null = null;

  constructor(
    private readonly edge: Edge,
    kind: "peek" | "spawn",
    private readonly corner: "left" | "right" | null,
  ) {
    this.stage = kind === "spawn" ? "spawn" : "hide";
    this.initialClip = this.clip(this.stage);
  }

  private clip(action: string): string {
    return "edge_" + action + "_" + this.edge;
  }

  resolveHome(arrived: boolean): void {
    if (this.stage === "return" && this.arrived === null)
      this.arrived = arrived;
  }

  cancel(): void {
    this.arrived = false;
    this.stage = "return";
    this.deadline = null;
  }

  step(animation: AnimationState, now: number): EdgeStep {
    let requestClip: string | null = null;
    let returnHome = false;
    const complete = (action: string) =>
      animation.completed.includes(this.clip(action));
    if (this.stage === "hide" && complete("hide")) {
      this.stage = "peek";
      requestClip = this.clip("peek");
    } else if (this.stage === "peek" && complete("peek")) {
      this.stage = "hold";
      this.deadline = now + 1200;
    } else if (this.stage === "hold" && now >= this.deadline!) {
      this.stage = "retreat";
      this.deadline = null;
      requestClip = this.clip("retreat");
    } else if (this.stage === "retreat" && complete("retreat")) {
      this.stage = "hidden";
      this.deadline = now + 250;
    } else if (this.stage === "hidden" && now >= this.deadline!) {
      this.stage = "spawn";
      this.deadline = null;
      requestClip = this.clip("spawn");
    } else if (this.stage === "spawn" && complete("spawn")) {
      this.stage = "return";
      returnHome = true;
    } else if (this.stage === "return" && this.arrived !== null) {
      if (this.arrived && this.corner) {
        this.stage = "corner";
        this.deadline = now + 1600;
        requestClip = "edge_sit_" + this.corner + "_corner";
      } else {
        this.stage = "done";
        requestClip = "idle_stand";
      }
    } else if (this.stage === "corner" && now >= this.deadline!) {
      this.stage = "done";
      this.deadline = null;
      requestClip = "idle_sit";
    }
    return {
      requestClip,
      returnHome,
      done: this.stage === "done",
      hidden: this.stage === "hidden",
      nextDeadlineMs: this.deadline,
    };
  }
}
