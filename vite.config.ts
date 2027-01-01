import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const here = import.meta.dirname;
const pages = resolve(here, "src");

export default defineConfig({
  // The pages live beside the code, so the site is served from src.
  root: pages,
  build: {
    outDir: resolve(here, "dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(pages, "index.html"),
        howItWorks: resolve(pages, "how-it-works.html"),
        privacy: resolve(pages, "privacy.html"),
        attributions: resolve(pages, "attributions.html"),
        terms: resolve(pages, "terms.html"),
      },
    },
  },
  test: { root: here, environment: "jsdom" },
});
