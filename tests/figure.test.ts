import { describe, expect, test } from "vitest";
import { figureMarkup } from "../src/ui/map.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { figureToggleMarkup } from "../src/ui/controls.ts";
import { DEFAULT_SETTINGS, sanitizeState, STATE_VERSION } from "../src/state/store.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Figure, View } from "../src/types.ts";

const empty = computeVolumes([[]], catalog);
const FIGURES: Figure[] = ["male", "female"];
const VIEWS: View[] = ["front", "back"];

const idle = (view: View) => ({ view, selectedRegion: null, hoveredFamily: null });
const draw = (figure: Figure, view: View) =>
  figureMarkup(view, catalog, empty, { ...settings, figure }, idle(view));

describe("choosing a figure", () => {
  test("draws different artwork for each figure", () => {
    for (const view of VIEWS) {
      expect(draw("female", view)).not.toBe(draw("male", view));
    }
  });

  test("both figures carry every region the data assigns to the view", () => {
    for (const figure of FIGURES) {
      for (const view of VIEWS) {
        const svg = parse(draw(figure, view));
        for (const region of catalog.regions.filter((r) => r.views.includes(view))) {
          expect(svg.querySelectorAll(`[data-region="${region.id}"]`)).toHaveLength(1);
        }
      }
    }
  });

  test("shades and labels regions the same way whichever figure is drawn", () => {
    const volumes = computeVolumes([[{ family: "curl", variation: "dumbbell-curl", sets: 3 }]], catalog);
    const label = (figure: Figure) =>
      parse(figureMarkup("front", catalog, volumes, { ...settings, figure }, idle("front")))
        .querySelector('[data-region="biceps"]')
        ?.getAttribute("aria-label");
    expect(label("female")).toBe("Biceps: 3 weekly sets, below target");
    expect(label("male")).toBe(label("female"));
  });

  test("scopes element ids by view so two figures never collide", () => {
    for (const figure of FIGURES) {
      const front = parse(draw(figure, "front"));
      const back = parse(draw(figure, "back"));
      expect(front.querySelector('[data-region="side_delts"]')?.id).toBe("front-side_delts");
      expect(back.querySelector('[data-region="side_delts"]')?.id).toBe("back-side_delts");
    }
  });
});

describe("the figure setting", () => {
  test("defaults to the male figure", () => {
    expect(DEFAULT_SETTINGS.figure).toBe("male");
  });

  test("survives a round trip through storage", () => {
    const stored = { ...DEFAULT_SETTINGS, figure: "female", version: STATE_VERSION, program: [[], [], []] };
    expect(sanitizeState(stored, catalog)?.figure).toBe("female");
  });

  test("rejects a figure that is not one we draw", () => {
    const stored = { ...DEFAULT_SETTINGS, figure: "other", version: STATE_VERSION, program: [[], [], []] };
    expect(sanitizeState(stored, catalog)).toBeNull();
  });
});

describe("the figure control", () => {
  test("offers both figures and marks the current one", () => {
    const markup = parse(figureToggleMarkup({ ...settings, figure: "female" }));
    const buttons = [...markup.querySelectorAll('[data-action="figure"]')];
    expect(buttons.map((b) => b.getAttribute("data-figure"))).toEqual(["male", "female"]);
    const pressed = buttons.filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(pressed).toHaveLength(1);
    expect(pressed[0]?.getAttribute("data-figure")).toBe("female");
  });

  test("names the control for screen readers", () => {
    const markup = parse(figureToggleMarkup(settings));
    expect(markup.querySelector('[aria-label="Figure"]')).not.toBeNull();
  });
});
