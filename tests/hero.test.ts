import { describe, expect, test } from "vitest";
import { heroMarkup, heroStats, heroStatsMarkup } from "../src/ui/hero.ts";
import { catalog, parse } from "./helpers.ts";

/**
 * Hero option A, chosen by Zack on 9 November 2026. The counts are the thing
 * this builder has that a generic program app does not, so they are the hero.
 * Every one is read from the catalog: a figure typed into the copy would be
 * wrong the first time a family or a citation is added.
 */
describe("the hero's numbers", () => {
  test("come from the data, never from the copy", () => {
    const stats = heroStats(catalog);
    const studies = new Set(
      catalog.families.flatMap((f) => f.citations.map((c) => c.split(",")[0])),
    );
    expect(stats.map((s) => s.value)).toEqual([
      String(catalog.regions.length),
      String(catalog.families.reduce((n, f) => n + f.variations.length, 0)),
      String(studies.size),
      "0",
    ]);
  });

  test("name the pattern count in the exercises label, from the data too", () => {
    const stats = heroStats(catalog);
    expect(stats[1]?.label).toContain(`${catalog.families.length} patterns`);
  });

  test("every one carries a label, so no number stands unexplained", () => {
    for (const stat of heroStats(catalog)) {
      expect(stat.label.length, stat.value).toBeGreaterThan(4);
    }
  });
});

describe("the hero", () => {
  const doc = () => parse(heroMarkup(catalog));

  // Changed on 13 November 2026. The old question spoke only to someone who
  // already had a program; the page also hands a newcomer a solid week, and
  // the headline now promises the thing both of them want.
  test("leads with the outcome, for someone with a program and someone without", () => {
    expect(doc().querySelector("h1")?.textContent)
      .toBe("A full week of training, with every muscle accounted for.");
  });

  test("says in the supporting line that a ready-made week is one of the two ways in", () => {
    expect(doc().querySelector(".lede")?.textContent).toBe(
      "Start from a ready-made week or build your own. Every set lands on the muscle map, so you can see what is covered and what is not.",
    );
  });

  test("keeps exactly one h1, so the page has one document title", () => {
    expect(doc().querySelectorAll("h1")).toHaveLength(1);
  });

  test("sends the first button to the controls and the second to the explainer", () => {
    const links = [...doc().querySelectorAll("a")];
    expect(links[0]?.getAttribute("href")).toBe("#controls");
    expect(links[0]?.textContent).toBe("Make it yours");
    expect(links[1]?.getAttribute("href")).toBe("/how-it-works.html");
  });

  // The counts left the hero for the foot of the page when the score arrived
  // beside the headline; they are their own markup now.
  test("prints each number with its label beside it", () => {
    const text = parse(heroStatsMarkup(catalog)).textContent ?? "";
    for (const stat of heroStats(catalog)) {
      expect(text).toContain(stat.value);
      expect(text).toContain(stat.label);
    }
  });

  test("marks the stats as a list, so they are not read as one run-on sentence", () => {
    expect(parse(heroStatsMarkup(catalog)).querySelectorAll("ul li")).toHaveLength(heroStats(catalog).length);
  });

  test("says what it is above the headline, for anyone who landed cold", () => {
    expect(doc().textContent).toContain("Science-backed strength programming");
  });
});
