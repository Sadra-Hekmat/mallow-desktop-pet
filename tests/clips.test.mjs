import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import {
  copyFileSync,
  readFileSync,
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
import { decodeRgbaPng } from "../tools/validate-atlas.mjs";
import { AnimationPlayer } from "../dist/core/animation/player.js";
import { reactionFor } from "../dist/core/content/presentation.js";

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

test("validates the authored running and landing contact rules", () => {
  const manifest = validateClips("assets/atlases/clips.json");
  for (const id of ["run_left", "run_right", "land_soft"]) {
    const clip = manifest.clips.find((candidate) => candidate.id === id);
    assert.ok(clip);
    assert.ok(clip.frames.length >= 5);
    assert.equal(clip.loop, id !== "land_soft");
  }
});

test("rejects a grounded raster falsely labelled as an airborne frame", (t) => {
  const { directory, manifestPath } = fixture(t, {
    editManifest(m) {
      m.frames[0].id = "land_soft_00";
      m.frames[0].image = "run.png";
      m.clips[1].frames[1].id = "land_soft_00";
    },
  });
  copyFileSync(join(directory, "idle.png"), join(directory, "run.png"));
  assert.throws(() => validateClips(manifestPath), /Baseline drift/);
});

test("validates the authored cursor and pounce sequence boundaries", () => {
  const manifest = validateClips("assets/atlases/clips.json");
  const timings = {
    cursor_notice: 500,
    cursor_track_left: 480,
    cursor_track_right: 480,
    cursor_track_up: 450,
    cursor_track_down: 450,
    hunt_focus: 400,
    hunt_crouch: 500,
    hunt_wiggle: 1200,
    pounce_left: 400,
    pounce_right: 400,
    pounce_land_success: 600,
    pounce_land_miss: 1000,
  };
  for (const [id, duration] of Object.entries(timings)) {
    const clip = manifest.clips.find((candidate) => candidate.id === id);
    assert.ok(clip);
    assert.equal(clip.loop, false);
    assert.equal(
      clip.next,
      id.startsWith("pounce_land_") ? "idle_stand" : null,
    );
    assert.equal(
      clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0),
      duration,
    );
    assert.deepEqual(clip.safeAfter, [clip.frames.length - 1]);
  }
});

test("rejects an incomplete belly pose even if a grounded pixel remains", (t) => {
  const { directory, manifestPath } = fixture(t, {
    editManifest(m) {
      m.frames[0].image = "belly.png";
    },
    editPixels(pixels) {
      pixels.fill(0);
      pixels.set([0xf3, 0xd7, 0xa6, 255], (122 * width + 96) * 4);
    },
  });
  copyFileSync(join(directory, "idle.png"), join(directory, "belly.png"));
  assert.throws(() => validateClips(manifestPath), /Incomplete affection pose/);
});

test("validates affection sequences and all exposed belly masks", () => {
  const manifest = validateClips("assets/atlases/clips.json");
  const byId = new Map(manifest.clips.map((clip) => [clip.id, clip]));
  for (const id of [
    "kiss_trot_left",
    "kiss_trot_right",
    "belly_wait",
    "belly_rub_light",
    "belly_rub_happy",
    "belly_rub_bliss",
  ])
    assert.equal(byId.get(id).loop, true);
  for (const id of [
    "click_notice",
    "click_happy",
    "click_annoyed_01",
    "emotion_startled",
    "kiss_notice",
    "kiss_prepare",
    "kiss",
    "kiss_recover",
    "belly_invite_notice",
    "belly_roll_side",
    "belly_roll_back",
    "belly_overstimulated",
    "belly_roll_away",
  ])
    assert.equal(byId.get(id).loop, false);
  assert.equal(byId.get("click_notice").next, "click_happy");
  assert.equal(byId.get("kiss_recover").next, "idle_stand");
  assert.equal(byId.get("belly_roll_away").next, "idle_sit");
  const frames = new Map(manifest.frames.map((frame) => [frame.id, frame]));
  const sheets = new Map();
  for (const clip of [
    "belly_wait",
    "belly_rub_light",
    "belly_rub_happy",
    "belly_rub_bliss",
  ]) {
    for (const { id } of byId.get(clip).frames) {
      const frame = frames.get(id);
      assert.ok(frame);
      if (!sheets.has(frame.image))
        sheets.set(
          frame.image,
          decodeRgbaPng(readFileSync(`assets/atlases/${frame.image}`)),
        );
      const { pixels, width } = sheets.get(frame.image);
      for (let y = 43; y < 51; y++)
        for (let x = 36; x < 46; x++) {
          assert.deepEqual(
            [
              ...pixels.subarray(
                ((frame.y + y) * width + frame.x + x) * 4,
                ((frame.y + y) * width + frame.x + x) * 4 + 4,
              ),
            ],
            [255, 240, 207, 255],
          );
        }
    }
  }
});

