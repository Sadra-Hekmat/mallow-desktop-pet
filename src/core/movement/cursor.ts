import { spriteLayout } from "./sprite-layout.js";
import type { Direction } from "./geometry.js";

export type LookDirection = Direction | "up" | "down";
export type CursorCue = {
  look: LookDirection;
  direction: Direction | null;
  offset: number | null;
};

const NEAR_RADIUS = 200;
const MIN_MOVEMENT = 12;
const POINTER_CLEARANCE = 32;
const MAX_HIT_CLEARANCE = 50;
const MAX_POUNCE = 160;
export const CURSOR_SAMPLE_MS = 400;

// Match the integer scale and centered cell used by the renderer.
export function spritePivot(size: { width: number; height: number }): {
  x: number;
  y: number;
} {
  const { scale, x, y } = spriteLayout(size);
  return { x: x + 32 * scale, y: y + 59 * scale };
}

export function selectCursorCue(
  relative: { x: number; y: number },
  range: { minOffset: number; maxOffset: number },
  sameDisplay: boolean,
): CursorCue | null {
  const { x, y } = relative;
  if (
    !sameDisplay ||
    ![x, y, range.minOffset, range.maxOffset].every(Number.isFinite) ||
    range.minOffset > 0 ||
    range.maxOffset < 0 ||
    Math.hypot(x, y) > NEAR_RADIUS ||
    Math.hypot(x, y) < 3
  ) {
    return null;
  }

  const direction = x < 0 ? "left" : "right";
  const look = Math.abs(y) > Math.abs(x) ? (y < 0 ? "up" : "down") : direction;
  const available = direction === "left" ? -range.minOffset : range.maxOffset;
  const distance = Math.min(
    MAX_POUNCE,
    available,
    Math.abs(x) - POINTER_CLEARANCE,
  );
  if (
    look !== direction ||
    distance < MIN_MOVEMENT ||
    Math.abs(x) - distance > MAX_HIT_CLEARANCE
  ) {
    return { look, direction: null, offset: null };
  }
  return {
    look,
    direction,
    offset: direction === "left" ? -distance : distance,
  };
}

export function selectPounce(
  cue: CursorCue,
  intentionalMiss: boolean,
): { direction: Direction; offset: number; result: "hit" | "miss" } | null {
  if (
    cue.direction === null ||
    cue.offset === null ||
    !Number.isFinite(cue.offset) ||
    Math.abs(cue.offset) < MIN_MOVEMENT ||
    Math.abs(cue.offset) > MAX_POUNCE ||
    cue.offset < 0 !== (cue.direction === "left")
  ) {
    return null;
  }

  return {
    direction: cue.direction,
    offset: intentionalMiss ? cue.offset * 0.6 : cue.offset,
    result: intentionalMiss ? "miss" : "hit",
  };
}

export function cursorSamplingAllowed(flags: {
  visible: boolean;
  suspended: boolean;
  preview: boolean;
  cursorPlay: boolean;
  focusMode: boolean;
  idleSeconds: number;
}): boolean {
  return (
    flags.visible &&
    !flags.suspended &&
    !flags.preview &&
    flags.cursorPlay &&
    !flags.focusMode &&
    Number.isFinite(flags.idleSeconds) &&
    flags.idleSeconds >= 3
  );
}
