import { Buffer } from "node:buffer";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, inflateSync } from "node:zlib";
import process from "node:process";

const CELL = 64;
const WIDTH = 192;
const HEIGHT = 64;
const BASELINE = 58;
const POSES = ["idle_stand_front", "idle_stand_left", "idle_stand_right"];
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

export function readBoundedFile(path, limit) {
  const stat = statSync(path);
  requireCondition(
    stat.isFile() && stat.size <= limit,
    `Invalid file or oversized file: ${path}`,
  );
  const contents = readFileSync(path);
  requireCondition(contents.length <= limit, `Oversized file: ${path}`);
  return contents;
}

export function hasFields(value, fields) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((field) => Object.hasOwn(value, field))
  );
}

function validateMetadata(atlas) {
  requireCondition(
    hasFields(atlas, ["version", "image", "cell", "frames"]),
    "Invalid atlas schema",
  );
  requireCondition(
    atlas.version === 1 && atlas.cell === CELL,
    "Invalid atlas version or cell size",
  );
  requireCondition(
    atlas.image === "master.png",
    "Unexpected image path; expected master.png",
  );
  requireCondition(
    Array.isArray(atlas.frames) && atlas.frames.length === POSES.length,
    "Expected exactly three poses",
  );

  const ids = new Set();
  const cells = new Set();
  for (const [index, frame] of atlas.frames.entries()) {
    requireCondition(
      hasFields(frame, ["id", "x", "y", "pivot", "baseline"]),
      "Invalid frame schema",
    );
    requireCondition(!ids.has(frame.id), `Duplicate frame ID: ${frame.id}`);
    requireCondition(
      frame.id === POSES[index],
      `Expected pose ${POSES[index]} at frame ${index}`,
    );
    ids.add(frame.id);

    const coordinate = `${frame.x},${frame.y}`;
    requireCondition(
      !cells.has(coordinate),
      `Duplicate cell coordinates: ${coordinate}`,
    );
    requireCondition(
      frame.x === index * CELL && frame.y === 0,
      `Invalid cell coordinates for ${frame.id}`,
    );
    cells.add(coordinate);

    requireCondition(
      Array.isArray(frame.pivot) &&
        frame.pivot.length === 2 &&
        frame.pivot.every(
          (value) => Number.isInteger(value) && value >= 0 && value < CELL,
        ),
      `Out-of-bounds pivot for ${frame.id}`,
    );
    requireCondition(
      frame.pivot[0] === 32 && frame.pivot[1] === 59,
      `Pivot drift for ${frame.id}`,
    );
    requireCondition(
      frame.baseline === BASELINE,
      `Incorrect baseline for ${frame.id}`,
    );
  }
}

function paeth(left, above, diagonal) {
  const p = left + above - diagonal;
  const leftDistance = Math.abs(p - left);
  const aboveDistance = Math.abs(p - above);
  const diagonalDistance = Math.abs(p - diagonal);
  if (leftDistance <= aboveDistance && leftDistance <= diagonalDistance)
    return left;
  return aboveDistance <= diagonalDistance ? above : diagonal;
}

