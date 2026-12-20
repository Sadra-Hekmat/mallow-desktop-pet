import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import {
  copyFileSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { URL } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { validateClips } from "../tools/validate-clips.mjs";

function chunk(type, data) {
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length);
  result.write(type, 4, "ascii");
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}

function encodeSheet(pixels, width, height, editHeader) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  editHeader?.(header);
  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    pixels.copy(scanlines, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scanlines)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const width = 128;
const height = 128;

function fixture(t, { editManifest, editPixels, editHeader, editPng } = {}) {
  const directory = mkdtempSync(join(tmpdir(), "mallow-clips-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  for (const name of ["master.json", "master.png"]) {
    copyFileSync(
      new URL(`../assets/atlases/${name}`, import.meta.url),
      join(directory, name),
    );
  }
  const manifest = {
    version: 1,
    cell: 64,
    pivot: [32, 59],
    frames: [{ id: "idle_blink_00", image: "idle.png", x: 64, y: 64 }],
    clips: [
      {
        id: "idle_stand",
        loop: true,
        frames: [{ id: "idle_stand_front", durationMs: 1000 }],
        safeAfter: [0],
        next: null,
      },
      {
        id: "idle_blink",
        loop: false,
        frames: [
          { id: "idle_stand_front", durationMs: 50 },
          { id: "idle_blink_00", durationMs: 150 },
          { id: "idle_stand_front", durationMs: 50 },
        ],
        safeAfter: [2],
        next: "idle_stand",
      },
    ],
  };
  editManifest?.(manifest);
  const manifestPath = join(directory, "clips.json");
  writeFileSync(manifestPath, JSON.stringify(manifest));
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 70; y <= 122; y++) {
    for (let x = 70; x < 116; x++) {
      pixels.set([0xf3, 0xd7, 0xa6, 255], (y * width + x) * 4);
    }
  }
  editPixels?.(pixels);
  const png = encodeSheet(pixels, width, height, editHeader);
  writeFileSync(join(directory, "idle.png"), editPng ? editPng(png) : png);
  return { directory, manifestPath, manifest };
}

test("accepts a new frame at a nonzero grid coordinate and reused master poses", (t) => {
  const { manifestPath, manifest } = fixture(t);
  assert.deepEqual(validateClips(manifestPath), manifest);
});

test("accepts clips using only the immutable master", (t) => {
  const { directory, manifestPath, manifest } = fixture(t, {
    editManifest: (value) => {
      value.frames = [];
      value.clips.pop();
    },
  });
  rmSync(join(directory, "idle.png"));
  assert.deepEqual(validateClips(manifestPath), manifest);
});

const metadataCases = [
  [
    "extra fields",
    (m) => {
      m.unknown = true;
    },
    /manifest schema/,
  ],
  [
    "version",
    (m) => {
      m.version = 2;
    },
    /version/,
  ],
  [
    "pivot drift",
    (m) => {
      m.pivot[1] = 60;
    },
    /pivot/,
  ],
  [
    "reserved frame ID",
    (m) => {
      m.frames[0].id = "idle_stand_front";
    },
    /reserved frame ID/,
  ],
  [
    "duplicate frame ID",
    (m) => {
      m.frames.push({ ...m.frames[0] });
    },
    /Duplicate or reserved frame ID/,
  ],
  [
    "invalid frame ID",
    (m) => {
      m.frames[0].id = "bad id";
    },
    /Invalid frame ID/,
  ],
  [
    "duplicate cell",
    (m) => {
      m.frames.push({ ...m.frames[0], id: "idle_blink_01" });
    },
    /Duplicate cell/,
  ],
  [
    "misaligned grid",
    (m) => {
      m.frames[0].x = 63;
    },
    /Invalid grid/,
  ],
  [
    "out-of-bounds grid",
    (m) => {
      m.frames[0].y = 128;
    },
    /Out-of-bounds frame/,
  ],
  [
    "unsafe image path",
    (m) => {
      m.frames[0].image = "../idle.png";
    },
    /Unexpected image path/,
  ],
  [
    "duplicate clip IDs",
    (m) => {
      m.clips.push({ ...m.clips[0] });
    },
    /Duplicate clip ID/,
  ],
  [
    "nonboolean loop",
    (m) => {
      m.clips[0].loop = 1;
    },
    /Invalid loop/,
  ],
  [
    "empty frames",
    (m) => {
      m.clips[0].frames = [];
    },
    /Empty or invalid clip frames/,
  ],
  [
    "unknown frame reference",
    (m) => {
      m.clips[0].frames[0].id = "missing";
    },
    /Unknown frame ID/,
  ],
  [
    "too-short duration",
    (m) => {
      m.clips[0].frames[0].durationMs = 15;
    },
    /Invalid duration/,
  ],
  [
    "too-long duration",
    (m) => {
      m.clips[0].frames[0].durationMs = 5001;
    },
    /Invalid duration/,
  ],
  [
    "fractional duration",
    (m) => {
      m.clips[0].frames[0].durationMs = 16.5;
    },
    /Invalid duration/,
  ],
  [
    "excessive total duration",
    (m) => {
      m.clips[0].frames = Array(4).fill({
        id: "idle_stand_front",
        durationMs: 5000,
      });
    },
    /Total duration/,
  ],
  [
    "out-of-range safe index",
    (m) => {
      m.clips[0].safeAfter = [1];
    },
    /Out-of-range safe index/,
  ],
  [
    "duplicate safe index",
    (m) => {
      m.clips[0].safeAfter = [0, 0];
    },
    /Duplicate safe index/,
  ],
  [
    "loop missing safe index",
    (m) => {
      m.clips[0].safeAfter = [];
    },
    /Loop requires a safe index/,
  ],
  [
    "loop with next",
    (m) => {
      m.clips[0].next = "idle_blink";
    },
    /Invalid next clip/,
  ],
  [
    "unknown next",
    (m) => {
      m.clips[1].next = "missing";
    },
    /Unknown next clip/,
  ],
  [
    "cyclic next",
    (m) => {
      m.clips[0].loop = false;
      m.clips[0].next = "idle_blink";
    },
    /Cyclic next chain/,
  ],
];

