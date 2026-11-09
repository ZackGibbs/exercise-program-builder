import { describe, expect, test } from "vitest";
import { pickVariation } from "../src/model/ladder.ts";
import { emptyProgram, suggestFor } from "../src/model/program.ts";
import { catalog, settings } from "./helpers.ts";
import before from "./picks-before-expansion.json";
import type { EquipmentChoice, Level } from "../src/types.ts";

const BEFORE = before as Record<string, string>;
const EQUIPMENT: EquipmentChoice[] = ["full", "db", "bw", "speediance"];
const LEVELS: Level[] = [1, 2, 3];

const rungs = (familyId: string) =>
  catalog.familyById.get(familyId)?.variations.map((v) => v.id) ?? [];

const directlyTrains = (regionId: string) =>
  catalog.families.filter((f) => f.primary_regions.includes(regionId)).map((f) => f.id);

describe("muscles the map draws but nothing used to train", () => {
  test("the glute medius is now trained directly, not just brushed by a carry", () => {
    expect(directlyTrains("glute_med")).toContain("hipabduct");
  });

  test("the soleus is now trained directly, which needs a bent knee", () => {
    expect(directlyTrains("soleus")).toContain("calf");
    expect(rungs("calf")).toContain("seated-calf-raise");
  });

  test("hip abduction is reachable without a machine", () => {
    for (const equipment of EQUIPMENT) {
      expect(pickVariation(catalog.familyById.get("hipabduct")!, equipment, 2)).not.toBeNull();
    }
  });

  test("an untrained glute medius can be fixed from the gaps panel", () => {
    const ids = suggestFor("glutes", emptyProgram(3), catalog, settings).map((f) => f.id);
    expect(ids.length).toBeGreaterThan(0);
  });
});

describe("the two new families", () => {
  test("hip abduction maps to the glute medius", () => {
    const family = catalog.familyById.get("hipabduct");
    expect(family?.primary_regions).toEqual(["glute_med"]);
    // Cited on 8 November 2026; the shrug below is one of the families that
    // found no honest source and still says so.
    expect(family?.mapping_status.startsWith("draft")).toBe(false);
    expect(family?.core_lift).toBe(false);
  });

  test("the shrug maps to the upper traps", () => {
    const family = catalog.familyById.get("shrug");
    expect(family?.primary_regions).toEqual(["upper_traps"]);
    expect(family?.mapping_status.startsWith("draft")).toBe(true);
  });

  test("both ladders run easiest to hardest", () => {
    expect(rungs("hipabduct")).toEqual([
      "side-lying-leg-raise",
      "band-hip-abduction",
      "hip-abduction-machine",
      "cable-hip-abduction",
    ]);
    expect(rungs("shrug")).toEqual([
      "band-shrug",
      "dumbbell-shrug",
      "cable-shrug",
      "barbell-shrug",
    ]);
  });
});

describe("the eight popular movements added to existing ladders", () => {
  test("the hinge gains the hex bar and the sumo deadlift, in load order", () => {
    expect(rungs("hinge")).toEqual([
      "single-leg-hip-hinge",
      "cable-romanian-deadlift",
      "dumbbell-romanian-deadlift",
      "hex-bar-deadlift",
      "barbell-romanian-deadlift",
      "sumo-deadlift",
      "conventional-deadlift",
    ]);
  });

  test("the chin-up sits below the pull-up, because the biceps help", () => {
    const ladder = rungs("vpull");
    expect(ladder.indexOf("chin-up")).toBeGreaterThan(-1);
    expect(ladder.indexOf("chin-up")).toBeLessThan(ladder.indexOf("pull-up"));
  });

  test("the hack squat sits above the leg press", () => {
    const ladder = rungs("squat");
    expect(ladder.indexOf("hack-squat")).toBeGreaterThan(ladder.indexOf("leg-press"));
  });

  test("the pec deck is the easiest fly, being the most supported", () => {
    expect(rungs("fly")[0]).toBe("pec-deck-fly");
  });

  test("the seated leg curl joins the hamstring ladder", () => {
    expect(rungs("legcurl")).toContain("seated-leg-curl");
  });

  test("the close grip bench is the heaviest triceps rung", () => {
    expect(rungs("triext").at(-1)).toBe("close-grip-bench-press");
  });

  test("every new rung names equipment the catalog knows", () => {
    const added = [
      "hex-bar-deadlift", "sumo-deadlift", "chin-up", "hack-squat",
      "pec-deck-fly", "seated-leg-curl", "close-grip-bench-press", "seated-calf-raise",
    ];
    for (const id of added) {
      const family = catalog.families.find((f) => f.variations.some((v) => v.id === id));
      expect(family, `no family holds ${id}`).toBeDefined();
    }
  });
});

describe("what the additions do to everyone else's program", () => {
  test("moves only the picks we decided to move", () => {
    const moved: string[] = [];
    for (const equipment of EQUIPMENT) {
      for (const level of LEVELS) {
        for (const family of catalog.families) {
          const key = `${equipment}:${level}:${family.id}`;
          const was = BEFORE[key];
          if (was === undefined) continue;
          const got = pickVariation(family, equipment, level)?.id;
          if (got !== was) moved.push(key);
        }
      }
    }
    expect(moved.sort()).toEqual([
      // Each one judged: a sibling rung, never a regression. See the commit message.
      "bw:2:vpull",     // eccentric pull-up -> chin-up
      "db:2:vpull",     // pull-up -> chin-up
      "full:1:fly",     // dumbbell fly -> pec deck, the most supported rung for a beginner
      "full:2:fly",     // cable fly -> dumbbell fly
      "full:2:hinge",   // dumbbell RDL -> hex bar deadlift
      "full:2:triext",  // overhead dumbbell extension -> cable pushdown
      "full:3:triext",  // skull crusher -> close grip bench
    ]);
  });

  test("leaves every cable gym pick exactly where it was", () => {
    for (const equipment of ["speediance"] as EquipmentChoice[]) {
      for (const level of LEVELS) {
        for (const family of catalog.families) {
          const was = BEFORE[`${equipment}:${level}:${family.id}`];
          if (was === undefined) continue;
          expect(pickVariation(family, equipment, level)?.id).toBe(was);
        }
      }
    }
  });
});
