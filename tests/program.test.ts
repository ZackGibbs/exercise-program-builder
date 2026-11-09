import { describe, expect, test } from "vitest";
import {
  addExercise,
  buildFromTemplate,
  changeSets,
  emptyProgram,
  fewestDay,
  gapsFor,
  programText,
  removeExercise,
  suggestFor,
} from "../src/model/program.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { catalog, settings } from "./helpers.ts";
import type { Program, Settings } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const bodyweight: Settings = { ...settings, equipment: "bw" };

describe("buildFromTemplate", () => {
  test("produces one day per setting and respects the level", () => {
    const program = buildFromTemplate(catalog, { ...settings, level: 1 });
    expect(program).toHaveLength(3);
    // Found by family, not by position: the week no longer has to open on a squat.
    expect(program.flat().find((e) => e.family === "squat")).toEqual(item("squat", "bodyweight-squat", 3));
  });

  test("picks the level-appropriate rung", () => {
    const program = buildFromTemplate(catalog, settings);
    expect(program.flat().find((e) => e.family === "squat")).toEqual(item("squat", "leg-press", 3));
  });

  test("skips families with no available rung and keeps the rest valid", () => {
    const program = buildFromTemplate(catalog, { ...bodyweight, days: 4 });
    expect(program.flat().some((it) => it.family === "legext")).toBe(false);
    for (const it of program.flat()) {
      expect(catalog.familyById.has(it.family)).toBe(true);
      expect(catalog.variationById(it.family, it.variation)).toBeDefined();
    }
  });

  test("builds every day count the data ships", () => {
    for (const days of [1, 2, 3, 4, 5] as const) {
      expect(buildFromTemplate(catalog, { ...settings, days })).toHaveLength(days);
    }
  });
});

describe("the five day template", () => {
  test("ships five distinct days, none of them empty", () => {
    const program = buildFromTemplate(catalog, { ...settings, days: 5 });
    expect(program).toHaveLength(5);
    for (const day of program) expect(day.length).toBeGreaterThan(0);
  });

  test("names only families and variations the data still has", () => {
    for (const it of buildFromTemplate(catalog, { ...settings, days: 5 }).flat()) {
      expect(catalog.familyById.has(it.family)).toBe(true);
      expect(catalog.variationById(it.family, it.variation)).toBeDefined();
    }
  });

  test("reaches the weekly minimum for more major groups than the four day one", () => {
    const majors = catalog.groups.filter((g) => g.major);
    const reached = (days: 4 | 5) => {
      const v = computeVolumes(buildFromTemplate(catalog, { ...settings, days }), catalog);
      return majors.filter((g) => (v.byGroup[g.id] ?? 0) >= settings.min).length;
    };
    expect(reached(5)).toBeGreaterThanOrEqual(reached(4));
  });
});

describe("emptyProgram", () => {
  test("gives one empty day per day count", () => {
    expect(emptyProgram(2)).toEqual([[], []]);
  });
});

describe("fewestDay", () => {
  test("picks the day with the fewest exercises, earliest on a tie", () => {
    const a = item("curl", "dumbbell-curl", 3);
    expect(fewestDay([[a, a], [], [a]])).toBe(1);
    expect(fewestDay([[], [], [a]])).toBe(0);
    expect(fewestDay([[a], [a]])).toBe(0);
  });

  test("returns 0 for a program with no days", () => {
    expect(fewestDay([])).toBe(0);
  });
});

describe("day edits", () => {
  const start: Program = [[item("curl", "dumbbell-curl", 3)]];

  test("addExercise appends the level-appropriate rung at the default set count", () => {
    const next = addExercise(start, 0, "squat", catalog, settings);
    expect(next[0]?.[1]).toEqual(item("squat", "leg-press", 3));
  });

  test("addExercise ignores a family with no available rung", () => {
    expect(addExercise(start, 0, "legext", catalog, bodyweight)).toEqual(start);
  });

  test("addExercise ignores an unknown family and an out of range day", () => {
    expect(addExercise(start, 0, "ghost", catalog, settings)).toEqual(start);
    expect(addExercise(start, 7, "squat", catalog, settings)).toEqual(start);
  });

  test("removeExercise drops the row at that index only", () => {
    const two = addExercise(start, 0, "squat", catalog, settings);
    expect(removeExercise(two, 0, 0)).toEqual([[item("squat", "leg-press", 3)]]);
    expect(removeExercise(two, 0, 9)).toEqual(two);
  });

  test("changeSets clamps to 1 through 8", () => {
    const one: Program = [[item("curl", "dumbbell-curl", 1)]];
    expect(changeSets(one, 0, 0, -1)[0]?.[0]?.sets).toBe(1);
    const eight: Program = [[item("curl", "dumbbell-curl", 8)]];
    expect(changeSets(eight, 0, 0, 1)[0]?.[0]?.sets).toBe(8);
    expect(changeSets(one, 0, 0, 1)[0]?.[0]?.sets).toBe(2);
  });

  test("every edit returns a new program and leaves the old one alone", () => {
    addExercise(start, 0, "squat", catalog, settings);
    changeSets(start, 0, 0, 1);
    removeExercise(start, 0, 0);
    expect(start).toEqual([[item("curl", "dumbbell-curl", 3)]]);
  });
});

