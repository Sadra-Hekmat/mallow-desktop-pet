import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  decodeRgbaPng,
  readBoundedFile,
  validateAtlas,
} from "./validate-atlas.mjs";
import { validateClips } from "./validate-clips.mjs";

const directory = "assets/atlases";
const master = validateAtlas(join(directory, "master.json"));
const manifest = validateClips(join(directory, "clips.json"));
const masks = {};
const sheets = new Map();
for (const frame of [
  ...master.frames.map((frame) => ({ ...frame, image: master.image })),
  ...manifest.frames,
]) {
  if (!sheets.has(frame.image)) {
    sheets.set(
      frame.image,
      decodeRgbaPng(
        readBoundedFile(join(directory, frame.image), 20 * 1024 * 1024),
      ),
    );
  }
  const { width, pixels } = sheets.get(frame.image);
  let mask = "";
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x += 4) {
      let nibble = 0;
      for (let bit = 0; bit < 4; bit++) {
        const offset = ((frame.y + y) * width + frame.x + x + bit) * 4 + 3;
        if (pixels[offset] === 255) nibble |= 8 >> bit;
      }
      mask += nibble.toString(16);
    }
  }
  masks[frame.id] = mask;
}
const clips = Object.fromEntries(
  manifest.clips.map((clip) => [clip.id, clip.frames.map((frame) => frame.id)]),
);
mkdirSync("dist/renderer", { recursive: true });
writeFileSync(
  "dist/renderer/hit-masks.json",
  JSON.stringify({ version: 1, masks, clips }),
);
