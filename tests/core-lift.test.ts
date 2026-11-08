import { describe, expect, test } from "vitest";
import { buildCatalog } from "../src/data/catalog.ts";
import { buildFromGoal } from "../src/model/program.ts";
import { dayColumnsMarkup } from "../src/ui/days.ts";
import { catalog, parse, settings } from "./helpers.ts";
import musclesJson from "../data/muscles.json";
import exercisesJson from "../data/exercises.json";
import templatesJson from "../data/templates.json";
import goalsJson from "../data/goals.json";
import type { DayCount, Program } from "../src/types.ts";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const row = (family: string, variation: string): Program => [[{ family, variation, sets: 3 }]];

describe("which families are core lifts", () => {
  test("marks exactly seven, and the seven the design names", () => {
    const flagged = catalog.families.filter((f) => f.core_lift).map((f) => f.id).sort();
    expect(flagged).toEqual(["dip", "hinge", "hpull", "hpush", "incline", "squat", "vpull"]);
  });

  test("a family with no core_lift key is not a core lift", () => {
    const exercises = clone(exercisesJson) as { families: Record<string, unknown>[] };
    for (const family of exercises.families) delete family.core_lift;
    const built = buildCatalog({
      muscles: musclesJson,
      exercises,
      templates: templatesJson,
    });
    expect(built.families.every((f) => f.core_lift === false)).toBe(true);
  });
});

describe("the core lift badge", () => {
  test("names itself in words, so the tint is not carrying the meaning", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings));
    expect(markup.querySelector(".item .badge")?.textContent).toBe("Core lift");
  });

  test("is absent from an accessory", () => {
    const markup = parse(
      dayColumnsMarkup(row("latraise", "dumbbell-lateral-raise"), catalog, settings),
    );
    expect(markup.querySelector(".item .badge")).toBeNull();
  });

  test("marks the row for styling without saying anything a reader cannot see", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings));
    expect(markup.querySelector(".item")?.classList.contains("core")).toBe(true);
  });

  test("follows the family, not the rung, so a beginner still sees it", () => {
    const markup = parse(
      dayColumnsMarkup(row("hpush", "push-up"), catalog, { ...settings, level: 1 }),
    );
    expect(markup.querySelector(".item .badge")?.textContent).toBe("Core lift");
  });
});

describe("what the badge does not do", () => {
  test("changes no program the builder produces", () => {
    const exercises = clone(exercisesJson) as { families: Record<string, unknown>[] };
    for (const family of exercises.families) delete family.core_lift;
    const unflagged = buildCatalog({
      muscles: musclesJson,
      exercises,
      templates: templatesJson,
      goals: goalsJson,
    });
    for (const days of [1, 2, 3, 4, 5] as DayCount[]) {
      for (const goal of catalog.goals) {
        expect(buildFromGoal(catalog, { ...settings, days, goal: goal.id })).toEqual(
          buildFromGoal(unflagged, { ...settings, days, goal: goal.id }),
        );
      }
    }
  });
});
