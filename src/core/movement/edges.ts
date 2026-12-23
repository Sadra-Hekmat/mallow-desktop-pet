import {
  spriteLayout,
  SPRITE_CELL_SIZE,
  type PetScale,
} from "./sprite-layout.js";
import {
  clampX,
  movementRange,
  type Direction,
  type WorkArea,
} from "./geometry.js";

export type Edge = "left" | "right" | "bottom";
export type PeekFrequency = "off" | "occasional" | "frequent";
export type Rect = { x: number; y: number; width: number; height: number };

const CORNER_DISTANCE = 48;

export function edgePlacement(
  area: WorkArea,
  current: Rect,
  edge: Edge,
  scale: PetScale = 3,
): { edgeBounds: Rect; recoveryBounds: Rect; corner: Direction | null } | null {
  // Round the usable area inward so the native integer bounds cannot overlap a dock.
  const x = Math.ceil(area.x);
  const y = Math.ceil(area.y);
  const width = Math.floor(area.x + area.width) - x;
  const height = Math.floor(area.y + area.height) - y;
  const size = Math.min(SPRITE_CELL_SIZE * scale, width, height);
  if (!Number.isFinite(size) || size < 64 || !Number.isFinite(current.x)) {
    return null;
  }

  const dimensions = { width: size, height: size };
  const range = movementRange({ x, y, width, height }, dimensions);
  const recoveryX = Math.round(
    edge === "left"
      ? range.minX
      : edge === "right"
        ? range.maxX
        : clampX(current.x, range),
  );
  const recoveryY = Math.round(range.y);
  const leftDistance = Math.abs(recoveryX - range.minX);
  const rightDistance = Math.abs(recoveryX - range.maxX);
  const corner =
    edge !== "bottom"
      ? edge
      : Math.min(leftDistance, rightDistance) <= CORNER_DISTANCE
        ? leftDistance <= rightDistance
          ? "left"
          : "right"
        : null;

  return {
    edgeBounds: {
      x:
        edge === "left"
          ? x
          : edge === "right"
            ? x + width - size
            : Math.round(Math.max(x, Math.min(x + width - size, current.x))),
      y: edge === "bottom" ? y + height - size : recoveryY,
      ...dimensions,
    },
    recoveryBounds: { x: recoveryX, y: recoveryY, ...dimensions },
    corner,
  };
}

export function availableEdges(
  area: WorkArea,
  current: Rect,
  scale: PetScale = 3,
): Edge[] {
  const edges: Edge[] = [];
  if (edgePlacement(area, current, "bottom", scale)) edges.push("bottom");
  for (const edge of ["left", "right"] as const) {
    const placement = edgePlacement(area, current, edge, scale);
    if (
      placement &&
      Math.abs(current.x - placement.recoveryBounds.x) <= CORNER_DISTANCE
    ) {
      edges.push(edge);
    }
  }
  return edges;
}

export function edgeSpriteOffset(
  size: { width: number; height: number },
  edge: Edge | null,
): { x: number; y: number } {
  const { scale } = spriteLayout(size);
  const spareX = size.width - SPRITE_CELL_SIZE * scale;
  const spareY = size.height - SPRITE_CELL_SIZE * scale;
  return {
    x:
      edge === "left"
        ? -Math.floor(spareX / 2)
        : edge === "right"
          ? Math.ceil(spareX / 2)
          : 0,
    y: edge === "bottom" ? Math.ceil(spareY / 2) : 0,
  };
}

export function peekCooldown(frequency: PeekFrequency): number {
  switch (frequency) {
    case "off":
      return Infinity;
    case "occasional":
      return 120_000;
    case "frequent":
      return 60_000;
  }
}