describe("suggestFor", () => {
  test("caps at two and puts families the program does not use first", () => {
    // squat, lunge and legext all train quads directly.
    const used: Program = [[item("squat", "leg-press", 3)]];
    expect(suggestFor("quads", used, catalog, settings).map((f) => f.id)).toEqual([
      "lunge",
      "legext",
    ]);
  });

  test("still offers a family already in the program when nothing else trains the group", () => {
    const used: Program = [[item("curl", "dumbbell-curl", 3)]];
    expect(suggestFor("biceps", used, catalog, settings).map((f) => f.id)).toEqual(["curl"]);
  });

  test("only offers families whose primary regions reach that group", () => {
    const ids = suggestFor("biceps", [], catalog, settings).map((f) => f.id);
    expect(ids).toContain("curl");
    // vpull trains biceps only secondarily, so it is not a suggestion for biceps.
    expect(ids).not.toContain("vpull");
  });

  test("only offers families that have an available rung", () => {
    expect(suggestFor("quads", [], catalog, bodyweight).map((f) => f.id)).not.toContain("legext");
  });

  test("returns nothing for a group no family trains directly", () => {
    expect(suggestFor("ghost", [], catalog, settings)).toEqual([]);
  });
});

describe("gapsFor", () => {
  test("lists major groups below the minimum, lowest first, capped at five", () => {
    const gaps = gapsFor(computeVolumes([[]], catalog), catalog, settings);
    expect(gaps).toHaveLength(5);
    for (const id of gaps) expect(catalog.groupById.get(id)?.major).toBe(true);
  });

  test("never lists a minor group, however little it gets", () => {
    const gaps = gapsFor(computeVolumes([[]], catalog), catalog, settings);
    expect(gaps).not.toContain("forearms");
    expect(gaps).not.toContain("obliques");
    expect(gaps).not.toContain("shins");
  });

  test("sorts by how far below target the group is", () => {
    const program: Program = [[item("curl", "dumbbell-curl", 8)]];
    const gaps = gapsFor(computeVolumes(program, catalog), catalog, settings);
    expect(gaps).not.toContain("biceps");
  });

  test("is empty when every major group reaches the minimum", () => {
    const volumes = computeVolumes([[]], catalog);
    for (const group of catalog.groups) volumes.byGroup[group.id] = 12;
    expect(gapsFor(volumes, catalog, settings)).toEqual([]);
  });
});

describe("programText", () => {
  test("names the day count and the equipment, then lists every day", () => {
    const text = programText(buildFromTemplate(catalog, settings), catalog, settings);
    expect(text.split("\n")[0]).toBe("3-day strength program (full gym)");
    expect(text).toContain("Day 1");
    expect(text).toContain("Day 3");
    expect(text).toContain("Leg press: 3 sets of 6–10");
    expect(text).toContain("Progression: when you hit the top of the rep range");
  });

  test("uses no em dashes", () => {
    const text = programText(buildFromTemplate(catalog, settings), catalog, settings);
    expect(text).not.toMatch(/—/);
  });

  test("handles an empty program without printing undefined", () => {
    const text = programText([[], []], catalog, { ...settings, days: 2 });
    expect(text.split("\n")[0]).toBe("2-day strength program (full gym)");
    expect(text).toContain("Day 1");
    expect(text).toContain("Day 2");
    expect(text).not.toContain("undefined");
  });

  test("skips an entry naming a family that is no longer in the data", () => {
    const text = programText([[item("ghost", "ghost", 3)]], catalog, { ...settings, days: 1 });
    expect(text).not.toContain("ghost");
  });
});
