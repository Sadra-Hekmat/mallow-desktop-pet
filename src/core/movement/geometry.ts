export type Direction = "left" | "right";
export type WorkArea = { x: number; y: number; width: number; height: number };
export type MovementRange = { minX: number; maxX: number; y: number };

export function movementRange(
  area: WorkArea,
  size: { width: number; height: number },
  margin = 24,
): MovementRange {
  if (
    ![
      area.x,
      area.y,
      area.width,
      area.height,
      size.width,
      size.height,
      margin,
    ].every(Number.isFinite) ||
    Math.min(area.width, area.height, size.width, size.height, margin) < 0
  ) {
    throw new RangeError("Invalid movement geometry");
  }

  const spareX = Math.max(0, area.width - size.width);
  const spareY = Math.max(0, area.height - size.height);
  const insetX = Math.min(margin, spareX / 2);
  return {
    minX: area.x + insetX,
    maxX: area.x + spareX - insetX,
    y: area.y + spareY - Math.min(margin, spareY),
  };
}

export function clampX(x: number, range: MovementRange): number {
  if (
    ![x, range.minX, range.maxX, range.y].every(Number.isFinite) ||
    range.minX > range.maxX
  ) {
    throw new RangeError("Invalid movement position or range");
  }
  return Math.min(range.maxX, Math.max(range.minX, x));
}
