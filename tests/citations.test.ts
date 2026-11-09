import { describe, expect, test } from "vitest";
import { catalog } from "./helpers.ts";

/**
 * The citations approved on 8 November 2026, from
 * docs/citation-review-2026-11-08.md. Each is an open-access PubMed Central
 * record whose abstract was read before it was proposed.
 */
const CITED = [
  "squat", "lunge", "hinge", "hipthrust", "hpush", "incline", "dip", "vpush",
  "vpull", "hpull", "latraise", "curl", "legcurl", "calf", "adductor",
  "hipabduct", "antiext", "trunkflex", "carry",
];

/**
 * Families the search found no honest source for. A weak citation that implies
 * more than it shows is worse than none, so these stay draft.
 */
const UNCITED = ["backext", "fly", "shrug", "reardelt", "triext", "legext", "antirot"];

describe("the approved citations", () => {
  test("cover every family exactly once", () => {
    expect([...CITED, ...UNCITED].sort()).toEqual([...catalog.families.map((f) => f.id)].sort());
  });

  test.each(CITED)("%s carries a citation and is no longer draft", (id) => {
    const family = catalog.familyById.get(id);
    expect(family?.citations.length).toBeGreaterThan(0);
    expect(family?.mapping_status.startsWith("draft")).toBe(false);
  });

  test.each(UNCITED)("%s has no citation and stays draft", (id) => {
    const family = catalog.familyById.get(id);
    expect(family?.citations).toEqual([]);
    expect(family?.mapping_status.startsWith("draft")).toBe(true);
  });

  test("every citation names the PubMed Central record it came from", () => {
    for (const family of catalog.families) {
      for (const citation of family.citations) {
        expect(citation, family.id).toMatch(/^PMC\d+, .+/);
      }
    }
  });
});

describe("the region lists", () => {
  test("never name the same region as both primary and secondary", () => {
    for (const family of catalog.families) {
      const both = family.primary_regions.filter((r) => family.secondary_regions.includes(r));
      expect(both, family.id).toEqual([]);
    }
  });

  test("still count the soleus as a primary region of the calf raise", () => {
    expect(catalog.familyById.get("calf")?.primary_regions).toContain("soleus");
  });
});
