import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    outDir: "dist",
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        howItWorks: resolve(import.meta.dirname, "how-it-works.html"),
        privacy: resolve(import.meta.dirname, "privacy.html"),
        attributions: resolve(import.meta.dirname, "attributions.html"),
        terms: resolve(import.meta.dirname, "terms.html"),
      },
    },
  },
  test: { environment: "jsdom" },
});
