import { describe, expect, test } from "vitest";
import { buildCatalog, CatalogError, loadCatalog } from "../src/data/catalog.ts";

const validMuscles = {
  groups: [
    { id: "quads", name: "Quads", major: true },
    { id: "calves", name: "Calves", major: true },
  ],
  regions: [
    { id: "vastus_lateralis", name: "Vastus lateralis", group: "quads", views: ["front"] },
    { id: "soleus", name: "Soleus", group: "calves", views: ["back"] },
  ],
};

const squat = {
  id: "squat",
  group: "Squat and lunge",
  reps: "6–10",
  primary_regions: ["vastus_lateralis"],
  secondary_regions: [] as string[],
  citations: [] as string[],
  mapping_status: "draft",
  variations: [
    { id: "bodyweight-squat", name: "Bodyweight squat", equipment: "bw", links: [] },
    { id: "goblet-squat", name: "Goblet squat", equipment: "db", links: [] },
  ],
};

const validExercises = { families: [squat] };
const validTemplates = { templates: { "1": [[["squat", 3]]] } };
const valid = { muscles: validMuscles, exercises: validExercises, templates: validTemplates };

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe("the shipped data", () => {
  test("loads", () => {
    const c = loadCatalog();
    expect(c.groups).toHaveLength(19);
    expect(c.regions).toHaveLength(30);
    expect(c.families).toHaveLength(24);
    expect(c.patternGroups).toEqual([
      "Squat and lunge", "Hinge", "Push", "Pull", "Shoulders",
      "Arms", "Leg accessories", "Core and carries",
    ]);
  });

  test("has every region mapped to a real group", () => {
    const c = loadCatalog();
    for (const r of c.regions) expect(c.groupById.has(r.group)).toBe(true);
  });

  test("has every family region id pointing at a real region", () => {
    const c = loadCatalog();
    for (const f of c.families)
      for (const id of [...f.primary_regions, ...f.secondary_regions])
        expect(c.regionById.has(id)).toBe(true);
  });

  test("has every template family id pointing at a real family", () => {
    const c = loadCatalog();
    for (const days of Object.values(c.templates))
      for (const day of days)
        for (const [id] of day) expect(c.familyById.has(id)).toBe(true);
  });

  test("ignores the _note keys", () => {
    const c = loadCatalog();
    expect(c.groupById.has("_note")).toBe(false);
    expect(c.familyById.has("_note")).toBe(false);
  });
});

describe("lookups", () => {
  test("groupOfRegion returns the region's parent group", () => {
    expect(buildCatalog(valid).groupOfRegion("vastus_lateralis").name).toBe("Quads");
  });

  test("groupOfRegion throws on an unknown region", () => {
    expect(() => buildCatalog(valid).groupOfRegion("ghost")).toThrow(CatalogError);
  });

  test("regionsOfGroup returns every region in the group, in data order", () => {
    expect(buildCatalog(valid).regionsOfGroup("quads").map((r) => r.id)).toEqual(["vastus_lateralis"]);
    expect(buildCatalog(valid).regionsOfGroup("ghost")).toEqual([]);
  });

  test("variationById finds a variation inside its family only", () => {
    const c = buildCatalog(valid);
    expect(c.variationById("squat", "goblet-squat")?.name).toBe("Goblet squat");
    expect(c.variationById("squat", "ghost")).toBeUndefined();
    expect(c.variationById("ghost", "goblet-squat")).toBeUndefined();
  });
});

describe("validation", () => {
  test("rejects duplicate group ids", () => {
    const muscles = clone(validMuscles);
    muscles.groups.push({ id: "quads", name: "Quads again", major: false });
    expect(() => buildCatalog({ ...valid, muscles })).toThrow(/quads/);
  });

  test("rejects duplicate region ids", () => {
    const muscles = clone(validMuscles);
    muscles.regions.push({ id: "soleus", name: "Soleus again", group: "calves", views: ["back"] });
    expect(() => buildCatalog({ ...valid, muscles })).toThrow(/soleus/);
  });

  test("rejects a region pointing at an unknown group", () => {
    const muscles = clone(validMuscles);
    muscles.regions[0]!.group = "ghost";
    expect(() => buildCatalog({ ...valid, muscles })).toThrow(/ghost/);
  });

  test("rejects duplicate family ids", () => {
    const exercises = { families: [clone(squat), clone(squat)] };
    expect(() => buildCatalog({ ...valid, exercises })).toThrow(/squat/);
  });

  test("rejects a variation id duplicated inside one family", () => {
    const exercises = clone(validExercises);
    exercises.families[0]!.variations[1]!.id = "bodyweight-squat";
    expect(() => buildCatalog({ ...valid, exercises })).toThrow(/bodyweight-squat/);
  });

  test("rejects a family pointing at an unknown region", () => {
    const exercises = clone(validExercises);
    exercises.families[0]!.primary_regions = ["ghost"];
    expect(() => buildCatalog({ ...valid, exercises })).toThrow(/ghost/);
  });

  test("rejects a family whose secondary region is unknown", () => {
    const exercises = clone(validExercises);
    exercises.families[0]!.secondary_regions = ["ghost"];
    expect(() => buildCatalog({ ...valid, exercises })).toThrow(/ghost/);
  });

  test("rejects a template naming an unknown family", () => {
    const templates = { templates: { "1": [[["ghost", 3]]] } };
    expect(() => buildCatalog({ ...valid, templates })).toThrow(/ghost/);
  });

  test("every rejection is a CatalogError", () => {
    const muscles = clone(validMuscles);
    muscles.regions[0]!.group = "ghost";
    expect(() => buildCatalog({ ...valid, muscles })).toThrow(CatalogError);
  });
});
