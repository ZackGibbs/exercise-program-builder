import { describe, expect, test } from "vitest";
import { emptyProgram, suggestFor } from "../src/model/program.ts";
import { catalog, settings } from "./helpers.ts";

describe("the exercises a real routine needs", () => {
  test("the lunge ladder puts the walking lunge between split squat and reverse lunge", () => {
    expect(catalog.familyById.get("lunge")?.variations.map((v) => v.id)).toEqual([
      "split-squat",
      "walking-lunge",
      "dumbbell-reverse-lunge",
      "bulgarian-split-squat",
    ]);
  });

  test("the curl ladder gains hammer and preacher in order", () => {
    expect(catalog.familyById.get("curl")?.variations.map((v) => v.id)).toEqual([
      "band-curl",
      "dumbbell-curl",
      "hammer-curl",
      "incline-dumbbell-curl",
      "preacher-curl",
      "barbell-curl",
      "cable-curl",
    ]);
  });

  test("the new rungs carry the equipment they need", () => {
    const equipmentOf = (familyId: string, variationId: string) =>
      catalog.variationById(familyId, variationId)?.equipment;
    expect(equipmentOf("lunge", "walking-lunge")).toBe("db");
    expect(equipmentOf("curl", "hammer-curl")).toBe("db");
    expect(equipmentOf("curl", "preacher-curl")).toBe("bb");
  });
});

describe("the trunk flexion family", () => {
  test("maps to the abs, with the obliques and hip flexors helping", () => {
    const family = catalog.familyById.get("trunkflex");
    expect(family?.primary_regions).toEqual(["rectus_abdominis"]);
    expect(family?.secondary_regions).toEqual(["obliques", "rectus_femoris"]);
  });

  test("traces to a source, so it is no longer marked draft", () => {
    const family = catalog.familyById.get("trunkflex");
    expect(family?.citations.length).toBeGreaterThan(0);
    expect(family?.mapping_status.startsWith("draft")).toBe(false);
  });

  test("sits with the other core work", () => {
    expect(catalog.familyById.get("trunkflex")?.group).toBe("Core and carries");
  });

  test("runs easiest to hardest", () => {
    expect(catalog.familyById.get("trunkflex")?.variations.map((v) => v.id)).toEqual([
      "crunch",
      "hanging-knee-raise",
      "hanging-leg-raise",
      "weighted-sit-up",
      "cable-crunch",
    ]);
  });

  test("offers a bodyweight rung, so no equipment setting misses it entirely", () => {
    const codes = catalog.familyById.get("trunkflex")?.variations.map((v) => v.equipment) ?? [];
    expect(codes).toContain("bw");
  });

  test("can fix an abs gap", () => {
    const ids = suggestFor("abs", emptyProgram(3), catalog, settings).map((f) => f.id);
    expect(ids).toContain("trunkflex");
  });
});
