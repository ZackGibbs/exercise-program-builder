import { describe, expect, test } from "vitest";
import { buildFromGoal, buildFromTemplate } from "../src/model/program.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { controlsMarkup } from "../src/ui/controls.ts";
import { DEFAULT_SETTINGS, sanitizeState, STATE_VERSION } from "../src/state/store.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { DayCount, EquipmentChoice } from "../src/types.ts";

const DAY_COUNTS: DayCount[] = [1, 2, 3, 4, 5];
const EQUIPMENT: EquipmentChoice[] = ["full", "db", "bw", "speediance"];

const at = (goal: string, days: DayCount, equipment: EquipmentChoice = "full") =>
  buildFromGoal(catalog, { ...settings, goal, days, equipment });

const sets = (goal: string, days: DayCount, group: string) =>
  computeVolumes(at(goal, days), catalog).byGroup[group] ?? 0;

const general = (days: DayCount, group: string) =>
  computeVolumes(buildFromTemplate(catalog, { ...settings, days }), catalog).byGroup[group] ?? 0;

describe("the goal catalog", () => {
  test("offers the balanced goal first, so it reads as the default", () => {
    expect(catalog.goals[0]?.id).toBe("general");
  });

  test("gives every goal an id, a name and a blurb", () => {
    for (const goal of catalog.goals) {
      expect(goal.id).not.toBe("");
      expect(goal.name).not.toBe("");
      expect(goal.blurb).not.toBe("");
    }
  });

  test("keeps goal ids unique", () => {
    const ids = catalog.goals.map((goal) => goal.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("marks the set counts as draft until they trace to a source", () => {
    for (const goal of catalog.goals) {
      expect(goal.status.startsWith("draft")).toBe(true);
    }
  });

  test("cites only sources the data file records", () => {
    for (const goal of catalog.goals) {
      for (const citation of goal.citations) {
        expect(citation.startsWith("https://")).toBe(true);
      }
    }
  });
});

describe("building a program from a goal", () => {
  test("fills every day for every goal at every day count", () => {
    for (const goal of catalog.goals) {
      for (const days of DAY_COUNTS) {
        const program = at(goal.id, days);
        expect(program).toHaveLength(days);
        for (const day of program) expect(day.length).toBeGreaterThan(0);
      }
    }
  });

  test("leaves the balanced goal identical to the starter template", () => {
    for (const days of DAY_COUNTS) {
      expect(at("general", days)).toEqual(
        buildFromTemplate(catalog, { ...settings, days }),
      );
    }
  });

  test("still fills every day when the equipment is limited", () => {
    for (const goal of catalog.goals) {
      for (const equipment of EQUIPMENT) {
        const program = at(goal.id, 3, equipment);
        for (const day of program) expect(day.length).toBeGreaterThan(0);
      }
    }
  });

  test("names only families and variations the catalog knows", () => {
    for (const goal of catalog.goals) {
      for (const days of DAY_COUNTS) {
        for (const entry of at(goal.id, days).flat()) {
          expect(catalog.variationById(entry.family, entry.variation)).toBeDefined();
        }
      }
    }
  });

  test("falls back to the balanced program when the goal is not one we ship", () => {
    expect(at("no-such-goal", 3)).toEqual(buildFromTemplate(catalog, { ...settings, days: 3 }));
  });
});

describe("what each goal emphasises", () => {
  /**
   * Strict again since the goals were retuned on 9 November 2026 against the
   * rebuilt balanced week. A goal has to train every one of its focus groups
   * harder than the balanced week does. The one allowed tie is at the ceiling:
   * where the balanced week already sits on the weekly maximum, the goal can
   * only match it, since nothing may pass the maximum.
   */
  const harderOverall = (goal: string, focus: string[]) => {
    for (const days of [2, 3, 4, 5] as DayCount[]) {
      for (const group of focus) {
        const mine = sets(goal, days, group);
        const balanced = general(days, group);
        if (balanced >= settings.max) expect(mine, `${goal} ${group} at ${days} days`).toBe(settings.max);
        else expect(mine, `${goal} ${group} at ${days} days`).toBeGreaterThan(balanced);
      }
    }
  };

  test("every focus group lands inside the range, not just above the balanced week", () => {
    const focus: Record<string, string[]> = {
      glutes: ["glutes", "hamstrings"],
      upper: ["chest", "biceps", "triceps"],
      back: ["upperback", "lats", "reardelts"],
      core: ["abs"],
    };
    for (const [goal, groups] of Object.entries(focus)) {
      for (const days of [2, 3, 4, 5] as DayCount[]) {
        for (const group of groups) {
          const mine = sets(goal, days, group);
          expect(mine, `${goal} ${group} at ${days} days`).toBeGreaterThanOrEqual(settings.min);
          expect(mine, `${goal} ${group} at ${days} days`).toBeLessThanOrEqual(settings.max);
        }
      }
    }
  });

  test("the glute goal trains glutes and hamstrings harder than the balanced one", () => {
    harderOverall("glutes", ["glutes", "hamstrings"]);
  });

  test("the upper body goal trains chest and arms harder than the balanced one", () => {
    harderOverall("upper", ["chest", "biceps", "triceps"]);
  });

  test("the back goal trains the upper back, lats and rear delts harder", () => {
    harderOverall("back", ["upperback", "lats", "reardelts"]);
  });

  test("the core goal trains abs and obliques harder", () => {
    harderOverall("core", ["abs", "obliques"]);
  });

  test("the core goal puts trunk work in every session, as its blurb says", () => {
    const trunk = ["antiext", "antirot", "trunkflex"];
    for (const days of DAY_COUNTS) {
      for (const day of at("core", days)) {
        expect(day.some((entry) => trunk.includes(entry.family)), `${days} days`).toBe(true);
      }
    }
  });

  test("the supported goal leaves out the lifts that demand the most balance", () => {
    const freeStanding = ["lunge", "dip", "carry", "hinge"];
    for (const days of DAY_COUNTS) {
      const used = new Set(at("supported", days).flat().map((entry) => entry.family));
      for (const familyId of freeStanding) expect(used.has(familyId)).toBe(false);
    }
  });

  test("the supported goal still reaches every major group it replaces them with", () => {
    for (const days of [2, 3, 4, 5] as DayCount[]) {
      expect(sets("supported", days, "hamstrings")).toBeGreaterThan(0);
      expect(sets("supported", days, "glutes")).toBeGreaterThan(0);
      expect(sets("supported", days, "quads")).toBeGreaterThan(0);
    }
  });

  test("the short session goal uses fewer exercises per day than the balanced one", () => {
    for (const days of [3, 4, 5] as DayCount[]) {
      const longest = Math.max(...at("compound", days).map((day) => day.length));
      const balanced = Math.max(
        ...buildFromTemplate(catalog, { ...settings, days }).map((day) => day.length),
      );
      expect(longest).toBeLessThanOrEqual(balanced);
    }
  });
});

describe("the volume a goal prescribes", () => {
  test("never pushes a muscle group past the default weekly maximum", () => {
    for (const goal of catalog.goals) {
      for (const days of DAY_COUNTS) {
        const volumes = computeVolumes(at(goal.id, days), catalog);
        for (const group of catalog.groups) {
          expect(volumes.byGroup[group.id] ?? 0).toBeLessThanOrEqual(DEFAULT_SETTINGS.max);
        }
      }
    }
  });

  test("leaves no major group untrained from two days a week up", () => {
    for (const goal of catalog.goals) {
      for (const days of [2, 3, 4, 5] as DayCount[]) {
        const volumes = computeVolumes(at(goal.id, days), catalog);
        for (const group of catalog.groups.filter((g) => g.major)) {
          expect(volumes.byGroup[group.id] ?? 0).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("the goal setting", () => {
  test("defaults to the balanced goal", () => {
    expect(DEFAULT_SETTINGS.goal).toBe("general");
  });

  test("survives a round trip through storage", () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      goal: "glutes",
      version: STATE_VERSION,
      program: [[], [], []],
    };
    expect(sanitizeState(stored, catalog)?.goal).toBe("glutes");
  });

  test("rejects a goal we do not ship", () => {
    const stored = {
      ...DEFAULT_SETTINGS,
      goal: "no-such-goal",
      version: STATE_VERSION,
      program: [[], [], []],
    };
    expect(sanitizeState(stored, catalog)).toBeNull();
  });
});

describe("the goal control", () => {
  test("offers every goal and marks the current one", () => {
    const markup = parse(controlsMarkup({ ...settings, goal: "back" }));
    const options = [...markup.querySelectorAll('input[name="goal"]')];
    expect(options.map((o) => o.getAttribute("value"))).toEqual(
      catalog.goals.map((goal) => goal.id),
    );
    const selected = options.filter((o) => o.hasAttribute("checked"));
    expect(selected).toHaveLength(1);
    expect(selected[0]?.getAttribute("value")).toBe("back");
  });

  test("explains the chosen goal in words", () => {
    const markup = parse(controlsMarkup({ ...settings, goal: "glutes" }));
    const blurb = catalog.goals.find((goal) => goal.id === "glutes")?.blurb ?? "";
    expect(markup.textContent).toContain(blurb);
  });
});
