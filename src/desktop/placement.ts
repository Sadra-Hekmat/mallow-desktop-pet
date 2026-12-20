import {
  readFileSync,
  renameSync,
  writeFileSync,
  rmSync,
  mkdirSync,
  statSync,
} from "node:fs";
import { dirname } from "node:path";
import { requireCorner, type Corner } from "./surface";

export function loadCorner(path: string): Corner {
  try {
    if (statSync(path).size > 1024) return "bottom-right";
    const value: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (
      !value ||
      typeof value !== "object" ||
      !("version" in value) ||
      value.version !== 1 ||
      !("corner" in value)
    )
      return "bottom-right";
    return requireCorner(value.corner);
  } catch {
    return "bottom-right";
  }
}

export function saveCorner(path: string, value: unknown): Corner {
  const corner = requireCorner(value);
  mkdirSync(dirname(path), { recursive: true });
  const temp = path + ".tmp";
  try {
    writeFileSync(temp, JSON.stringify({ version: 1, corner }) + "\n", {
      mode: 0o600,
    });
    renameSync(temp, path);
    return corner;
  } finally {
    rmSync(temp, { force: true });
  }
}
