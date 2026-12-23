import {
  SPRITE_CELL_SIZE,
  type PetScale,
} from "../core/movement/sprite-layout";
import { movementRange } from "../core/movement/geometry";

import type { UserSettings } from "../core/settings";

export type Corner = "bottom-left" | "bottom-right";
export type CompanionState = UserSettings & {
  outline: boolean;
  mood: string;
  activity: string;
  displays: { id: number; label: string }[];
  loginSupported: boolean;
  focusShortcut: string | null;
};

export function surfaceBounds(
  area: { x: number; y: number; width: number; height: number },
  corner: Corner = "bottom-right",
  scale: PetScale = 3,
) {
  const size = Math.min(SPRITE_CELL_SIZE * scale, area.width, area.height);
  const range = movementRange(area, { width: size, height: size });
  return {
    x: Math.round(corner === "bottom-left" ? range.minX : range.maxX),
    y: Math.round(range.y),
    width: size,
    height: size,
  };
}

export function requireVisibility(value: unknown): boolean {
  if (typeof value !== "boolean") throw new TypeError("Expected boolean");
  return value;
}

export function requireCorner(value: unknown): Corner {
  if (value !== "bottom-left" && value !== "bottom-right")
    throw new TypeError("Invalid corner");
  return value;
}
