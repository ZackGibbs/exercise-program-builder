import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { shellMarkup } from "../src/main.ts";
import { catalog } from "./helpers.ts";

import { join } from "node:path";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const page = () => read("src/how-it-works.html");

/**
 * The three sources SPEC.md names for the evidence layer. Each was confirmed
 * against NCBI's eutils records and each doi was opened in a browser on
 * 8 Nov 2026. CLAUDE.md forbids a url that was not fetched and confirmed.
 */
const SOURCES = [
  { doi: "10.1080/02640414.2016.1210197", pmid: "27433992", year: "2017" },
  { doi: "10.1007/s40279-016-0543-8", pmid: "27102172", year: "2016" },
  { doi: "10.1007/s40279-025-02344-w", pmid: "41343037", year: "2026" },
];

describe("the How this works page", () => {
  test("ships, so the build serves it", () => {
    expect(read("vite.config.ts")).toContain("how-it-works.html");
  });

  test("carries every source with a doi link and its PubMed id", () => {
    const html = page();
    for (const source of SOURCES) {
      expect(html, `doi ${source.doi}`).toContain(`https://doi.org/${source.doi}`);
      expect(html, `pmid ${source.pmid}`).toContain(source.pmid);
    }
  });

  test("explains the two rules the volume math actually follows", () => {
    const html = page();
    expect(html).toContain("half a set");
    expect(html).toContain("once per muscle group");
  });

  test("reports how many mappings are cited and how many are still draft", () => {
    const html = page();
    const cited = catalog.families.filter((f) => f.citations.length > 0).length;
    const draft = catalog.families.length - cited;
    expect(html).toMatch(/draft/i);
    // The counts are written into the copy, so the page cannot quietly drift
    // from the data the way it would if it only said "some".
    expect(html).toContain(`${cited} of the ${catalog.families.length}`);
    expect(html).toContain(`other ${draft}`);
  });

  test("keeps the medical note and a way back to the builder", () => {
    const html = page();
    expect(html).toContain("General education, not medical advice.");
    expect(html).toContain('href="/"');
  });

  test("is reachable from the builder, or nobody will ever read it", () => {
    expect(shellMarkup()).toContain('href="/how-it-works.html"');
  });

  test("links out safely, since every source is another site", () => {
    const html = page();
    const external = [...html.matchAll(/<a [^>]*href="https:\/\/[^"]+"[^>]*>/g)].map((m) => m[0]);
    expect(external.length).toBeGreaterThan(0);
    for (const anchor of external) {
      expect(anchor, anchor).toContain('rel="noopener noreferrer"');
    }
  });
});
