import { afterEach, describe, expect, test } from "vitest";
import { affiliateMarkup, DISCLOSURE } from "../src/ui/affiliate.ts";
import { buildCatalog } from "../src/data/catalog.ts";
import { resetFlags, setFlags } from "../src/config/flags.ts";
import { catalog, parse } from "./helpers.ts";

afterEach(() => resetFlags());

const muscles = {
  groups: [{ id: "quads", name: "Quads", major: true }],
  regions: [{ id: "vastus_lateralis", name: "Vastus lateralis", group: "quads", views: ["front"] }],
};
const exercises = {
  families: [
    {
      id: "squat",
      group: "Squat and lunge",
      reps: "6–10",
      primary_regions: ["vastus_lateralis"],
      secondary_regions: [] as string[],
      citations: [] as string[],
      mapping_status: "draft",
      variations: [{ id: "goblet-squat", name: "Goblet squat", equipment: "db", links: [] }],
    },
  ],
};
const templates = { templates: { "1": [[["squat", 3]]] } };

/** A catalog with one populated affiliate field, to prove the renderer. No real URL. */
function withAffiliate() {
  return buildCatalog({
    muscles,
    exercises,
    templates,
    equipment: {
      equipment: [
        {
          id: "db",
          name: "Adjustable dumbbells",
          affiliate: { url: "https://example.test/dumbbells", merchant: "Example & Co" },
        },
        { id: "band", name: "Resistance bands", affiliate: null },
      ],
    },
  });
}

describe("the shipped equipment data", () => {
  test("names every equipment code the exercises use", () => {
    expect(catalog.equipment.map((e) => e.id).sort()).toEqual([
      "band", "bb", "bw", "cable", "db", "machine",
    ]);
  });

  test("ships no affiliate link, because none has been chosen or verified", () => {
    for (const equipment of catalog.equipment) {
      expect(equipment.affiliate).toBeNull();
    }
  });

  test("gives every code a readable name", () => {
    for (const equipment of catalog.equipment) {
      expect(equipment.name.length).toBeGreaterThan(0);
    }
  });
});

describe("affiliateMarkup", () => {
  test("renders nothing when no equipment in the list has a link", () => {
    expect(affiliateMarkup(["db", "band"], catalog)).toBe("");
  });

  test("renders a populated link with the disclosure line", () => {
    const markup = affiliateMarkup(["db"], withAffiliate());
    const doc = parse(markup);
    expect(doc.querySelector("a")?.getAttribute("href")).toBe("https://example.test/dumbbells");
    expect(doc.textContent).toContain("Adjustable dumbbells");
    expect(doc.textContent).toContain(DISCLOSURE);
  });

  test("renders only the populated entries", () => {
    const doc = parse(affiliateMarkup(["db", "band"], withAffiliate()));
    expect(doc.querySelectorAll("a")).toHaveLength(1);
    expect(doc.textContent).not.toContain("Resistance bands");
  });

  test("renders nothing while the affiliate flag is off", () => {
    setFlags({ affiliate: false });
    expect(affiliateMarkup(["db"], withAffiliate())).toBe("");
  });

  test("marks the link sponsored and opens it safely", () => {
    const markup = affiliateMarkup(["db"], withAffiliate());
    expect(markup).toContain('rel="sponsored noopener noreferrer"');
    expect(markup).toContain('target="_blank"');
  });

  test("makes the click attributable to outbound_link_clicked", () => {
    expect(affiliateMarkup(["db"], withAffiliate())).toContain('data-action="outbound"');
  });

  test("escapes the merchant name", () => {
    expect(affiliateMarkup(["db"], withAffiliate())).toContain("Example &amp; Co");
  });

  test("ignores a code that is not in the equipment data", () => {
    expect(affiliateMarkup(["ghost"] as never, withAffiliate())).toBe("");
  });

  test("renders nothing for an empty list", () => {
    expect(affiliateMarkup([], withAffiliate())).toBe("");
  });
});

describe("the catalog", () => {
  test("still builds when no equipment file is supplied", () => {
    const built = buildCatalog({ muscles, exercises, templates });
    expect(built.equipment).toEqual([]);
  });

  test("rejects an equipment entry using an unknown code", () => {
    expect(() =>
      buildCatalog({
        muscles,
        exercises,
        templates,
        equipment: { equipment: [{ id: "ghost", name: "Ghost", affiliate: null }] },
      }),
    ).toThrow(/ghost/);
  });

  test("rejects an affiliate link that is not an https url", () => {
    expect(() =>
      buildCatalog({
        muscles,
        exercises,
        templates,
        equipment: {
          equipment: [
            { id: "db", name: "Dumbbells", affiliate: { url: "javascript:alert(1)", merchant: "X" } },
          ],
        },
      }),
    ).toThrow(/https/);
  });
});
