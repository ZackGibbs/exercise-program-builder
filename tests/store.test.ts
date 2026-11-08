import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  clampTarget,
  DEFAULT_SETTINGS,
  loadState,
  sanitizeState,
  saveState,
  STATE_VERSION,
  STORAGE_KEY,
} from "../src/state/store.ts";
import { catalog, settings } from "./helpers.ts";
import type { AppState } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });

const valid: AppState = {
  version: STATE_VERSION,
  ...DEFAULT_SETTINGS,
  program: [[item("squat", "goblet-squat", 3)], [], []],
};

const store = (value: unknown) => localStorage.setItem(STORAGE_KEY, JSON.stringify(value));

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("defaults", () => {
  test("match the approved prototype", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      days: 3,
      equipment: "full",
      level: 2,
      min: 10,
      max: 20,
      figure: "male",
      goal: "general",
      intensity: "build",
      placement: {},
    });
  });
});

describe("loadState", () => {
  test("returns null when nothing is stored", () => {
    expect(loadState(catalog)).toBeNull();
  });

  test("round-trips a saved state", () => {
    saveState(valid);
    expect(loadState(catalog)).toEqual(valid);
  });

  test("ignores the prototype's pb-state-v1 key", () => {
    localStorage.setItem(
      "pb-state-v1",
      JSON.stringify({ days: 3, equip: "full", level: 2, program: [[{ f: "squat", v: 3, s: 3 }]] }),
    );
    expect(loadState(catalog)).toBeNull();
  });

  test("rejects a stored state with the wrong version", () => {
    store({ ...valid, version: 1 });
    expect(loadState(catalog)).toBeNull();
  });

  test("rejects malformed json", () => {
    localStorage.setItem(STORAGE_KEY, "{{{");
    expect(loadState(catalog)).toBeNull();
  });

  test("survives storage that throws on read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadState(catalog)).toBeNull();
  });
});

describe("saveState", () => {
  test("survives storage that throws on write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => saveState(valid)).not.toThrow();
  });
});

describe("sanitizeState", () => {
  test("drops entries naming an unknown family or variation, keeping the rest", () => {
    const raw = {
      ...valid,
      program: [
        [
          item("ghost", "ghost", 3),
          item("squat", "ghost-variation", 3),
          item("squat", "goblet-squat", 3),
        ],
        [],
        [],
      ],
    };
    expect(sanitizeState(raw, catalog)?.program).toEqual([
      [item("squat", "goblet-squat", 3)],
      [],
      [],
    ]);
  });

  test("clamps stored set counts to 1 through 8", () => {
    const raw = {
      ...valid,
      program: [[item("squat", "goblet-squat", 99), item("squat", "leg-press", 0)], [], []],
    };
    expect(sanitizeState(raw, catalog)?.program[0]?.map((it) => it.sets)).toEqual([8, 1]);
  });

  test.each([
    ["days out of range", { days: 9 }],
    ["days not a whole number", { days: 2.5 }],
    ["unknown equipment", { equipment: "barbell-only" }],
    ["level out of range", { level: 7 }],
    ["minimum below one", { min: 0 }],
    ["maximum above sixty", { max: 61 }],
    ["minimum above maximum", { min: 20, max: 10 }],
  ])("rejects %s", (_label, patch) => {
    store({ ...valid, ...patch });
    expect(loadState(catalog)).toBeNull();
  });

  test("rejects a program that is not an array of days", () => {
    store({ ...valid, program: "nope" });
    expect(loadState(catalog)).toBeNull();
    store({ ...valid, program: [1, 2, 3] });
    expect(loadState(catalog)).toBeNull();
  });

  test("rejects a program whose day count disagrees with the setting", () => {
    store({ ...valid, days: 3, program: [[]] });
    expect(loadState(catalog)).toBeNull();
  });

  test("rejects a non-object", () => {
    expect(sanitizeState(null, catalog)).toBeNull();
    expect(sanitizeState("state", catalog)).toBeNull();
    expect(sanitizeState([], catalog)).toBeNull();
  });
});

describe("clampTarget", () => {
  test("drags the other end along when the range inverts", () => {
    expect(clampTarget(settings, "min", 25)).toMatchObject({ min: 25, max: 25 });
    expect(clampTarget(settings, "max", 4)).toMatchObject({ min: 4, max: 4 });
  });

  test("holds the range between 1 and 60", () => {
    expect(clampTarget(settings, "min", 0)).toMatchObject({ min: 1, max: 20 });
    expect(clampTarget(settings, "max", 99)).toMatchObject({ min: 10, max: 60 });
  });

  test("treats a blank or unreadable value as 1", () => {
    expect(clampTarget(settings, "min", Number.NaN)).toMatchObject({ min: 1 });
    expect(clampTarget(settings, "max", Number.NaN)).toMatchObject({ min: 1, max: 1 });
  });

  test("rounds a fractional value", () => {
    expect(clampTarget(settings, "min", 12.4)).toMatchObject({ min: 12 });
  });

  test("leaves a valid edit alone and does not mutate the settings given", () => {
    expect(clampTarget(settings, "max", 18)).toMatchObject({ min: 10, max: 18 });
    expect(settings.max).toBe(20);
  });
});
