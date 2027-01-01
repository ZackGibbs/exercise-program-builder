import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { parse } from "./helpers.ts";

/** Every page the build ships. Each one loaded Barlow from Google Fonts. */
const PAGES = ["index.html", "how-it-works.html", "privacy.html", "terms.html"];
const css = readFileSync("src/styles.css", "utf8");
const page = (name: string) => readFileSync(`src/${name}`, "utf8");

/**
 * Self-hosted since 9 November 2026. DEPLOY.md called the Google Fonts request
 * the one change to make before sending the link anywhere, and privacy.html
 * promised it. Vendored at vendor/barlow, licence recorded in ATTRIBUTIONS.md.
 */
describe("the typefaces", () => {
  test.each(PAGES)("%s asks no other site for them", (name) => {
    expect(page(name)).not.toContain("fonts.googleapis.com");
    expect(page(name)).not.toContain("fonts.gstatic.com");
  });

  /**
   * Subresources only: anything the browser fetches without being asked. The
   * citation and form guide links on the content pages point at other sites by
   * design, and a link nobody has clicked costs a reader nothing.
   */
  test.each(PAGES)("%s fetches nothing from a third party", (name) => {
    const doc = parse(page(name));
    const fetched = [...doc.querySelectorAll("link[href], script[src], img[src], iframe[src], source[src], embed[src], object[data]")];
    const hosts = fetched
      .map((el) => el.getAttribute("href") ?? el.getAttribute("src") ?? el.getAttribute("data") ?? "")
      .filter((url) => /^(https?:)?\/\//.test(url))
      .map((url) => new URL(url, "https://example.test").host);
    expect(hosts).toEqual([]);
  });

  test("the stylesheet declares both families itself", () => {
    const families = [...css.matchAll(/@font-face\s*{[^}]*font-family:\s*"?([^";]+)"?/g)]
      .map((m) => (m[1] ?? "").trim());
    expect(new Set(families)).toEqual(new Set(["Barlow", "Barlow Condensed"]));
  });

  test("every declared face points at a file this repo ships", () => {
    const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => (m[1] ?? "").replace(/["']/g, ""));
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(url, "a font url must be local").not.toMatch(/^(https?:)?\/\//);
      expect(() => readFileSync(`src/${url.replace(/^\.\//, "")}`)).not.toThrow();
    }
  });

  test("each face loads without blocking the first paint", () => {
    const blocks = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) expect(block).toContain("font-display: swap");
  });

  test("privacy.html no longer promises to serve them itself one day", () => {
    expect(page("privacy.html")).not.toContain("Google Fonts");
    expect(page("privacy.html")).not.toContain("intend to");
  });

  test("the licence is recorded where the anatomy licence is", () => {
    const attributions = readFileSync("docs/ATTRIBUTIONS.md", "utf8");
    expect(attributions).toContain("Barlow");
    expect(attributions).toContain("SIL Open Font License");
    expect(() => readFileSync("vendor/barlow/LICENSE", "utf8")).not.toThrow();
  });
});
