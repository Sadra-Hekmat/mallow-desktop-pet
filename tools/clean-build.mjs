import { rmSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

// Keep evidence files in dist while replacing the generated application trees.
for (const directory of ["core", "desktop", "renderer"]) {
  rmSync(fileURLToPath(new URL(`../dist/${directory}`, import.meta.url)), {
    recursive: true,
    force: true,
  });
}
