import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { pickVariation, placeVariation } from "../src/model/ladder.ts";
import { buildFromGoal } from "../src/model/program.ts";
import { DEFAULT_SETTINGS, sanitizeState, STATE_VERSION } from "../src/state/store.ts";
import { catalog, settings } from "./helpers.ts";
import type { EquipmentChoice, Level } from "../src/types.ts";

const EQUIPMENT: EquipmentChoice[] = ["full", "db", "bw", "speediance"];
const LEVELS: Level[] = [1, 2, 3];

describe("the placement questions as data", () => {
  test("ask one question per core lift, and only about core lifts", () => {
    const asked = catalog.placementQuestions.map((q) => q.family).sort();
    const core = catalog.families.filter((f) => f.core_lift).map((f) => f.id).sort();
    expect(asked).toEqual(core);
  });

  test("every answer names a rung that actually exists on that family", () => {
    for (const question of catalog.placementQuestions) {
      for (const answer of question.answers) {
        expect(
          catalog.variationById(question.family, answer.variation),
          `${question.family}: ${answer.variation}`,
        ).toBeDefined();
      }
    }
  });

  test("answers run easiest to hardest, matching the ladder they sit on", () => {
    for (const question of catalog.placementQuestions) {
      const ladder = catalog.familyById.get(question.family)!.variations.map((v) => v.id);
      const picked = question.answers.map((a) => ladder.indexOf(a.variation));
      expect(picked, question.family).toEqual([...picked].sort((a, b) => a - b));
    }
  });

  test("no two answers on one question land on the same rung", () => {
    for (const question of catalog.placementQuestions) {
      const ids = question.answers.map((a) => a.variation);
      expect(new Set(ids).size, question.family).toBe(ids.length);
    }
  });

  test("asks what someone does, never what they should do or how they feel", () => {
    const words = /\bpain\b|\binjur|\bhurt|\brehab|\bshould\b|\bsafe\b/i;
    for (const question of catalog.placementQuestions) {
      expect(question.ask, question.family).not.toMatch(words);
      for (const answer of question.answers) {
        expect(answer.label, answer.label).not.toMatch(words);
      }
    }
  });
});

describe("placing someone on a rung they chose", () => {
  test("uses their answer instead of the starting level", () => {
    const family = catalog.familyById.get("vpull")!;
    const placed = placeVariation(family, {
      ...settings,
      equipment: "full",
      level: 1,
      placement: { vpull: "weighted-pull-up" },
    });
    expect(placed?.id).toBe("weighted-pull-up");
  });

  test("leaves every unanswered family picked exactly as before", () => {
    for (const equipment of EQUIPMENT) {
      for (const level of LEVELS) {
        for (const family of catalog.families) {
          const before = pickVariation(family, equipment, level)?.id;
          const after = placeVariation(family, {
            ...settings,
            equipment,
            level,
            placement: { vpull: "pull-up" },
          })?.id;
          if (family.id === "vpull") continue;
          expect(after, `${equipment}:${level}:${family.id}`).toBe(before);
        }
      }
    }
  });

  test("moves an answer the equipment cannot reach to the nearest rung it can", () => {
    const family = catalog.familyById.get("squat")!;
    const placed = placeVariation(family, {
      ...settings,
      equipment: "bw",
      placement: { squat: "barbell-back-squat" },
    });
    expect(placed?.equipment).toBe("bw");
  });

  test("ignores an answer naming a rung that is no longer in the data", () => {
    const family = catalog.familyById.get("squat")!;
    const placed = placeVariation(family, {
      ...settings,
      equipment: "full",
      level: 2,
      placement: { squat: "retired-exercise" },
    });
    expect(placed?.id).toBe(pickVariation(family, "full", 2)?.id);
  });

  test("builds the week on the answers, not on the level", () => {
    const program = buildFromGoal(catalog, {
      ...settings,
      days: 3,
      equipment: "full",
      level: 1,
      placement: { squat: "barbell-front-squat" },
    });
    const squat = program.flat().find((e) => e.family === "squat");
    expect(squat?.variation).toBe("barbell-front-squat");
  });
});

describe("answers in stored state", () => {
  const stored = (placement: unknown) => ({
    ...DEFAULT_SETTINGS,
    version: STATE_VERSION,
    program: [[], [], []],
    placement,
  });

  test("survive a save and load", () => {
    expect(sanitizeState(stored({ squat: "goblet-squat" }), catalog)?.placement)
      .toEqual({ squat: "goblet-squat" });
  });

  test("default to none, so state saved before this feature still loads", () => {
    const { placement, ...old } = stored({});
    expect(sanitizeState(old, catalog)?.placement).toEqual({});
  });

  test("drop an entry naming data that is gone, rather than costing the program", () => {
    const loaded = sanitizeState(
      stored({ squat: "goblet-squat", hinge: "retired-exercise" }),
      catalog,
    );
    expect(loaded).not.toBeNull();
    expect(loaded?.placement).toEqual({ squat: "goblet-squat" });
  });

  test("do not move the state version, so nobody loses a saved program", () => {
    expect(STATE_VERSION).toBe(4);
  });
});

describe("the placement control in the builder", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    location.hash = "";
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  test("offers a question per core lift, all unanswered to begin with", () => {
    const selects = [...root.querySelectorAll<HTMLSelectElement>("[data-action='place']")];
    expect(selects).toHaveLength(catalog.placementQuestions.length);
    for (const select of selects) expect(select.value).toBe("");
  });

  test("keeps the starting level dropdown as the quick default", () => {
    expect(root.querySelector("#level")).not.toBeNull();
  });

  test("answering one moves that exercise and leaves the others alone", () => {
    const before = [...root.querySelectorAll(".item")].map((i) => i.getAttribute("data-f"));
    const select = root.querySelector<HTMLSelectElement>("[data-f='squat'][data-action='place']")!;
    // Only the rungs the question actually offers: a value the select does not
    // carry would silently fail to set, and the test would pass on nothing.
    expect([...select.options].map((o) => o.value)).toContain("barbell-back-squat");
    select.value = "barbell-back-squat";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    const after = [...root.querySelectorAll(".item")].map((i) => i.getAttribute("data-f"));
    expect(after).toEqual(before);
    expect(root.textContent).toContain("Barbell back squat");
  });
});
