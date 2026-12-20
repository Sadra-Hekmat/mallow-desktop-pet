export function surfaceBounds(area: {
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  const size = Math.min(64 * 3, area.width, area.height);
  return {
    x: area.x + Math.max(0, area.width - size - 24),
    y: area.y + Math.max(0, area.height - size - 24),
    width: size,
    height: size,
  };
}

export function requireVisibility(value: unknown): boolean {
  if (typeof value !== "boolean") throw new TypeError("Expected boolean");
  return value;
}
