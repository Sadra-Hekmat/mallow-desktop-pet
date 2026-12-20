import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  root: "src/renderer",
  base: "./",
  publicDir: resolve("assets/desktop"),
  build: {
    outDir: "../../dist/renderer",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        pet: resolve("src/renderer/pet.html"),
        settings: resolve("src/renderer/settings.html"),
      },
    },
  },
});
