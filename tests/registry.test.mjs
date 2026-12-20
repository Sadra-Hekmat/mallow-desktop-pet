import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

test("all renderer pages have a desktop entry, Vite input and screen registry row", () => {
  const files = readdirSync("src/renderer")
    .filter((name) => name.endsWith(".html"))
    .sort();
  const registry = readFileSync("CLAUDE.md", "utf8");
  const rows = [...registry.matchAll(/^\| `([^\x60]+\.html)` \|/gm)].map(
    (match) => match[1],
  );
  assert.deepEqual(rows.sort(), files);
  for (const path of ["src/desktop/main.ts", "vite.config.ts"]) {
    const source = readFileSync(path, "utf8");
    for (const file of files)
      assert.ok(source.includes("/" + file), path + " is missing " + file);
  }
});