for (const [description, editManifest, expected] of metadataCases) {
  test(`rejects ${description}`, (t) => {
    const { manifestPath } = fixture(t, { editManifest });
    assert.throws(() => validateClips(manifestPath), expected);
  });
}

const pixelCases = [
  [
    "partial alpha",
    (pixels) => {
      pixels[(80 * width + 80) * 4 + 3] = 128;
    },
    /Partial alpha/,
  ],
  [
    "opaque cell border",
    (pixels) => {
      pixels.set([0xf3, 0xd7, 0xa6, 255], (80 * width + 64) * 4);
    },
    /Nontransparent cell border/,
  ],
  [
    "outside-palette color",
    (pixels) => {
      pixels[(80 * width + 80) * 4] = 0;
    },
    /outside locked palette/,
  ],
  [
    "baseline drift",
    (pixels) => {
      pixels.set([0xf3, 0xd7, 0xa6, 255], (123 * width + 80) * 4);
    },
    /Baseline drift/,
  ],
  [
    "empty cell",
    (pixels) => {
      pixels.fill(0);
    },
    /Empty cell/,
  ],
];

for (const [description, editPixels, expected] of pixelCases) {
  test(`rejects ${description}`, (t) => {
    const { manifestPath } = fixture(t, { editPixels });
    assert.throws(() => validateClips(manifestPath), expected);
  });
}

test("rejects enormous PNG dimensions before decoding", (t) => {
  const { manifestPath } = fixture(t, {
    editHeader: (header) => {
      header.writeUInt32BE(0xffffffff);
    },
  });
  assert.throws(() => validateClips(manifestPath), /oversized PNG dimensions/);
});

test("rejects corrupt sheet PNG", (t) => {
  const { manifestPath } = fixture(t, {
    editPng: (png) => {
      png[32] ^= 1;
      return png;
    },
  });
  assert.throws(() => validateClips(manifestPath), /Invalid PNG CRC/);
});

test("rejects a sheet symlink escaping the atlas directory", (t) => {
  const { directory, manifestPath } = fixture(t);
  const external = mkdtempSync(join(tmpdir(), "mallow-external-"));
  t.after(() => rmSync(external, { recursive: true, force: true }));
  copyFileSync(join(directory, "idle.png"), join(external, "idle.png"));
  rmSync(join(directory, "idle.png"));
  symlinkSync(join(external, "idle.png"), join(directory, "idle.png"));
  assert.throws(() => validateClips(manifestPath), /Unsafe local path/);
});

test("validates the master before accepting clips", (t) => {
  const { directory, manifestPath } = fixture(t);
  writeFileSync(join(directory, "master.json"), "{}");
  assert.throws(() => validateClips(manifestPath), /Invalid atlas schema/);
});

test("requires a looping idle_stand fallback for the renderer", (t) => {
  const { manifestPath } = fixture(t, {
    editManifest(m) {
      m.clips[0].id = "other_idle";
      m.clips[1].next = "other_idle";
    },
  });
  assert.throws(() => validateClips(manifestPath), /idle_stand fallback/);
});

test("accepts a specifically allowed sleep.png sheet", (t) => {
  const { directory, manifestPath } = fixture(t, {
    editManifest(m) {
      m.frames[0].image = "sleep.png";
    },
  });
  copyFileSync(join(directory, "idle.png"), join(directory, "sleep.png"));
  assert.equal(validateClips(manifestPath).frames[0].image, "sleep.png");
});
