import { describe, expect, test } from "vitest";
import { howToMarkup } from "../src/ui/howto.ts";
import { dayColumnsMarkup } from "../src/ui/days.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Program } from "../src/types.ts";

/**
 * The 11 rungs with a Strength Level page of their own, approved by Zack on
 * 9 November 2026 from docs/link-review-2026-11-09.md. Every other rung keeps
 * the family guide, because no page exists to link to.
 */
const RUNG_GUIDES: Array<[string, string, string]> = [
  ["squat", "bodyweight-squat", "/exercises/bodyweight-squat"],
  ["squat", "hack-squat", "/exercises/hack-squat"],
  ["hinge", "hex-bar-deadlift", "/exercises/hex-bar-deadlift"],
  ["hinge", "sumo-deadlift", "/exercises/sumo-deadlift"],
  ["hpush", "dumbbell-bench-press", "/exercises/dumbbell-bench-press"],
  ["vpull", "lat-pulldown", "/exercises/lat-pulldown"],
  ["shrug", "barbell-shrug", "/exercises/barbell-shrug"],
  ["curl", "dumbbell-curl", "/exercises/dumbbell-curl"],
  ["triext", "close-grip-bench-press", "/exercises/close-grip-bench-press"],
  ["legcurl", "lying-leg-curl", "/exercises/lying-leg-curl"],
  ["calf", "seated-calf-raise", "/exercises/seated-calf-raise"],
];

const row = (family: string, variation: string): Program => [[{ family, variation, sets: 3 }]];

describe("a rung with its own guide", () => {
  test.each(RUNG_GUIDES)("%s / %s carries it in the data", (familyId, variationId, path) => {
    const links = catalog.variationById(familyId, variationId)?.links ?? [];
    const guide = links.find((l) => l.type === "article");
    expect(guide, `${familyId}/${variationId}`).toBeDefined();
    expect(new URL(guide?.url ?? "https://x.test").pathname).toBe(path);
    expect(guide?.verified_on).toBe("2026-11-09");
    expect(guide?.source).toBe("Strength Level");
  });

  test.each(RUNG_GUIDES)("%s / %s is what the how-to shows", (familyId, variationId, path) => {
    const name = catalog.variationById(familyId, variationId)?.name ?? "";
    const doc = parse(howToMarkup(familyId, catalog, name, variationId));
    const href = doc.querySelector(".links.form a")?.getAttribute("href") ?? "";
    expect(new URL(href).pathname).toBe(path);
  });

  test.each(RUNG_GUIDES)("%s / %s needs no pattern note", (familyId, variationId) => {
    const name = catalog.variationById(familyId, variationId)?.name ?? "";
    const doc = parse(howToMarkup(familyId, catalog, name, variationId));
    expect(doc.querySelector(".pattern-note")).toBeNull();
  });

  test("shows through the day column, which is where a reader meets it", () => {
    const markup = dayColumnsMarkup(row("hpush", "dumbbell-bench-press"), catalog, settings, "hpush");
    const href = parse(markup).querySelector(".howto .links.form a")?.getAttribute("href") ?? "";
    expect(href).toContain("dumbbell-bench-press");
  });
});

describe("a rung without one", () => {
  test("falls back to the family guide", () => {
    const doc = parse(howToMarkup("hpush", catalog, "Push-up", "push-up"));
    const href = doc.querySelector(".links.form a")?.getAttribute("href") ?? "";
    expect(new URL(href).pathname).toBe("/exercises/bench-press");
  });

  test("still says the guide is about the pattern", () => {
    const doc = parse(howToMarkup("hpush", catalog, "Push-up", "push-up"));
    expect(doc.querySelector(".pattern-note")?.textContent).toContain("pattern");
  });

  test("keeps the family's video, which stays on the family", () => {
    const doc = parse(howToMarkup("hpush", catalog, "Dumbbell bench press", "dumbbell-bench-press"));
    expect(doc.querySelector(".links.watch a")).not.toBeNull();
  });
});

describe("the rung guides as a set", () => {
  test("are the only variation links in the whole catalog", () => {
    const carrying = catalog.families.flatMap((f) =>
      f.variations.filter((v) => v.links.length > 0).map((v) => `${f.id}/${v.id}`),
    );
    expect(carrying.sort()).toEqual(RUNG_GUIDES.map(([f, v]) => `${f}/${v}`).sort());
  });

  test("carry exactly one link each, since only the guide is per rung", () => {
    for (const [familyId, variationId] of RUNG_GUIDES) {
      expect(catalog.variationById(familyId, variationId)?.links).toHaveLength(1);
    }
  });

  test("never duplicate the url their own family already points at", () => {
    for (const [familyId, variationId] of RUNG_GUIDES) {
      const familyGuide = catalog.familyById.get(familyId)?.links
        .find((l) => l.type === "article")?.url;
      const rungGuide = catalog.variationById(familyId, variationId)?.links[0]?.url;
      expect(rungGuide, `${familyId}/${variationId}`).not.toBe(familyGuide);
    }
  });
});
