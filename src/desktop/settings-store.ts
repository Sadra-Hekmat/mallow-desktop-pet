import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  constants,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  lstatSync,
  existsSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  decodeSettings,
  defaultSettings,
  validateSettingsPatch,
  type UserSettings,
} from "../core/settings";
import { loadCorner } from "./placement";
import { loadPlaySettings } from "./play-settings";

function read(path: string, migrate = false): UserSettings | null {
  let value: unknown;
  try {
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size > 16384) return null;
    value = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(path)),
    );
  } catch {
    return null;
  }
  const settings = decodeSettings(value);
  if (migrate && settings && !Object.hasOwn(value as object, "reducedMotion"))
    atomic(path, settings);
  return settings;
}

function preserve(path: string): void {
  try {
    if (!lstatSync(path).isFile()) return;
    copyFileSync(
      path,
      path + ".invalid-" + randomUUID(),
      constants.COPYFILE_EXCL,
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function atomic(path: string, value: UserSettings): void {
  const temp = path + ".tmp-" + randomUUID();
  try {
    writeFileSync(temp, JSON.stringify({ version: 1, ...value }) + "\n", {
      mode: 0o600,
      flag: "wx",
      flush: true,
    });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export class SettingsStore {
  private readonly path: string;
  private settings: UserSettings;

  constructor(root: string) {
    this.path = join(root, "settings.json");
    const current = read(this.path, true);
    const backup = read(this.path + ".bak", true);
    // Legacy files are migration inputs once only; damaged canonical files must
    // not re-enable a preference that the recipient previously disabled.
    const hasCanonical =
      existsSync(this.path) || existsSync(this.path + ".bak");
    this.settings =
      current ??
      backup ??
      (hasCanonical
        ? {
            ...defaultSettings(),
            cursorPlay: false,
            pounceEnabled: false,
            clickReactions: false,
            peekFrequency: "off",
            remindersEnabled: false,
          }
        : {
            ...defaultSettings(),
            ...loadPlaySettings(join(root, "play-settings.json")),
            corner: loadCorner(join(root, "placement.json")),
          });
    if (!current) this.commit(this.settings);
  }

  get(): UserSettings {
    return { ...this.settings };
  }

  update(patch: unknown): UserSettings {
    const next = { ...this.settings, ...validateSettingsPatch(patch) };
    if (JSON.stringify(next) !== JSON.stringify(this.settings))
      this.commit(next);
    return this.get();
  }

  private commit(next: UserSettings): void {
    mkdirSync(dirname(this.path), { recursive: true });
    const current = read(this.path);
    if (!current) preserve(this.path);
    const backup = this.path + ".bak";
    const previous = read(backup);
    if (!previous) preserve(backup);
    if (current || !previous) atomic(backup, current ?? next);
    atomic(this.path, next);
    this.settings = next;
  }
}
