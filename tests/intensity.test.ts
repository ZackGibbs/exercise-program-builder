import { describe, expect, test } from "vitest";
import {
  DEFAULT_SETTINGS,
  INTENSITY_PRESETS,
  MAX_TARGET,
  MIN_TARGET,
  sanitizeState,
  STATE_VERSION,
} from "../src/state/store.ts";
import { controlsMarkup } from "../src/ui/controls.ts";
import { catalog, parse, settings } from "./helpers.ts";

const storedWith = (extra: Record<string, unknown>) => ({
  ...DEFAULT_SETTINGS,
  version: STATE_VERSION,
  program: [[], [], []],
  ...extra,
});

describe("the intensity presets", () => {
  test("carry the ranges the design fixes", () => {
    expect(INTENSITY_PRESETS).toEqual({
      build: { min: 10, max: 20 },
      maintain: { min: 6, max: 10 },
      push: { min: 15, max: 25 },
    });
  });

  test("all sit inside the range the number inputs allow", () => {
    for (const { min, max } of Object.values(INTENSITY_PRESETS)) {
      expect(min).toBeGreaterThanOrEqual(MIN_TARGET);
      expect(max).toBeLessThanOrEqual(MAX_TARGET);
      expect(min).toBeLessThanOrEqual(max);
    }
  });

  test("the app opens on building muscle", () => {
    expect(DEFAULT_SETTINGS.intensity).toBe("build");
    expect(DEFAULT_SETTINGS.min).toBe(10);
    expect(DEFAULT_SETTINGS.max).toBe(20);
  });
});

describe("loading state saved before this change", () => {
  test("keeps the program and defaults the intensity", () => {
    const { intensity, ...old } = storedWith({});
    const loaded = sanitizeState(old, catalog);
    expect(loaded).not.toBeNull();
    expect(loaded?.intensity).toBe("build");
  });

  test("an intensity we do not ship falls back rather than costing the program", () => {
    const loaded = sanitizeState(storedWith({ intensity: "beast" }), catalog);
    expect(loaded).not.toBeNull();
    expect(loaded?.intensity).toBe("build");
  });

  test("a stored intensity we do ship survives", () => {
    expect(sanitizeState(storedWith({ intensity: "push" }), catalog)?.intensity).toBe("push");
  });

  test("the state version does not move, so nobody loses a saved program", () => {
    expect(STATE_VERSION).toBe(4);
  });
});

describe("the intensity control", () => {
  test("offers the three presets and custom, and marks the current one", () => {
    const markup = parse(controlsMarkup({ ...settings, intensity: "push" }));
    const options = [...markup.querySelectorAll('input[name="intensity"]')];
    expect(options.map((o) => o.getAttribute("value"))).toEqual([
      "build",
      "maintain",
      "push",
      "custom",
    ]);
    const selected = options.filter((o) => o.hasAttribute("checked"));
    expect(selected).toHaveLength(1);
    expect(selected[0]?.getAttribute("value")).toBe("push");
  });

  test("hides the number inputs behind a preset", () => {
    const markup = parse(controlsMarkup({ ...settings, intensity: "build" }));
    expect(markup.querySelector("#min")).toBeNull();
    expect(markup.querySelector("#max")).toBeNull();
  });

  test("shows the number inputs on custom, carrying the current values", () => {
    const markup = parse(
      controlsMarkup({ ...settings, intensity: "custom", min: 12, max: 18 }),
    );
    expect(markup.querySelector("#min")?.getAttribute("value")).toBe("12");
    expect(markup.querySelector("#max")?.getAttribute("value")).toBe("18");
  });

  test("says what the shading is measuring, in the user's own numbers", () => {
    const markup = parse(
      controlsMarkup({ ...settings, intensity: "maintain", min: 6, max: 10 }),
    );
    expect(markup.textContent).toContain("Shading each muscle against 6 to 10 sets a week.");
  });

  test("never lends the research line to numbers the research does not support", () => {
    for (const [intensity, { min, max }] of Object.entries(INTENSITY_PRESETS)) {
      const markup = parse(
        controlsMarkup({ ...settings, intensity: intensity as never, min, max }),
      );
      expect(markup.textContent).toContain(
        "Most research on muscle growth lands in the 10 to 20 range.",
      );
    }
  });
});
