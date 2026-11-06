import { describe, expect, test } from "vitest";
import {
  computeVolumes,
  formatSets,
  statusFor,
  statusOfRegion,
  STATUS_TEXT,
} from "../src/model/volume.ts";
import { catalog, settings } from "./helpers.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });

describe("the once per group rule", () => {
  test("a primary region adds a full set to its group", () => {
    const { byGroup } = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    expect(byGroup.biceps).toBe(3);
  });

  test("a secondary-only region adds half a set", () => {
    const { byGroup } = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    expect(byGroup.forearms).toBe(1.5);
  });

  test("several primary regions in one group still count once", () => {
    // squat lists rectus_femoris, vastus_lateralis and vastus_medialis, all quads.
    const { byGroup } = computeVolumes([[item("squat", "barbell-back-squat", 3)]], catalog);
    expect(byGroup.quads).toBe(3);
  });

  test("two primary regions in one group count once, not twice", () => {
    // curl lists biceps and brachialis, both in the biceps group.
    const { byGroup } = computeVolumes([[item("curl", "dumbbell-curl", 4)]], catalog);
    expect(byGroup.biceps).toBe(4);
  });

  test("two secondary regions in one group count half once, not twice", () => {
    // hinge lists mid_traps_rhomboids and upper_traps as secondary, both upperback.
    const { byGroup } = computeVolumes([[item("hinge", "conventional-deadlift", 3)]], catalog);
    expect(byGroup.upperback).toBe(1.5);
    expect(byGroup.hamstrings).toBe(3);
  });

  test("a group reached both primarily and secondarily counts once at the primary rate", () => {
    // hipthrust: glute_max primary, glute_med secondary, both in the glutes group.
    const { byGroup } = computeVolumes([[item("hipthrust", "barbell-hip-thrust", 4)]], catalog);
    expect(byGroup.glutes).toBe(4);
  });

  test("the same family on two days counts twice", () => {
    const program = [[item("curl", "dumbbell-curl", 3)], [item("curl", "dumbbell-curl", 2)]];
    expect(computeVolumes(program, catalog).byGroup.biceps).toBe(5);
  });

  test("the same family twice in one day counts twice", () => {
    const program = [[item("curl", "dumbbell-curl", 3), item("curl", "barbell-curl", 2)]];
    expect(computeVolumes(program, catalog).byGroup.biceps).toBe(5);
  });
});

describe("computeVolumes", () => {
  test("reports every group id, at zero, for an empty program", () => {
    const { byGroup } = computeVolumes([[], []], catalog);
    expect(Object.keys(byGroup).sort()).toEqual(catalog.groups.map((g) => g.id).sort());
    for (const g of catalog.groups) expect(byGroup[g.id]).toBe(0);
  });

  test("records contributions with the day, the variation name, and direct or not", () => {
    const program = [[], [item("squat", "goblet-squat", 3)]];
    const { contributions } = computeVolumes(program, catalog);
    expect(contributions.quads).toEqual([
      { familyId: "squat", variationName: "Goblet squat", sets: 3, counted: 3, direct: true, day: 1 },
    ]);
    expect(contributions.adductors?.[0]?.direct).toBe(false);
  });

  test("gives every group a contributions array, empty when untrained", () => {
    const { contributions } = computeVolumes([[]], catalog);
    for (const g of catalog.groups) expect(contributions[g.id]).toEqual([]);
  });

  test("skips an entry naming a family that is no longer in the data", () => {
    const program = [[item("ghost", "ghost", 3), item("curl", "dumbbell-curl", 2)]];
    expect(computeVolumes(program, catalog).byGroup.biceps).toBe(2);
  });

  test("falls back to the family id when the variation is no longer in the data", () => {
    const program = [[item("curl", "ghost", 2)]];
    const { byGroup, contributions } = computeVolumes(program, catalog);
    expect(byGroup.biceps).toBe(2);
    expect(contributions.biceps?.[0]?.variationName).toBe("curl");
  });

  test("does not mutate the program it is given", () => {
    const program = [[item("curl", "dumbbell-curl", 3)]];
    computeVolumes(program, catalog);
    expect(program).toEqual([[item("curl", "dumbbell-curl", 3)]]);
  });
});

describe("statusFor", () => {
  test("uses the target range inclusively", () => {
    expect(statusFor(0, 10, 20)).toBe("none");
    expect(statusFor(9.5, 10, 20)).toBe("low");
    expect(statusFor(10, 10, 20)).toBe("good");
    expect(statusFor(20, 10, 20)).toBe("good");
    expect(statusFor(20.5, 10, 20)).toBe("high");
  });

  test("treats zero as not trained even when the minimum is one", () => {
    expect(statusFor(0, 1, 20)).toBe("none");
    expect(statusFor(0.5, 1, 20)).toBe("low");
  });

  test("names every status in words", () => {
    expect(STATUS_TEXT).toEqual({
      none: "Not trained",
      low: "Below target",
      good: "In target range",
      high: "Above target",
    });
  });
});

describe("statusOfRegion", () => {
  test("reads the region's parent group", () => {
    const volumes = computeVolumes([[item("squat", "goblet-squat", 12)]], catalog);
    expect(statusOfRegion("vastus_medialis", volumes, catalog, settings)).toBe("good");
    expect(statusOfRegion("rectus_femoris", volumes, catalog, settings)).toBe("good");
    expect(statusOfRegion("soleus", volumes, catalog, settings)).toBe("none");
  });

  test("an unknown region is not trained rather than an error", () => {
    const volumes = computeVolumes([[]], catalog);
    expect(statusOfRegion("ghost", volumes, catalog, settings)).toBe("none");
  });
});

describe("formatSets", () => {
  test("prints integers plainly and halves to one decimal", () => {
    expect(formatSets(3)).toBe("3");
    expect(formatSets(0)).toBe("0");
    expect(formatSets(1.5)).toBe("1.5");
    expect(formatSets(10.5)).toBe("10.5");
  });
});
