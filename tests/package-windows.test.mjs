import { URL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checksum,
  sha256,
  verifyArchive,
  stageApp,
  makeIcon,
  stampExecutable,
  thirdPartyNotices,
} from "../tools/package-windows.mjs";
import { NtExecutable, NtExecutableResource, Data, Resource } from "resedit";

test("requires explicit target and matching official archive checksum", async () => {
  const root = await mkdtemp(join(tmpdir(), "mallow-package-test-"));
  try {
    const filename = "electron-v45.8.2-win32-x64.zip";
    const file = join(root, filename);
    await writeFile(file, "fixture");
    const hash = await sha256(file);
    const manifest = `${hash} *${filename}\n`;
    assert.equal(checksum(manifest, filename), hash);
    await verifyArchive(file, manifest, "x64", "45.8.2");
    await assert.rejects(verifyArchive(file, manifest, "arm64", "45.8.2"));
    await assert.rejects(verifyArchive(file, manifest, "", "45.8.2"));
    await writeFile(file, "tampered");
    await assert.rejects(verifyArchive(file, manifest, "x64", "45.8.2"));
    assert.throws(() => checksum(manifest + manifest, filename));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("stages only production package metadata and compiled app folders", async () => {
  const root = await mkdtemp(join(tmpdir(), "mallow-stage-test-"));
  try {
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({
        name: "setare-pet",
        productName: "Mallow",
        version: "0.1.0",
        main: "dist/desktop/main.js",
        scripts: { dev: "secret" },
      }),
    );
    for (const dir of ["core", "desktop", "renderer"])
      await mkdir(join(root, "dist", dir), { recursive: true });
    await writeFile(join(root, "dist/desktop/main.js"), "fixture");
    await writeFile(join(root, "dist/renderer/pet.html"), "fixture");
    await writeFile(join(root, "dist/renderer/clip-index.json"), "{}");
    await writeFile(join(root, "dist/private.json"), "{}");
    const out = join(root, "out");
    await stageApp(out, root);
    const pkg = JSON.parse(await readFile(join(out, "package.json"), "utf8"));
    assert.equal(pkg.productName, "Mallow");
    assert.equal(pkg.scripts, undefined);
    assert.equal(await readFile(join(out, pkg.main), "utf8"), "fixture");
    await assert.rejects(readFile(join(out, "dist/private.json")));
    await assert.rejects(readFile(join(out, "dist/renderer/clip-index.json")));
    await writeFile(
      join(root, "dist/renderer/profile.json"),
      '{"syntheticPrivateData":true}',
    );
    await assert.rejects(
      stageApp(out, root),
      /Unexpected production build entry/,
    );
    await rm(join(root, "dist/renderer/profile.json"));
    await writeFile(join(root, "dist/desktop/private.key"), "secret");
    await assert.rejects(
      stageApp(out, root),
      /Unexpected production build entry/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("wraps approved tray PNG in a standard ICO directory", async () => {
  const png = await readFile(
    new URL("../assets/desktop/tray.png", import.meta.url),
  );
  const ico = makeIcon(png);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 1);
  assert.equal(ico.readUInt32LE(14), png.length);
  assert.deepEqual(ico.subarray(ico.readUInt32LE(18)), png);
});

test("embeds approved icon sizes in an unsigned architecture-checked PE resource", async () => {
  const tray = await readFile(
    new URL("../assets/desktop/tray.png", import.meta.url),
  );
  const full = await readFile(
    new URL("../assets/sprites/neutral-front-proposal.png", import.meta.url),
  );
  const initial = NtExecutable.createEmpty(false, false);
  const resources = NtExecutableResource.from(initial);
  Resource.IconGroupEntry.replaceIconsForResource(
    resources.entries,
    101,
    1033,
    Data.IconFile.from(makeIcon(tray)).icons.map((item) => item.data),
  );
  resources.outputResource(initial);
  const icon = makeIcon(tray, full);
  const generated = stampExecutable(initial.generate(), icon, "x64", "0.1.0");
  const parsed = NtExecutable.from(generated);
  const parsedResources = NtExecutableResource.from(parsed);
  assert.deepEqual(
    Resource.IconGroupEntry.fromEntries(parsedResources.entries)[0].icons.map(
      (item) => item.width,
    ),
    [16, 64],
  );
  assert.throws(
    () => stampExecutable(initial.generate(), icon, "arm64", "0.1.0"),
    /architecture mismatch/,
  );
});

test("collects production dependency license texts, excluding development dependencies", async () => {
  const root = await mkdtemp(join(tmpdir(), "mallow-license-test-"));
  try {
    const dep = "node_modules/example";
    await mkdir(join(root, dep), { recursive: true });
    await writeFile(
      join(root, "package-lock.json"),
      JSON.stringify({
        packages: {
          "": {},
          [dep]: { version: "1.2.3", license: "MIT" },
          "node_modules/dev-only": { version: "1.0.0", dev: true },
        },
      }),
    );
    await writeFile(
      join(root, dep, "package.json"),
      JSON.stringify({ name: "example", version: "1.2.3" }),
    );
    await writeFile(join(root, dep, "LICENSE"), "Copyright fixture");
    const notices = await thirdPartyNotices(root);
    assert.match(notices, /example 1.2.3 \(MIT\)/);
    assert.match(notices, /Copyright fixture/);
    assert.doesNotMatch(notices, /dev-only/);
    await rm(join(root, dep, "LICENSE"));
    await assert.rejects(thirdPartyNotices(root), /Missing license file/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
