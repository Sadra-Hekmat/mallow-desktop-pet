import { spriteLayout } from "../movement/sprite-layout.js";
export type HitMode = "none" | "body" | "belly";
export type HitMasks = {
  version: 1;
  masks: Record<string, string>;
  clips: Record<string, string[]>;
};
export const bodyHitClips = new Set([
  "idle_stand",
  "idle_breathe",
  "idle_sit",
  "idle_blink",
  "idle_ear_twitch_left",
  "idle_ear_twitch_right",
  "idle_tail_flick",
  "idle_clover_sway",
  "idle_look_around",
  "sleep_breathe",
  "click_notice",
  "click_happy",
  "emotion_startled",
  "click_annoyed_01",
]);
export const bellyHitClips = new Set([
  "belly_wait",
  "belly_rub_light",
  "belly_rub_happy",
  "belly_rub_bliss",
]);
type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Rect = Point & Size;

export function cellPoint(local: Point, size: Size): Point | null {
  if (
    !Number.isFinite(local.x) ||
    !Number.isFinite(local.y) ||
    local.x < 0 ||
    local.y < 0 ||
    local.x >= size.width ||
    local.y >= size.height
  )
    return null;
  const { scale, x, y } = spriteLayout(size);
  const cell = {
    x: Math.floor((local.x - x) / scale),
    y: Math.floor((local.y - y) / scale),
  };
  return cell.x >= 0 && cell.x < 64 && cell.y >= 0 && cell.y < 64 ? cell : null;
}

export function isOpaque(
  mask: string | undefined,
  cell: Point | null,
): boolean {
  if (
    !mask ||
    mask.length !== 1024 ||
    !cell ||
    !Number.isInteger(cell.x) ||
    !Number.isInteger(cell.y) ||
    cell.x < 0 ||
    cell.x >= 64 ||
    cell.y < 0 ||
    cell.y >= 64
  )
    return false;
  const index = cell.y * 64 + cell.x;
  return !!(parseInt(mask[Math.floor(index / 4)], 16) & (8 >> (index % 4)));
}

export function hitRegion(
  mask: string | undefined,
  cell: Point | null,
): "body" | "belly" | null {
  if (!cell || !isOpaque(mask, cell)) return null;
  return cell.x >= 36 && cell.x < 46 && cell.y >= 43 && cell.y < 51
    ? "belly"
    : "body";
}

export function shapeRects(mask: string, size: Size): Rect[] {
  const { scale, x, y } = spriteLayout(size);
  const rects: Rect[] = [];
  for (let row = 0; row < 64; row++) {
    for (let col = 0; col < 64; col++) {
      if (!isOpaque(mask, { x: col, y: row })) continue;
      const start = col;
      while (col + 1 < 64 && isOpaque(mask, { x: col + 1, y: row })) col++;
      const left = Math.max(0, x + start * scale);
      const right = Math.min(size.width, x + (col + 1) * scale);
      const top = Math.max(0, y + row * scale);
      const bottom = Math.min(size.height, y + (row + 1) * scale);
      if (right > left && bottom > top)
        rects.push({
          x: left,
          y: top,
          width: right - left,
          height: bottom - top,
        });
    }
  }
  return rects;
}
