import { describe, expect, test } from "vitest";
import {
  availableVariations,
  canStep,
  EQUIPMENT_NAMES,
  EQUIPMENT_SETS,
  pickVariation,
  remapProgram,
  remapVariation,
  stepVariation,
} from "../src/model/ladder.ts";
import { catalog, family } from "./helpers.ts";

const squat = family("squat");
const triext = family("triext");
const legext = family("legext");

describe("equipment sets", () => {
  test("each choice widens the one below it", () => {
    expect(EQUIPMENT_SETS.bw).toEqual(["bw", "band"]);
    expect(EQUIPMENT_SETS.db).toEqual(["bw", "band", "db"]);
    expect(EQUIPMENT_SETS.full).toEqual(["bw", "band", "db", "bb", "machine", "cable"]);
    expect(EQUIPMENT_NAMES.db).toBe("dumbbells and bands");
  });
});

describe("availableVariations", () => {
  test("keeps ladder order and drops unavailable rungs", () => {
    expect(availableVariations(squat, "bw").map((v) => v.id)).toEqual(["bodyweight-squat"]);
    expect(availableVariations(squat, "db").map((v) => v.id)).toEqual([
      "bodyweight-squat",
      "goblet-squat",
    ]);
    expect(availableVariations(squat, "full").map((v) => v.id)).toEqual(
      squat.variations.map((v) => v.id),
    );
  });

  test("returns nothing when no rung is reachable", () => {
    expect(availableVariations(legext, "bw")).toEqual([]);
  });
});

describe("pickVariation", () => {
  test("spreads the level over the available rungs", () => {
    expect(pickVariation(squat, "full", 1)?.id).toBe("bodyweight-squat");
    expect(pickVariation(squat, "full", 2)?.id).toBe("leg-press");
    expect(pickVariation(squat, "full", 3)?.id).toBe("barbell-front-squat");
  });

  test("clamps to the hardest available rung when the ladder is short", () => {
    expect(pickVariation(squat, "bw", 3)?.id).toBe("bodyweight-squat");
    expect(pickVariation(squat, "db", 3)?.id).toBe("goblet-squat");
  });

  test("returns null when the family has no available rung", () => {
    expect(pickVariation(legext, "bw", 2)).toBeNull();
  });
});

describe("stepVariation", () => {
  test("walks the available rungs only", () => {
    expect(stepVariation(squat, "db", "bodyweight-squat", 1)).toBe("goblet-squat");
    expect(stepVariation(squat, "full", "goblet-squat", 1)).toBe("cable-squat");
    expect(stepVariation(squat, "full", "cable-squat", 1)).toBe("leg-press");
    expect(stepVariation(squat, "full", "leg-press", -1)).toBe("cable-squat");
  });

  test("skips a rung the equipment hides", () => {
    // Under "db" the ladder is bench-dip, band-pushdown, overhead-dumbbell-extension.
    expect(stepVariation(triext, "db", "band-pushdown", 1)).toBe("overhead-dumbbell-extension");
  });

  test("stops at both ends, and canStep agrees", () => {
    expect(stepVariation(squat, "db", "bodyweight-squat", -1)).toBe("bodyweight-squat");
    expect(canStep(squat, "db", "bodyweight-squat", -1)).toBe(false);
    expect(stepVariation(squat, "db", "goblet-squat", 1)).toBe("goblet-squat");
    expect(canStep(squat, "db", "goblet-squat", 1)).toBe(false);
    expect(canStep(squat, "db", "bodyweight-squat", 1)).toBe(true);
  });

  test("an unknown variation id lands on the easiest available rung", () => {
    expect(stepVariation(squat, "db", "ghost", 1)).toBe("bodyweight-squat");
    expect(canStep(legext, "bw", "leg-extension", 1)).toBe(false);
  });
});

describe("remapVariation", () => {
  test("moves to the nearest rung by ladder position", () => {
    expect(remapVariation(squat, "db", "barbell-back-squat")).toBe("goblet-squat");
    expect(remapVariation(squat, "bw", "goblet-squat")).toBe("bodyweight-squat");
  });

  test("keeps a rung that is still available", () => {
    expect(remapVariation(squat, "full", "leg-press")).toBe("leg-press");
    expect(remapVariation(squat, "db", "bodyweight-squat")).toBe("bodyweight-squat");
  });

  test("breaks a tie toward the easier rung", () => {
    // triext under "db" keeps indices 0, 1, 2; skull-crusher sits at index 4.
    expect(remapVariation(triext, "db", "skull-crusher")).toBe("overhead-dumbbell-extension");
    // squat under "db" keeps indices 0 and 1; leg-press sits at index 2.
    expect(remapVariation(squat, "db", "leg-press")).toBe("goblet-squat");
  });

  test("returns null when the family has no available rung", () => {
    expect(remapVariation(legext, "bw", "leg-extension")).toBeNull();
  });
});

describe("remapProgram", () => {
  test("drops entries that have no available rung and remaps the rest", () => {
    const program = [
      [
        { family: "legext", variation: "leg-extension", sets: 3 },
        { family: "squat", variation: "barbell-back-squat", sets: 3 },
      ],
    ];
    expect(remapProgram(program, catalog, "bw")).toEqual([
      [{ family: "squat", variation: "bodyweight-squat", sets: 3 }],
    ]);
  });

  test("keeps every day, including empty ones", () => {
    expect(remapProgram([[], []], catalog, "bw")).toEqual([[], []]);
  });

  test("leaves a program that is already valid untouched", () => {
    const program = [[{ family: "squat", variation: "goblet-squat", sets: 4 }]];
    expect(remapProgram(program, catalog, "db")).toEqual(program);
  });

  test("drops an entry naming a family that is no longer in the data", () => {
    const program = [[{ family: "ghost", variation: "ghost", sets: 3 }]];
    expect(remapProgram(program, catalog, "full")).toEqual([[]]);
  });

  test("does not mutate the program it is given", () => {
    const program = [[{ family: "squat", variation: "barbell-back-squat", sets: 3 }]];
    remapProgram(program, catalog, "bw");
    expect(program[0]![0]!.variation).toBe("barbell-back-squat");
  });
});
