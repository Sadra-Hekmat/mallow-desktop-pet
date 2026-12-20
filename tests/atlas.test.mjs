import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { validateAtlas } from "../tools/validate-atlas.mjs";

const width = 192;
const height = 64;

function chunk(type, data) {
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  result.write(type, 4, "ascii");
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}

function encodePng(pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const filter = y % 5;
    scanlines[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= 4 ? pixels[index - 4] : 0;
      const above = y > 0 ? pixels[index - stride] : 0;
      const diagonal = y > 0 && x >= 4 ? pixels[index - stride - 4] : 0;
      const paethTarget = left + above - diagonal;
      const paeth = [left, above, diagonal].reduce((best, candidate) =>
        Math.abs(candidate - paethTarget) < Math.abs(best - paethTarget)
          ? candidate
          : best,
      );
      const predictor = [0, left, above, Math.floor((left + above) / 2), paeth][
        filter
      ];
      scanlines[y * (stride + 1) + 1 + x] = (pixels[index] - predictor) & 255;
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scanlines)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function fixture(t, { editAtlas, editPixels, editPng } = {}) {
  const directory = mkdtempSync(join(tmpdir(), "mallow-atlas-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const manifestPath = join(directory, "master.json");
  const atlas = {
    version: 1,
    image: "master.png",
    cell: 64,
    frames: ["front", "left", "right"].map((pose, index) => ({
      id: `idle_stand_${pose}`,
      x: index * 64,
      y: 0,
      pivot: [32, 59],
      baseline: 58,
    })),
  };
  editAtlas?.(atlas);
  writeFileSync(manifestPath, JSON.stringify(atlas));
  const pixels = Buffer.alloc(width * height * 4);
  for (const cellX of [0, 64, 128]) {
    for (let y = 10; y <= 58; y++) {
      for (let x = 12; x < 52; x++) {
        pixels.set([x, y, 80, 255], (y * width + cellX + x) * 4);
      }
    }
  }
  editPixels?.(pixels);
  const png = encodePng(pixels);
  writeFileSync(join(directory, "master.png"), editPng ? editPng(png) : png);
  return { manifestPath, atlas };
}

test("accepts the three ordered poses with every PNG row filter", (t) => {
  const { manifestPath, atlas } = fixture(t);
  assert.deepEqual(validateAtlas(manifestPath), atlas);
});

const metadataCases = [
  [
    "duplicate IDs",
    (atlas) => {
      atlas.frames[1].id = atlas.frames[0].id;
    },
    /Duplicate frame ID/,
  ],
  [
    "missing pose",
    (atlas) => {
      atlas.frames.pop();
    },
    /three poses/,
  ],
  [
    "duplicate cells",
    (atlas) => {
      atlas.frames[1].x = atlas.frames[0].x;
    },
    /Duplicate cell/,
  ],
  [
    "misaligned cell",
    (atlas) => {
      atlas.frames[1].x = 63;
    },
    /Invalid cell coordinates/,
  ],
  [
    "out-of-bounds pivot",
    (atlas) => {
      atlas.frames[1].pivot = [64, 59];
    },
    /Out-of-bounds pivot/,
  ],
  [
    "pivot drift",
    (atlas) => {
      atlas.frames[1].pivot = [31, 59];
    },
    /Pivot drift/,
  ],
  [
    "unsafe image path",
    (atlas) => {
      atlas.image = "../master.png";
    },
    /Unexpected image path/,
  ],
  [
    "incorrect baseline metadata",
    (atlas) => {
      atlas.frames[1].baseline = 57;
    },
    /Incorrect baseline/,
  ],
];

for (const [description, editAtlas, expected] of metadataCases) {
  test(`rejects ${description}`, (t) => {
    const { manifestPath } = fixture(t, { editAtlas });
    assert.throws(() => validateAtlas(manifestPath), expected);
  });
}

const pixelCases = [
  [
    "partial edge alpha",
    (pixels) => {
      pixels[3] = 128;
    },
    /Partial alpha/,
  ],
  [
    "partial interior alpha",
    (pixels) => {
      pixels[(14 * width + 15) * 4 + 3] = 128;
    },
    /Partial alpha/,
  ],
  [
    "opaque cell border",
    (pixels) => {
      pixels[(14 * width + 63) * 4 + 3] = 255;
    },
    /Nontransparent cell border/,
  ],
  [
    "ground row drift",
    (pixels) => {
      pixels[(59 * width + 80) * 4 + 3] = 255;
    },
    /Baseline drift/,
  ],
  [
    "empty cell",
    (pixels) => {
      for (let y = 0; y < height; y++)
        pixels.fill(0, (y * width + 128) * 4, (y * width + 192) * 4);
    },
    /Empty cell/,
  ],
];

for (const [description, editPixels, expected] of pixelCases) {
  test(`rejects ${description}`, (t) => {
    const { manifestPath } = fixture(t, { editPixels });
    assert.throws(() => validateAtlas(manifestPath), expected);
  });
}

test("rejects truncated PNG", (t) => {
  const { manifestPath } = fixture(t, {
    editPng: (png) => png.subarray(0, -2),
  });
  assert.throws(() => validateAtlas(manifestPath), /Truncated PNG/);
});

test("rejects corrupt PNG CRC", (t) => {
  const { manifestPath } = fixture(t, {
    editPng: (png) => {
      png[32] ^= 1;
      return png;
    },
  });
  assert.throws(() => validateAtlas(manifestPath), /Invalid PNG CRC/);
});

test("rejects a PNG with incorrect dimensions", (t) => {
  const { manifestPath } = fixture(t, {
    editPng: (png) => {
      const header = Buffer.from(png.subarray(16, 29));
      header.writeUInt32BE(width + 1);
      return Buffer.concat([
        png.subarray(0, 8),
        chunk("IHDR", header),
        png.subarray(33),
      ]);
    },
  });
  assert.throws(() => validateAtlas(manifestPath), /192x64 PNG/);
});

test("rejects an oversized PNG", (t) => {
  const { manifestPath } = fixture(t, {
    editPng: () => Buffer.alloc(1024 * 1024 + 1),
  });
  assert.throws(() => validateAtlas(manifestPath), /oversized file/);
});
