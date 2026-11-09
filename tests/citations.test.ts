import { describe, expect, test } from "vitest";
import { catalog } from "./helpers.ts";

/**
 * The citations approved on 8 and 9 November 2026, from
 * docs/citation-review-2026-11-08.md and docs/citation-review-2026-11-09.md.
 * Each is an open-access PubMed Central record whose abstract was read before
 * it was proposed. The last two arrived with the families added on 9 November
 * so that every drawn region can be trained.
 */
const CITED = [
  "squat", "lunge", "hinge", "hipthrust", "hpush", "incline", "dip", "vpush",
  "vpull", "hpull", "latraise", "curl", "legcurl", "calf", "adductor",
  "hipabduct", "antiext", "trunkflex", "carry", "legext", "antirot", "backext",
  "wristext", "tibraise",
];

/**
 * Families two search passes found no honest source for. A weak citation that
 * implies more than it shows is worse than none, so these stay draft. The work
 * is finished, not pending, which is what their status now says.
 */
const UNCITED = ["fly", "shrug", "reardelt", "triext"];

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

  test("say why each draft family is draft, rather than that it needs citations", () => {
    for (const id of UNCITED) {
      const status = catalog.familyById.get(id)?.mapping_status ?? "";
      expect(status, id).not.toContain("needs citations");
      expect(status.length, id).toBeGreaterThan("draft: ".length);
    }
  });

  test("record that the triceps source exists and was left unused on purpose", () => {
    expect(catalog.familyById.get("triext")?.mapping_status).toContain("not open access");
  });

  test("carry both squat sources, since the first one measures no glutes", () => {
    expect(catalog.familyById.get("squat")?.citations.length).toBe(2);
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

/**
 * The secondary regions the 8 November citations did not cover, settled on
 * 9 November. See docs/mapping-review-2026-11-09.md. Three found sources; the
 * fourth, the serratus in the plank family, found none in two passes and was
 * dropped rather than carried uncited.
 */
describe("the uncited secondaries", () => {
  test("give the overhead press a triceps source and a serratus source", () => {
    const citations = catalog.familyById.get("vpush")?.citations ?? [];
    expect(citations).toHaveLength(3);
    expect(citations.some((c) => c.includes("PMC13551356"))).toBe(true);
    expect(citations.some((c) => c.includes("PMC9781216"))).toBe(true);
  });

  test("give the plank family an obliques source", () => {
    const citations = catalog.familyById.get("antiext")?.citations ?? [];
    expect(citations).toHaveLength(2);
    expect(citations.some((c) => c.includes("PMC7345922"))).toBe(true);
  });

  test("stop the plank family claiming the serratus, which no source covers", () => {
    expect(catalog.familyById.get("antiext")?.secondary_regions).toEqual(["obliques"]);
  });

  test("leave the serratus reachable through the overhead press", () => {
    const named = catalog.families.filter((f) => f.secondary_regions.includes("serratus"));
    expect(named.map((f) => f.id)).toEqual(["vpush"]);
  });
});
