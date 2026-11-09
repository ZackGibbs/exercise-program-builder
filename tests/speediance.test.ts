import { describe, expect, test } from "vitest";
import { pickVariation, remapProgram } from "../src/model/ladder.ts";
import { buildFromGoal } from "../src/model/program.ts";
import { DEFAULT_SETTINGS, sanitizeState, STATE_VERSION } from "../src/state/store.ts";
import { controlsMarkup } from "../src/ui/controls.ts";
import { catalog, parse, settings } from "./helpers.ts";
import before from "./picks-before.json";
import type { EquipmentChoice, Level } from "../src/types.ts";

/**
 * Every variation the ladder picked on 7 Nov 2026, before any rung was added, keyed
 * `equipment:level:family`. `pickVariation` derives its index from how many rungs the
 * equipment reaches, so inserting one anywhere can move an existing user's exercise.
 * This fixture is the only thing that catches that.
 */
const BEFORE = before as Record<string, string>;

const EXISTING: EquipmentChoice[] = ["full", "db", "bw"];
const LEVELS: Level[] = [1, 2, 3];

describe("every rung added across this whole body of work", () => {
  test("has moved only the picks we judged and accepted", () => {
    const moved: string[] = [];
    for (const equipment of EXISTING) {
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
      "bw:2:vpull",
      "db:2:curl",
      "db:2:vpull",
      "full:1:fly",
      "full:2:fly",
      "full:2:hinge",
      "full:2:triext",
      "full:3:triext",
    ]);
  });

  test("landed every one of them on a sibling rung, never somewhere unrelated", () => {
    const at = (familyId: string, equipment: EquipmentChoice, level: Level) =>
      pickVariation(catalog.familyById.get(familyId)!, equipment, level)?.id;
    expect(at("hinge", "full", 2)).toBe("hex-bar-deadlift");
    expect(at("curl", "db", 2)).toBe("hammer-curl");
    expect(at("vpull", "bw", 2)).toBe("chin-up");
    expect(at("fly", "full", 1)).toBe("pec-deck-fly");
    expect(at("triext", "full", 3)).toBe("close-grip-bench-press");
  });

  test("give every cable family a rung the choice can reach", () => {
    for (const familyId of [
      "squat",
      "hinge",
      "hipthrust",
      "hpush",
      "incline",
      "vpush",
      "vpull",
    ]) {
      const family = catalog.familyById.get(familyId);
      expect(family?.variations.some((v) => v.equipment === "cable")).toBe(true);
    }
  });
});

describe("the cable gym equipment choice", () => {
  test("reaches every family but the leg extension and the carry", () => {
    const out = catalog.families
      .filter((family) => pickVariation(family, "speediance", 2) === null)
      .map((family) => family.id);
    expect(out.sort()).toEqual(["carry", "legext"]);
  });

  test("never picks a rung needing a barbell, a dumbbell or a gym machine", () => {
    for (const family of catalog.families) {
      for (const level of LEVELS) {
        const picked = pickVariation(family, "speediance", level);
        if (picked) expect(["bw", "band", "cable"]).toContain(picked.equipment);
      }
    }
  });

  test("drops only what it cannot reach when a full gym program switches to it", () => {
    const full = buildFromGoal(catalog, { ...settings, equipment: "full", days: 5 });
    const dropped = full
      .flat()
      .filter((entry) => entry.family === "legext" || entry.family === "carry").length;
    const after = remapProgram(full, catalog, "speediance");
    expect(after.flat()).toHaveLength(full.flat().length - dropped);
    expect(after).toHaveLength(5);
    for (const day of after) expect(day.length).toBeGreaterThan(0);
  });

  test("survives a round trip through storage", () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      equipment: "speediance",
      version: STATE_VERSION,
      program: [[], [], []],
    };
    expect(sanitizeState(stored, catalog)?.equipment).toBe("speediance");
  });

  test("is offered in the equipment control", () => {
    const markup = parse(controlsMarkup({ ...settings, equipment: "speediance" }));
    const options = [...markup.querySelectorAll('input[name="equip"]')];
    expect(options.map((o) => o.getAttribute("value"))).toContain("speediance");
    const selected = options.filter((o) => o.hasAttribute("checked"));
    expect(selected).toHaveLength(1);
    expect(selected[0]?.getAttribute("value")).toBe("speediance");
  });
});
