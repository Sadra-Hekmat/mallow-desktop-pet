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
const SHEETS = new Set(["idle.png", "motion.png", "sleep.png"]);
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
  let lowestOpaqueRow = -1;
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
          alpha === 0,
          `Nontransparent cell border in ${frame.id}`,
        );
      }
      if (alpha === 255) {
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
  requireCondition(
    lowestOpaqueRow === BASELINE,
    `Baseline drift for ${frame.id}`,
  );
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
      "Unexpected image path; expected idle.png, motion.png or sleep.png",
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
