import { realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import {
  decodeRgbaPng,
  hasFields,
  readBoundedFile,
  requireCondition,
  validateAtlas,
} from "./validate-atlas.mjs";

const CELL = 64;
const BASELINE = 58;
const SHEETS = new Set([
  "idle.png",
  "motion.png",
  "sleep.png",
  "run.png",
  "cursor.png",
  "affection.png",
  "belly.png",
  "edges.png",
  "content.png",
]);
// Only these authored airborne poses may leave the fixed ground row.
const AIRBORNE_ROWS = new Map([
  ["run_left_02", 55],
  ["run_left_03", 53],
  ["run_left_04", 56],
  ["run_right_02", 55],
  ["run_right_03", 53],
  ["run_right_04", 56],
  ["land_soft_00", 54],
  ["pounce_left_02", 52],
  ["pounce_left_03", 50],
  ["pounce_left_04", 53],
  ["pounce_right_02", 51],
  ["pounce_right_03", 50],
  ["pounce_right_04", 53],
]);
const PALETTE = new Set([
  0x533523, 0x89523a, 0xf3d7a6, 0xfff0cf, 0xd9ae7b, 0xc7764e, 0xe98e78,
  0xf2a17f, 0x55752f, 0x7fa43f, 0xaacb55, 0x6f6030, 0xb85c58, 0xe37c72,
  0xf3a08a, 0x39251c,
]);
const CLIP_ID = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;
const FRAME_ID = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*_\d{2,}$/;

function localFile(directory, name) {
  const path = join(directory, name);
  requireCondition(realpathSync(path) === path, `Unsafe local path: ${name}`);
  return path;
}

function validateFramePixels(frame, { width, pixels }) {
  const edge =
    frame.image === "edges.png"
      ? /^edge_(?:peek|spawn|retreat|hide)_(left|right|bottom)_\d{2,}$/.exec(
          frame.id,
        )?.[1]
      : undefined;
  const onAllowedBorder = (x, y) =>
    (edge === "left" && x === 0) ||
    (edge === "right" && x === CELL - 1) ||
    (edge === "bottom" && y === CELL - 1);
  const occupied = new Set();
  let clipped = false;
  let lowestOpaqueRow = -1;
  let opaqueCount = 0;
  let minX = CELL,
    maxX = -1,
    minY = CELL;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const offset = ((frame.y + y) * width + frame.x + x) * 4;
      const alpha = pixels[offset + 3];
      requireCondition(
        alpha === 0 || alpha === 255,
        `Partial alpha in ${frame.id}`,
      );
      if (x === 0 || x === CELL - 1 || y === 0 || y === CELL - 1) {
        requireCondition(
          alpha === 0 ||
            (onAllowedBorder(x, y) &&
              y !== 0 &&
              (x !== 0 || edge === "left") &&
              (x !== CELL - 1 || edge === "right") &&
              (y !== CELL - 1 || edge === "bottom")),
          `Nontransparent cell border in ${frame.id}`,
        );
      }
      if (alpha === 255) {
        opaqueCount++;
        occupied.add(y * CELL + x);
        clipped ||= onAllowedBorder(x, y);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        const color = pixels.readUIntBE(offset, 3);
        requireCondition(
          PALETTE.has(color),
          `Color outside locked palette in ${frame.id}`,
        );
        lowestOpaqueRow = y;
      }
    }
  }
  requireCondition(lowestOpaqueRow >= 0, `Empty cell for ${frame.id}`);
  if (frame.image === "affection.png" || frame.image === "belly.png") {
    requireCondition(
      opaqueCount >= 1000 && maxX - minX >= 30 && lowestOpaqueRow - minY >= 25,
      `Incomplete affection pose for ${frame.id}`,
    );
  }
  requireCondition(
    clipped ||
      lowestOpaqueRow ===
        (frame.image === "run.png" || frame.image === "cursor.png"
          ? (AIRBORNE_ROWS.get(frame.id) ?? BASELINE)
          : BASELINE),
    `Baseline drift for ${frame.id}`,
  );
  if (frame.image === "edges.png") {
    let components = 0;
    while (occupied.size) {
      const first = occupied.values().next().value;
      occupied.delete(first);
      const pending = [first];
      let touchesBorder = false;
      while (pending.length) {
        const index = pending.pop();
        const x = index % CELL;
        const y = Math.floor(index / CELL);
        touchesBorder ||= onAllowedBorder(x, y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= CELL || ny < 0 || ny >= CELL) continue;
            const neighbor = ny * CELL + nx;
            if (occupied.delete(neighbor)) pending.push(neighbor);
          }
        }
      }
      components++;
      requireCondition(
        !clipped || touchesBorder,
        `Detached clipped pixels in ${frame.id}`,
      );
    }
    requireCondition(
      clipped || components === 1,
      `Disconnected edge pose in ${frame.id}`,
    );
  }
}

