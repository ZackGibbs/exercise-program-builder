import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { contentPageMarkup } from "../src/ui/contentPage.ts";
import { shellMarkup } from "../src/main.ts";
import { parse } from "./helpers.ts";

const read = (name: string) => readFileSync(name, "utf8");
const PAGES = ["index.html", "how-it-works.html", "privacy.html", "terms.html", "attributions.html"];

/**
 * The site serves two third-party works to every visitor: the anatomy figures,
 * derived from Open Muscle Map under MIT, and the Barlow woff2 files under the
 * OFL. Both licences require their notice to travel with what is distributed,
 * and ATTRIBUTIONS.md ships nowhere, so until 9 November 2026 the deployed site
 * carried neither. This page is where they now live.
 */
describe("the attributions page", () => {
  const page = () => read("src/attributions.html");

  test("carries the anatomy licence's own copyright line, not a paraphrase", () => {
    const licence = read("vendor/open-muscle-map/LICENSE");
    const copyright = licence.split("\n").find((l) => l.startsWith("Copyright")) ?? "";
    expect(copyright).not.toBe("");
    expect(page()).toContain(copyright.trim());
  });

  test("carries the font licence's own copyright line", () => {
    const licence = read("vendor/barlow/LICENSE");
    const copyright = licence.split("\n").find((l) => l.startsWith("Copyright")) ?? "";
    expect(copyright).not.toBe("");
    expect(page()).toContain(copyright.trim());
  });

  // Read as text, not as source: an ampersand in the licence is escaped in the
  // markup, which is correct, so the raw html does not contain the clause.
  const text = () => parse(page()).textContent ?? "";

  test("includes the MIT permission notice in full, which is what MIT asks for", () => {
    expect(text()).toContain("Permission is hereby granted, free of charge");
    expect(text()).toContain("WITHOUT WARRANTY OF ANY KIND");
  });

  test("includes the OFL itself, not just its name", () => {
    expect(text()).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(text()).toContain("PERMISSION & CONDITIONS");
  });

  test("reproduces each licence whole, not an excerpt", () => {
    const mit = readFileSync("vendor/open-muscle-map/LICENSE", "utf8").trim();
    const ofl = readFileSync("vendor/barlow/LICENSE", "utf8").trim();
    expect(text()).toContain(mit);
    expect(text()).toContain(ofl);
  });

  test("says what each work is used for, so the notice is not a bare legal dump", () => {
    const text = parse(page()).textContent ?? "";
    expect(text).toContain("Open Muscle Map");
    expect(text).toContain("Barlow");
    expect(text).toMatch(/figure|anatomy|muscle map/i);
  });

  test("names where the unmodified sources live in the repo", () => {
    expect(page()).toContain("vendor/open-muscle-map");
    expect(page()).toContain("vendor/barlow");
  });
});

describe("every page reaches the notices", () => {
  test.each(PAGES)("%s links to the attributions page", (name) => {
    expect(read(`src/${name}`) + shellMarkup()).toContain('href="/attributions.html"');
  });

  test("the builder itself does, since it is what serves the fonts and figures", () => {
    const hrefs = [...parse(shellMarkup()).querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/attributions.html");
    expect(hrefs).toContain("/privacy.html");
    expect(hrefs).toContain("/terms.html");
  });

  test("so do the content page templates the exercise pages will use", () => {
    const doc = parse(contentPageMarkup({ title: "Squat", body: "<p>x</p>" }));
    const hrefs = [...doc.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/attributions.html");
  });
});

/**
 * A no-warranty clause is not a limitation of liability, and a tool that tells
 * people to put a loaded barbell on their back should carry both.
 */
describe("the terms", () => {
  const terms = () => read("src/terms.html");

  test("limit liability, which the no-warranty clause does not do", () => {
    expect(terms()).toContain("Limitation of liability");
  });

  test("say that training carries risk and that the reader accepts it", () => {
    expect(terms()).toMatch(/assume|assumption/i);
    expect(terms()).toContain("risk");
  });

  test("disclaim the sites they link out to", () => {
    expect(terms()).toMatch(/link/i);
    expect(terms()).toMatch(/do not control|no control/i);
  });

  test("name a governing law rather than leaving it unsaid", () => {
    expect(terms()).toMatch(/governing law/i);
    expect(terms()).toContain("Colorado");
  });

  test("leave no placeholder behind, which would read as a real clause", () => {
    expect(terms()).not.toMatch(/\[[A-Z ]{4,}\]/);
    expect(terms()).not.toContain("This is unfinished");
  });

  test("keep the medical disclaimer they already had", () => {
    expect(terms()).toContain("not medical advice");
  });
});