function edgeFixture(t, points, id = "edge_peek_left_00") {
  const result = fixture(t, {
    editManifest(m) {
      m.frames[0].id = id;
      m.frames[0].image = "edges.png";
      m.clips[1].frames[1].id = id;
    },
    editPixels(pixels) {
      pixels.fill(0);
      for (const [x, y] of points) {
        pixels.set([0xf3, 0xd7, 0xa6, 255], ((64 + y) * width + 64 + x) * 4);
      }
    },
  });
  copyFileSync(
    join(result.directory, "idle.png"),
    join(result.directory, "edges.png"),
  );
  return result.manifestPath;
}

test("permits intentional edge clipping, including separate boundary-connected portions", (t) => {
  for (const [edge, points] of [
    [
      "left",
      [
        [0, 5],
        [1, 5],
        [0, 10],
      ],
    ],
    [
      "right",
      [
        [63, 5],
        [62, 5],
        [63, 10],
      ],
    ],
    [
      "bottom",
      [
        [5, 63],
        [5, 62],
        [10, 63],
      ],
    ],
  ]) {
    assert.doesNotThrow(() =>
      validateClips(edgeFixture(t, points, `edge_peek_${edge}_00`)),
    );
  }
});

test("rejects unauthorized edges and detached clipped fragments", (t) => {
  assert.throws(
    () => validateClips(edgeFixture(t, [[63, 5]])),
    /Nontransparent cell border/,
  );
  assert.throws(
    () =>
      validateClips(
        edgeFixture(t, [
          [0, 5],
          [8, 8],
        ]),
      ),
    /Detached clipped pixels/,
  );
  assert.throws(
    () => validateClips(edgeFixture(t, [[8, 8]])),
    /Baseline drift/,
  );
  assert.throws(
    () => validateClips(edgeFixture(t, [[0, 5]], "edge_sit_left_corner_00")),
    /Nontransparent cell border/,
  );
  assert.throws(
    () =>
      validateClips(
        edgeFixture(t, [
          [0, 5],
          [0, 0],
        ]),
      ),
    /Nontransparent cell border/,
  );
});

test("validates all authored edge clips and their timing", () => {
  const manifest = validateClips("assets/atlases/clips.json");
  const byId = new Map(manifest.clips.map((clip) => [clip.id, clip]));
  for (const edge of ["left", "right", "bottom"]) {
    for (const action of ["peek", "retreat", "spawn", "hide"]) {
      const clip = byId.get(`edge_${action}_${edge}`);
      const partial = action === "peek" || action === "retreat";
      const count = (partial ? 10 : 13) + Number(edge === "bottom");
      assert.ok(clip);
      assert.equal(clip.frames.length, count);
      assert.equal(clip.loop, false);
      assert.equal(clip.next, null);
      assert.deepEqual(clip.safeAfter, [count - 1]);
      assert.equal(
        clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0),
        count * 80,
      );
    }
    const ids = (action) =>
      byId.get(`edge_${action}_${edge}`).frames.map((frame) => frame.id);
    assert.deepEqual(ids("peek"), ids("retreat").reverse());
    assert.deepEqual(ids("spawn"), ids("hide").reverse());
  }
  for (const edge of ["left", "right"]) {
    const clip = byId.get(`edge_sit_${edge}_corner`);
    assert.equal(clip.loop, true);
    assert.equal(clip.frames.length, 4);
    assert.equal(
      clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0),
      1800,
    );
  }
});

test("content presentations reach the wait loops and every card action returns to idle", () => {
  const { clips } = validateClips("assets/atlases/clips.json");
  const reminder = {
    kind: "reminder",
    id: "sample",
    title: "Sample",
    quiet: false,
  };
  const fact = {
    kind: "fact",
    id: "sample",
    text: "Sample",
    source: "Example",
  };
  for (const [start, wait] of [
    ["reminder_hold_sign", "reminder_wait"],
    ["fact_present", "fact_wait"],
  ]) {
    const player = new AnimationPlayer(clips, start, 0);
    const duration = clips
      .find((clip) => clip.id === start)
      .frames.reduce((sum, frame) => sum + frame.durationMs, 0);
    assert.equal(player.advance(duration).clipId, wait);
    assert.equal(player.advance(duration + 4000).clipId, wait);
  }
  for (const [card, action] of [
    [reminder, "done"],
    [reminder, "dismiss"],
    [reminder, "snooze5"],
    [reminder, "snooze10"],
    [fact, "close"],
  ]) {
    const clip = reactionFor(card, action);
    assert.ok(clip);
    const player = new AnimationPlayer(clips, clip, 0);
    const duration = clips
      .find((entry) => entry.id === clip)
      .frames.reduce((sum, frame) => sum + frame.durationMs, 0);
    assert.equal(player.advance(duration).clipId, "idle_stand");
  }
  assert.equal(reactionFor(fact, "done"), null);
  assert.equal(reactionFor(reminder, "close"), null);
});
