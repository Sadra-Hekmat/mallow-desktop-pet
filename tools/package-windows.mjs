import { Buffer } from "node:buffer";
import process from "node:process";
import console from "node:console";
import { URL } from "node:url";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { NtExecutable, NtExecutableResource, Data, Resource } from "resedit";

const root = fileURLToPath(new URL("../", import.meta.url));
export const architectures = ["x64", "arm64"];
export async function sha256(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export function checksum(manifest, filename) {
  const matches = manifest
    .split(/\r?\n/)
    .map((line) => /^([a-f0-9]{64})\s+\*?(.+)$/.exec(line))
    .filter((match) => match?.[2] === filename);
  if (matches.length !== 1)
    throw new Error(`Missing or ambiguous checksum for ${filename}`);
  return matches[0][1];
}
export async function verifyArchive(file, manifest, arch, version) {
  if (!architectures.includes(arch))
    throw new Error("Choose x64 or arm64 explicitly");
  const filename = `electron-v${version}-win32-${arch}.zip`;
  if (
    basename(file) !== filename ||
    (await sha256(file)) !== checksum(manifest, filename)
  ) {
    throw new Error(`Electron archive checksum mismatch: ${filename}`);
  }
}
export function makeIcon(...pngs) {
  // ICO directory with original, approved PNG art at each native size.
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  for (const [index, png] of pngs.entries()) {
    const size = png.readUInt32BE(16);
    if (size < 1 || size > 256 || png.readUInt32BE(20) !== size)
      throw new Error("Invalid square icon PNG");
    const entry = 6 + index * 16;
    header[entry] = size % 256;
    header[entry + 1] = size % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  }
  return Buffer.concat([header, ...pngs]);
}
export function stampExecutable(bytes, icon, arch, version) {
  // Resource editing deliberately produces an unsigned derivative of the verified
  // official archive. The private package records that status and its own hash.
  const executable = NtExecutable.from(bytes, { ignoreCert: true });
  const machine = arch === "x64" ? 0x8664 : arch === "arm64" ? 0xaa64 : 0;
  if (executable.newHeader.fileHeader.machine !== machine)
    throw new Error("Windows executable architecture mismatch");
  const resources = NtExecutableResource.from(executable);
  const icons = Data.IconFile.from(icon).icons.map((item) => item.data);
  const groups = Resource.IconGroupEntry.fromEntries(resources.entries);
  if (!groups.length) throw new Error("Missing Electron icon resource");
  for (const group of groups)
    Resource.IconGroupEntry.replaceIconsForResource(
      resources.entries,
      group.id,
      group.lang,
      icons,
    );
  for (const info of Resource.VersionInfo.fromEntries(resources.entries)) {
    info.setFileVersion(version);
    info.setProductVersion(version);
    for (const language of info.getAllLanguagesForStringValues())
      info.setStringValues(language, {
        ProductName: "Mallow",
        FileDescription: "Mallow desktop companion",
        OriginalFilename: "Mallow.exe",
        InternalName: "Mallow",
        CompanyName: "",
      });
    info.outputToResourceEntries(resources.entries);
  }
  resources.outputResource(executable);
  const generated = Buffer.from(executable.generate());
  const verified = NtExecutable.from(generated);
  const verifiedResources = NtExecutableResource.from(verified);
  const verifiedGroups = Resource.IconGroupEntry.fromEntries(
    verifiedResources.entries,
  );
  if (
    verified.newHeader.fileHeader.machine !== machine ||
    verifiedGroups.length !== groups.length ||
    verifiedGroups.some((group) => group.icons.length !== icons.length)
  )
    throw new Error("Could not verify generated executable resources");
  return generated;
}
async function copyCompiled(source, destination, renderer = false) {
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      await copyCompiled(
        join(source, entry.name),
        join(destination, entry.name),
        renderer,
      );
    } else if (
      entry.isFile() &&
      (renderer
        ? /^(?:pet|settings|content)\.html$|^(?:clip-index|facts|hit-masks)\.json$|^tray\.png$|^[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css|png|webp|wav|mp3|ogg)$/
        : /\.js$/
      ).test(entry.name)
    ) {
      if (entry.name !== "clip-index.json")
        await cp(join(source, entry.name), join(destination, entry.name));
    } else {
      throw new Error(`Unexpected production build entry: ${entry.name}`);
    }
  }
}
async function fileManifest(directory, prefix = "") {
  const files = {};
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    const relative = `${prefix}${entry.name}`;
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      Object.assign(files, await fileManifest(path, `${relative}/`));
    else if (entry.isFile()) files[relative] = await sha256(path);
    else throw new Error(`Unexpected package entry: ${relative}`);
  }
  return files;
}
export async function thirdPartyNotices(project = root) {
  const lock = JSON.parse(
    await readFile(join(project, "package-lock.json"), "utf8"),
  );
  const sections = [
    "Mallow third-party notices",
    "Electron runtime licenses are included in the application directory.",
  ];
  for (const [location, dependency] of Object.entries(lock.packages).sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    if (!location || dependency.dev) continue;
    if (
      !location.startsWith("node_modules/") ||
      location.split("/").includes("..")
    )
      throw new Error(`Unexpected dependency path: ${location}`);
    const directory = join(project, location);
    const pkg = JSON.parse(
      await readFile(join(directory, "package.json"), "utf8"),
    );
    if (pkg.version !== dependency.version || !dependency.license)
      throw new Error(`Dependency metadata mismatch: ${location}`);
    const licenses = (await readdir(directory, { withFileTypes: true }))
      .filter(
        (entry) =>
          entry.isFile() &&
          /^(licen[cs]e|notice|copying)(\.|$)/i.test(entry.name),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!licenses.length) throw new Error(`Missing license file: ${location}`);
    sections.push(`${pkg.name} ${dependency.version} (${dependency.license})`);
    for (const file of licenses)
      sections.push(
        `${file.name}\n${await readFile(join(directory, file.name), "utf8")}`,
      );
  }
  return `${sections.join("\n\n")}\n`;
}
export async function stageApp(dest, project = root) {
  const pkg = JSON.parse(await readFile(join(project, "package.json"), "utf8"));
  await mkdir(dest, { recursive: true });
  await writeFile(
    join(dest, "package.json"),
    JSON.stringify(
      {
        name: pkg.name,
        productName: pkg.productName,
        version: pkg.version,
        main: pkg.main,
        private: true,
      },
      null,
      2,
    ),
  );
  for (const dir of ["core", "desktop", "renderer"])
    await copyCompiled(
      join(project, "dist", dir),
      join(dest, "dist", dir),
      dir === "renderer",
    );
}
async function run() {
  const [arch, electronZip, manifestPath] = process.argv.slice(2);
  if (!architectures.includes(arch) || !electronZip || !manifestPath)
    throw new Error(
      "Usage: node tools/package-windows.mjs x64|arm64 <official Electron zip> <SHASUMS256.txt>",
    );
  const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  await verifyArchive(
    electronZip,
    await readFile(manifestPath, "utf8"),
    arch,
    pkg.devDependencies.electron,
  );
  const temp = await mkdtemp(join(tmpdir(), "mallow-package-"));
  try {
    const bundle = join(temp, "Mallow");
    const app = join(bundle, "application");
    await mkdir(app, { recursive: true });
    execFileSync("unzip", ["-q", resolve(electronZip), "-d", app]);
    const icon = makeIcon(
      await readFile(join(root, "assets/desktop/tray.png")),
      await readFile(join(root, "assets/sprites/neutral-front-proposal.png")),
    );
    const electronExe = join(app, "electron.exe");
    await writeFile(
      join(app, "Mallow.exe"),
      stampExecutable(await readFile(electronExe), icon, arch, pkg.version),
    );
    await rm(electronExe);
    await rm(join(app, "resources", "default_app.asar"), { force: true });
    await stageApp(join(app, "resources", "app"));
    await writeFile(
      join(app, "THIRD-PARTY-NOTICES.txt"),
      await thirdPartyNotices(),
    );
    await writeFile(join(app, "Mallow.ico"), icon);
    await cp(
      join(root, "tools/windows-install.ps1"),
      join(bundle, "Mallow.ps1"),
    );
    await cp(
      join(root, "tools/windows-instructions.txt"),
      join(bundle, "READ ME.txt"),
    );
    await writeFile(
      join(bundle, "manifest.json"),
      JSON.stringify(
        {
          product: pkg.productName,
          version: pkg.version,
          electron: pkg.devDependencies.electron,
          architecture: arch,
          signing: "unsigned",
          executableIcon: "Approved Mallow artwork, 16px and 64px",
          electronArchiveSHA256: await sha256(electronZip),
          files: await fileManifest(bundle),
        },
        null,
        2,
      ),
    );
    await mkdir(join(root, "release"), { recursive: true });
    const artifact = join(
      root,
      "release",
      `Mallow-${pkg.version}-win32-${arch}.zip`,
    );
    const output = join(temp, "package.zip");
    execFileSync("zip", ["-qr", output, "Mallow"], { cwd: temp });
    await cp(output, artifact, { force: false, errorOnExist: true });
    const digest = await sha256(artifact);
    await writeFile(
      `${artifact}.sha256`,
      `${digest}  ${basename(artifact)}\n`,
      { flag: "wx" },
    );
    console.log(`${artifact}\nSHA-256 ${digest}`);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await run();
