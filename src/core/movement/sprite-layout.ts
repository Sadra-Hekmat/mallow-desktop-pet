export type PetScale = 2 | 3 | 4;

export const SPRITE_CELL_SIZE = 64;

// Keep rendering, cursor anchors, and native hit regions on the same integer grid.
export function spriteLayout(size: { width: number; height: number }) {
  const scale = Math.max(
    1,
    Math.min(
      4,
      Math.floor(Math.min(size.width, size.height) / SPRITE_CELL_SIZE),
    ),
  );
  const cellSize = SPRITE_CELL_SIZE * scale;
  return {
    scale,
    x: Math.floor((size.width - cellSize) / 2),
    y: Math.floor((size.height - cellSize) / 2),
  };
}
