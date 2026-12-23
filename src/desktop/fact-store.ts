import { randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  copyFileSync,
  fstatSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import {
  defaultFactState,
  decodeFactState,
  type FactState,
} from "../core/content/facts";

const MAX_BYTES = 16_384;
function read(path: string): { state: FactState; bytes: Buffer } | null {
  let fd: number;
  try {
    if (!lstatSync(path).isFile()) return null;
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  } catch {
    return null;
  }
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BYTES) return null;
    const buffer = Buffer.alloc(MAX_BYTES + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (!count) break;
      offset += count;
    }
    if (offset > MAX_BYTES) return null;
    const bytes = buffer.subarray(0, offset);
    const parsed: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("version" in parsed) ||
      parsed.version !== 1
    )
      return null;
    const state = decodeFactState(parsed);
    return state ? { state, bytes } : null;
  } catch {
    return null;
  } finally {
    closeSync(fd);
  }
}

export function loadFactState(path: string, now = Date.now()): FactState {
  return (
    read(path)?.state ?? read(path + ".bak")?.state ?? defaultFactState(now)
  );
}

export function saveFactState(path: string, value: unknown): FactState {
  const state = decodeFactState(value);
  if (!state) throw new TypeError("Invalid fact state");
  mkdirSync(dirname(path), { recursive: true });
  const old = read(path);
  if (old) {
    if (!read(path + ".bak")) preserveInvalid(path + ".bak");
    atomic(path + ".bak", old.bytes);
  } else preserveInvalid(path);
  atomic(path, Buffer.from(JSON.stringify({ version: 1, ...state }) + "\n"));
  return state;
}

function preserveInvalid(path: string) {
  try {
    if (lstatSync(path).isFile())
      copyFileSync(
        path,
        path + ".invalid-" + randomUUID(),
        constants.COPYFILE_EXCL,
      );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function atomic(path: string, bytes: Buffer): void {
  const tmp = path + ".tmp-" + randomUUID();
  try {
    const fd = openSync(tmp, "wx", 0o600);
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}
