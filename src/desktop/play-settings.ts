import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";

import type { PeekFrequency } from "../core/movement/edges";

export function requirePeekFrequency(value: unknown): PeekFrequency {
  if (value !== "off" && value !== "occasional" && value !== "frequent")
    throw new TypeError("Invalid peek frequency");
  return value;
}

export type PlaySettings = {
  cursorPlay: boolean;
  focusMode: boolean;
  clickReactions: boolean;
  peekFrequency: PeekFrequency;
};

function decode(value: unknown): PlaySettings | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("cursorPlay" in value) ||
    !("focusMode" in value) ||
    typeof value.cursorPlay !== "boolean" ||
    typeof value.focusMode !== "boolean" ||
    ("clickReactions" in value && typeof value.clickReactions !== "boolean")
  )
    return null;
  let peekFrequency: PeekFrequency = "occasional";
  if ("peekFrequency" in value) {
    try {
      peekFrequency = requirePeekFrequency(value.peekFrequency);
    } catch {
      return null;
    }
  }
  return {
    peekFrequency,
    cursorPlay: value.cursorPlay,
    focusMode: value.focusMode,
    clickReactions:
      "clickReactions" in value ? (value.clickReactions as boolean) : true,
  };
}

export function loadPlaySettings(path: string): PlaySettings {
  try {
    if (statSync(path).size <= 1024) {
      const value: unknown = JSON.parse(readFileSync(path, "utf8"));
      if (
        value &&
        typeof value === "object" &&
        "version" in value &&
        value.version === 1
      ) {
        const settings = decode(value);
        if (settings) return settings;
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return {
        cursorPlay: true,
        focusMode: false,
        clickReactions: true,
        peekFrequency: "occasional",
      };
  }
  // An unreadable preference may have contained an opt-out.
  return {
    cursorPlay: false,
    focusMode: false,
    clickReactions: false,
    peekFrequency: "off",
  };
}

export function savePlaySettings(path: string, value: unknown): PlaySettings {
  const settings = decode(value);
  if (!settings) throw new TypeError("Invalid cursor play settings");
  mkdirSync(dirname(path), { recursive: true });
  const temp = path + ".tmp-" + randomUUID();
  try {
    writeFileSync(temp, JSON.stringify({ version: 1, ...settings }) + "\n", {
      mode: 0o600,
      flag: "wx",
    });
    renameSync(temp, path);
    return settings;
  } finally {
    rmSync(temp, { force: true });
  }
}