function decodeScanlines(compressed, width, height) {
  const stride = width * 4;
  const expectedSize = (stride + 1) * height;
  const input = Buffer.concat(compressed);
  const { buffer: filtered, engine } = inflateSync(input, {
    maxOutputLength: expectedSize,
    info: true,
  });
  requireCondition(
    engine.bytesWritten === input.length,
    "Unexpected trailing compressed PNG data",
  );
  requireCondition(
    filtered.length === expectedSize,
    "Wrong PNG scanline length",
  );
  const pixels = Buffer.alloc(stride * height);

  for (let y = 0; y < height; y++) {
    const filter = filtered[y * (stride + 1)];
    requireCondition(filter <= 4, `Invalid PNG filter: ${filter}`);
    for (let x = 0; x < stride; x++) {
      const output = y * stride + x;
      const left = x >= 4 ? pixels[output - 4] : 0;
      const above = y > 0 ? pixels[output - stride] : 0;
      const diagonal = y > 0 && x >= 4 ? pixels[output - stride - 4] : 0;
      let predictor = 0;
      switch (filter) {
        case 1:
          predictor = left;
          break;
        case 2:
          predictor = above;
          break;
        case 3:
          predictor = Math.floor((left + above) / 2);
          break;
        case 4:
          predictor = paeth(left, above, diagonal);
          break;
      }
      pixels[output] = (filtered[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
  }
  return pixels;
}

export function decodeRgbaPng(png, expectedSize) {
  requireCondition(
    png.subarray(0, 8).equals(PNG_SIGNATURE),
    "Invalid PNG signature",
  );
  let width = 0;
  let height = 0;
  let offset = 8;
  let inData = false;
  let afterData = false;
  let paletteSeen = false;
  const compressed = [];

  while (offset < png.length) {
    requireCondition(png.length - offset >= 12, "Truncated PNG chunk");
    const length = png.readUInt32BE(offset);
    const end = offset + 12 + length;
    requireCondition(end <= png.length, "Truncated PNG chunk data");
    const type = png.toString("latin1", offset + 4, offset + 8);
    requireCondition(
      /^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type),
      "Invalid PNG chunk type",
    );
    const data = png.subarray(offset + 8, end - 4);
    requireCondition(
      crc32(png.subarray(offset + 4, end - 4)) === png.readUInt32BE(end - 4),
      `Invalid PNG CRC for ${type}`,
    );

    if (offset === 8) {
      requireCondition(
        type === "IHDR" && length === 13,
        "Missing or invalid PNG header",
      );
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (expectedSize) {
        requireCondition(
          width === expectedSize[0] && height === expectedSize[1],
          `Expected a ${expectedSize[0]}x${expectedSize[1]} PNG`,
        );
      }
      requireCondition(
        width > 0 && height > 0 && width <= 2048 && height <= 2048,
        "Invalid or oversized PNG dimensions",
      );
      requireCondition(
        data.subarray(8).equals(Buffer.from([8, 6, 0, 0, 0])),
        "Expected 8-bit RGBA noninterlaced PNG",
      );
    } else if (type === "IDAT") {
      requireCondition(!afterData, "Nonconsecutive PNG data chunks");
      inData = true;
      compressed.push(data);
    } else if (type === "IEND") {
      requireCondition(
        inData && length === 0 && end === png.length,
        "Invalid PNG end chunk",
      );
      return {
        width,
        height,
        pixels: decodeScanlines(compressed, width, height),
      };
    } else {
      if (inData) afterData = true;
      if (type === "PLTE") {
        requireCondition(
          !paletteSeen &&
            !inData &&
            length > 0 &&
            length <= 768 &&
            length % 3 === 0,
          "Invalid PNG palette",
        );
        paletteSeen = true;
      } else {
        requireCondition(
          type[0] === type[0].toLowerCase(),
          `Unexpected PNG critical chunk: ${type}`,
        );
        requireCondition(
          type !== "tRNS" &&
            type !== "acTL" &&
            type !== "fcTL" &&
            type !== "fdAT",
          `Unexpected PNG chunk: ${type}`,
        );
      }
    }
    offset = end;
  }
  throw new Error("Missing PNG end chunk");
}

function validatePixels(pixels, frames) {
  for (const frame of frames) {
    let lowestOpaqueRow = -1;
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const alpha = pixels[(y * WIDTH + frame.x + x) * 4 + 3];
        requireCondition(
          alpha === 0 || alpha === 255,
          `Partial alpha in ${frame.id} at ${x},${y}`,
        );
        if (x === 0 || x === CELL - 1 || y === 0 || y === CELL - 1) {
          requireCondition(
            alpha === 0,
            `Nontransparent cell border in ${frame.id} at ${x},${y}`,
          );
        }
        if (alpha === 255) lowestOpaqueRow = y;
      }
    }
    requireCondition(lowestOpaqueRow >= 0, `Empty cell for ${frame.id}`);
    requireCondition(
      lowestOpaqueRow === frame.baseline,
      `Baseline drift for ${frame.id}: ground row ${lowestOpaqueRow}`,
    );
  }
}

export function validateAtlas(manifestPath) {
  const atlas = JSON.parse(
    readBoundedFile(manifestPath, 16 * 1024).toString("utf8"),
  );
  validateMetadata(atlas);
  const atlasDirectory = realpathSync(dirname(resolve(manifestPath)));
  const imagePath = join(atlasDirectory, atlas.image);
  requireCondition(
    realpathSync(imagePath) === imagePath,
    "Unsafe atlas image path",
  );
  const { pixels } = decodeRgbaPng(readBoundedFile(imagePath, 1024 * 1024), [
    WIDTH,
    HEIGHT,
  ]);
  validatePixels(pixels, atlas.frames);
  return atlas;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    requireCondition(
      process.argv.length === 3,
      "Usage: node tools/validate-atlas.mjs <master.json>",
    );
    const atlas = validateAtlas(process.argv[2]);
    process.stdout.write(
      `Validated ${atlas.frames.length} atlas poses (${WIDTH}x${HEIGHT}, cell ${CELL}, ground row ${BASELINE}).\n`,
    );
  } catch (error) {
    process.stderr.write(`Atlas validation failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
