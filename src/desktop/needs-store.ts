import { randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  copyFileSync,
  fstatSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import {
  defaultNeeds,
  decodeNeeds,
  type PetNeeds,
} from "../core/behavior/needs";

// A needs snapshot and its version require far less space than this.
export const MAX_NEEDS_BYTES = 4096;

type StoredNeeds =
  | { kind: "missing" }
  | { kind: "invalid" }
  | { kind: "valid"; needs: PetNeeds };

function readNeeds(path: string): StoredNeeds {
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { kind: "missing" };
    }
    throw error;
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new Error("Needs save must be a regular file");
    if (stat.size > MAX_NEEDS_BYTES) return { kind: "invalid" };

    const bytes = Buffer.alloc(MAX_NEEDS_BYTES + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (count === 0) break;
      offset += count;
    }
    if (offset > MAX_NEEDS_BYTES) return { kind: "invalid" };

    let value: unknown;
    try {
      value = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(
          bytes.subarray(0, offset),
        ),
      );
    } catch {
      return { kind: "invalid" };
    }
    if (
      !value ||
      typeof value !== "object" ||
      Object.keys(value).length !== 2 ||
      !("version" in value) ||
      value.version !== 1 ||
      !("needs" in value)
    ) {
      return { kind: "invalid" };
    }
    const needs = decodeNeeds(value.needs);
    return needs ? { kind: "valid", needs } : { kind: "invalid" };
  } finally {
    closeSync(fd);
  }
}

export function loadNeeds(path: string): PetNeeds {
  for (const candidate of [path, path + ".bak"]) {
    try {
      const stored = readNeeds(candidate);
      if (stored.kind === "valid") return stored.needs;
    } catch {
      // A damaged or unreadable candidate must not prevent fallback.
    }
  }
  return defaultNeeds();
}

function writeAtomically(path: string, needs: PetNeeds): void {
  const temp = path + ".tmp-" + randomUUID();
  const fd = openSync(temp, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, JSON.stringify({ version: 1, needs }) + "\n");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

function preserveInvalid(path: string): void {
  // Copy on disk so even oversized invalid data is preserved byte for byte.
  // An exclusive destination guarantees earlier failed data is not overwritten.
  copyFileSync(
    path,
    path + ".invalid-" + randomUUID(),
    constants.COPYFILE_EXCL,
  );
}

export function saveNeeds(path: string, value: unknown): PetNeeds {
  const needs = decodeNeeds(value);
  if (!needs) throw new TypeError("Invalid pet needs");
  mkdirSync(dirname(path), { recursive: true });

  const primary = readNeeds(path);
  if (primary.kind === "valid") {
    const backupPath = path + ".bak";
    if (readNeeds(backupPath).kind === "invalid") preserveInvalid(backupPath);
    writeAtomically(backupPath, primary.needs);
  } else if (primary.kind === "invalid") {
    preserveInvalid(path);
  }
  writeAtomically(path, needs);
  return needs;
}
