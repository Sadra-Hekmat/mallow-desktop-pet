export type Corner = "bottom-left" | "bottom-right";
export type CompanionState = {
  corner: Corner;
  visible: boolean;
  outline: boolean;
  mood: string;
  activity: string;
};

export function surfaceBounds(
  area: { x: number; y: number; width: number; height: number },
  corner: Corner = "bottom-right",
) {
  const size = Math.min(64 * 3, area.width, area.height);
  const x =
    corner === "bottom-left"
      ? area.x + Math.min(24, Math.max(0, area.width - size))
      : area.x + Math.max(0, area.width - size - 24);
  return {
    x,
    y: area.y + Math.max(0, area.height - size - 24),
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
