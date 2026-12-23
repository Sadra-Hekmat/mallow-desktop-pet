import { defineConfig } from "vite";
import { resolve } from "node:path";
import manifest from "./assets/atlases/clips.json";
import facts from "./assets/content/facts.json";

export default defineConfig({
  root: "src/renderer",
  base: "./",
  publicDir: resolve("assets/desktop"),
  plugins: [
    {
      name: "companion-clip-index",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "clip-index.json",
          source: JSON.stringify(manifest.clips.map((clip) => clip.id)),
        });
        this.emitFile({
          type: "asset",
          fileName: "facts.json",
          source: JSON.stringify(facts),
        });
      },
    },
  ],
  build: {
    outDir: "../../dist/renderer",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        pet: resolve("src/renderer/pet.html"),
        settings: resolve("src/renderer/settings.html"),
        content: resolve("src/renderer/content.html"),
      },
    },
  },
});