function validateFrames(frames, master, directory) {
  const ids = new Set(master.frames.map((frame) => frame.id));
  const coordinates = new Set();
  const sheets = new Map();
  for (const frame of frames) {
    requireCondition(
      hasFields(frame, ["id", "image", "x", "y"]),
      "Invalid frame schema",
    );
    requireCondition(
      !ids.has(frame.id),
      `Duplicate or reserved frame ID: ${frame.id}`,
    );
    requireCondition(
      typeof frame.id === "string" && FRAME_ID.test(frame.id),
      "Invalid frame ID",
    );
    ids.add(frame.id);
    requireCondition(
      SHEETS.has(frame.image),
      "Unexpected image path; expected a known animation sheet",
    );
    requireCondition(
      [frame.x, frame.y].every(
        (coordinate) =>
          Number.isSafeInteger(coordinate) &&
          coordinate >= 0 &&
          coordinate % CELL === 0,
      ),
      `Invalid grid coordinates for ${frame.id}`,
    );
    const coordinate = `${frame.image}:${frame.x},${frame.y}`;
    requireCondition(
      !coordinates.has(coordinate),
      `Duplicate cell coordinates: ${coordinate}`,
    );
    coordinates.add(coordinate);
    if (!sheets.has(frame.image)) {
      const sheet = decodeRgbaPng(
        readBoundedFile(localFile(directory, frame.image), 20 * 1024 * 1024),
      );
      requireCondition(
        sheet.width % CELL === 0 && sheet.height % CELL === 0,
        "PNG dimensions must be divisible by 64",
      );
      sheets.set(frame.image, sheet);
    }
    const sheet = sheets.get(frame.image);
    requireCondition(
      frame.x + CELL <= sheet.width && frame.y + CELL <= sheet.height,
      `Out-of-bounds frame: ${frame.id}`,
    );
    validateFramePixels(frame, sheet);
  }
  return ids;
}

function validateClipsMetadata(clips, ids) {
  const clipsById = new Map();
  for (const clip of clips) {
    requireCondition(
      hasFields(clip, ["id", "loop", "frames", "safeAfter", "next"]),
      "Invalid clip schema",
    );
    requireCondition(
      typeof clip.id === "string" && CLIP_ID.test(clip.id),
      "Invalid clip ID",
    );
    requireCondition(!clipsById.has(clip.id), `Duplicate clip ID: ${clip.id}`);
    clipsById.set(clip.id, clip);
    requireCondition(
      typeof clip.loop === "boolean",
      `Invalid loop flag for ${clip.id}`,
    );
    requireCondition(
      Array.isArray(clip.frames) && clip.frames.length > 0,
      `Empty or invalid clip frames for ${clip.id}`,
    );
    let total = 0;
    for (const frame of clip.frames) {
      requireCondition(
        hasFields(frame, ["id", "durationMs"]),
        "Invalid clip frame schema",
      );
      requireCondition(ids.has(frame.id), `Unknown frame ID: ${frame.id}`);
      requireCondition(
        Number.isInteger(frame.durationMs) &&
          frame.durationMs >= 16 &&
          frame.durationMs <= 5000,
        `Invalid duration for ${clip.id}`,
      );
      total += frame.durationMs;
      requireCondition(
        total <= 15000,
        `Total duration exceeds 15000ms for ${clip.id}`,
      );
    }
    requireCondition(
      Array.isArray(clip.safeAfter),
      `Invalid safe indices for ${clip.id}`,
    );
    const safeIndices = new Set();
    for (const index of clip.safeAfter) {
      requireCondition(
        Number.isInteger(index) && index >= 0 && index < clip.frames.length,
        `Out-of-range safe index for ${clip.id}`,
      );
      requireCondition(
        !safeIndices.has(index),
        `Duplicate safe index for ${clip.id}`,
      );
      requireCondition(
        !AIRBORNE_ROWS.has(clip.frames[index].id),
        `Airborne safe index for ${clip.id}`,
      );
      safeIndices.add(index);
    }
    requireCondition(
      !clip.loop || safeIndices.size > 0,
      `Loop requires a safe index: ${clip.id}`,
    );
    requireCondition(
      clip.next === null || (typeof clip.next === "string" && !clip.loop),
      `Invalid next clip for ${clip.id}`,
    );
  }
  const complete = new Set();
  for (const clip of clips) {
    const chain = new Set();
    let current = clip;
    while (current && !complete.has(current.id)) {
      requireCondition(
        !chain.has(current.id),
        `Cyclic next chain at ${current.id}`,
      );
      chain.add(current.id);
      requireCondition(
        current.next === null || clipsById.has(current.next),
        `Unknown next clip: ${current.next}`,
      );
      current = clipsById.get(current.next);
    }
    for (const id of chain) complete.add(id);
  }
  requireCondition(
    clipsById.get("idle_stand")?.loop === true,
    "Missing looping idle_stand fallback",
  );
}

export function validateClips(manifestPath) {
  const directory = realpathSync(dirname(resolve(manifestPath)));
  const master = validateAtlas(localFile(directory, "master.json"));
  requireCondition(
    realpathSync(manifestPath) === join(directory, "clips.json"),
    "Unsafe clip manifest path",
  );
  const manifest = JSON.parse(
    readBoundedFile(manifestPath, 1024 * 1024).toString("utf8"),
  );
  requireCondition(
    hasFields(manifest, ["version", "cell", "pivot", "frames", "clips"]),
    "Invalid clip manifest schema",
  );
  requireCondition(
    manifest.version === 1 && manifest.cell === CELL,
    "Invalid clip manifest version or cell size",
  );
  requireCondition(
    Array.isArray(manifest.pivot) &&
      manifest.pivot.length === 2 &&
      manifest.pivot[0] === 32 &&
      manifest.pivot[1] === 59,
    "Invalid clip pivot",
  );
  requireCondition(
    Array.isArray(manifest.frames) &&
      Array.isArray(manifest.clips) &&
      manifest.clips.length > 0,
    "Invalid frames or clips array",
  );
  const ids = validateFrames(manifest.frames, master, directory);
  validateClipsMetadata(manifest.clips, ids);
  return manifest;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    requireCondition(
      process.argv.length === 3,
      "Usage: node tools/validate-clips.mjs <clips.json>",
    );
    const manifest = validateClips(process.argv[2]);
    process.stdout.write(
      `Validated ${manifest.clips.length} clips and ${manifest.frames.length} new frames.\n`,
    );
  } catch (error) {
    process.stderr.write(`Clip validation failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
