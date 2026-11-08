import { describe, expect, test } from "vitest";
import { figureMarkup, renderFigures } from "../src/ui/map.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { MapView } from "../src/ui/map.ts";
import type { Program, View } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const empty = computeVolumes([[]], catalog);
const idle = (view: View): MapView => ({ view, selectedRegion: null, hoveredFamily: null });

const classesOf = (el: Element | null): string[] =>
  (el?.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);

const region = (markup: string, id: string) =>
  parse(markup).querySelector(`[data-region="${id}"]`);

describe("status shading", () => {
  test("every region takes its status from its parent group", () => {
    const volumes = computeVolumes([[item("squat", "goblet-squat", 12)]], catalog);
    const markup = figureMarkup("front", catalog, volumes, settings, idle("front"));
    expect(classesOf(region(markup, "vastus_medialis"))).toContain("st-good");
    expect(classesOf(region(markup, "rectus_femoris"))).toContain("st-good");
    expect(classesOf(region(markup, "vastus_lateralis"))).toContain("st-good");
    expect(classesOf(region(markup, "serratus"))).toContain("st-none");
  });

  test("every region carries exactly one status class", () => {
    const volumes = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    for (const view of ["front", "back"] as View[]) {
      const markup = figureMarkup(view, catalog, volumes, settings, idle(view));
      for (const r of catalog.regions.filter((r) => r.views.includes(view))) {
        const classes = classesOf(region(markup, r.id));
        expect(classes.filter((c) => c.startsWith("st-"))).toHaveLength(1);
        expect(classes).toContain("m");
      }
    }
  });

  test("a group above the range shades high, not good", () => {
    const volumes = computeVolumes(
      [[item("curl", "dumbbell-curl", 8), item("curl", "barbell-curl", 8), item("curl", "cable-curl", 8)]],
      catalog,
    );
    const markup = figureMarkup("front", catalog, volumes, settings, idle("front"));
    expect(classesOf(region(markup, "biceps"))).toContain("st-high");
  });
});

describe("hover highlighting", () => {
  test("outlines primary and secondary regions differently", () => {
    const markup = figureMarkup("front", catalog, empty, settings, {
      ...idle("front"),
      hoveredFamily: "squat",
    });
    expect(classesOf(region(markup, "vastus_lateralis"))).toContain("hl-p");
    expect(classesOf(region(markup, "rectus_femoris"))).toContain("hl-p");
    expect(classesOf(region(markup, "adductors"))).toContain("hl-s");
    expect(classesOf(region(markup, "biceps"))).not.toContain("hl-p");
    expect(classesOf(region(markup, "biceps"))).not.toContain("hl-s");
  });

  test("fades the regions an exercise does not train, so the ones it does stand out", () => {
    const markup = figureMarkup("front", catalog, empty, settings, {
      ...idle("front"),
      hoveredFamily: "squat",
    });
    expect(classesOf(region(markup, "biceps"))).toContain("hl-off");
    expect(classesOf(region(markup, "vastus_lateralis"))).not.toContain("hl-off");
    expect(classesOf(region(markup, "adductors"))).not.toContain("hl-off");
  });

  test("fades nothing while no exercise is hovered", () => {
    const markup = figureMarkup("front", catalog, empty, settings, idle("front"));
    expect(parse(markup).querySelectorAll(".hl-off")).toHaveLength(0);
  });

  test("no region is ever marked both primary and secondary", () => {
    for (const family of catalog.families) {
      for (const view of ["front", "back"] as View[]) {
        const markup = figureMarkup(view, catalog, empty, settings, {
          ...idle(view),
          hoveredFamily: family.id,
        });
        for (const r of catalog.regions.filter((r) => r.views.includes(view))) {
          const classes = classesOf(region(markup, r.id));
          expect(classes.includes("hl-p") && classes.includes("hl-s")).toBe(false);
        }
      }
    }
  });

  test("hovering a family that is not in the data highlights nothing", () => {
    const markup = figureMarkup("front", catalog, empty, settings, {
      ...idle("front"),
      hoveredFamily: "ghost",
    });
    expect(markup).not.toContain("hl-p");
    expect(markup).not.toContain("hl-s");
  });

  test("a secondary region in the other view is left alone", () => {
    const markup = figureMarkup("front", catalog, empty, settings, {
      ...idle("front"),
      hoveredFamily: "hinge",
    });
    expect(classesOf(region(markup, "upper_traps"))).toContain("hl-s");
  });
});

describe("selection", () => {
  test("marks the selected region only", () => {
    const markup = figureMarkup("back", catalog, empty, settings, {
      ...idle("back"),
      selectedRegion: "lats",
    });
    expect(classesOf(region(markup, "lats"))).toContain("sel");
    expect(classesOf(region(markup, "glute_max"))).not.toContain("sel");
  });

  test("marks a region selected in both views when it is drawn in both", () => {
    for (const view of ["front", "back"] as View[]) {
      const markup = figureMarkup(view, catalog, empty, settings, {
        ...idle(view),
        selectedRegion: "upper_traps",
      });
      expect(classesOf(region(markup, "upper_traps"))).toContain("sel");
    }
  });
});

describe("identity and accessibility", () => {
  test("scopes region ids to the view so both figures can share a page", () => {
    const front = figureMarkup("front", catalog, empty, settings, idle("front"));
    const back = figureMarkup("back", catalog, empty, settings, idle("back"));
    expect(region(front, "side_delts")?.id).toBe("front-side_delts");
    expect(region(back, "side_delts")?.id).toBe("back-side_delts");
  });

  test("records the parent group on each region", () => {
    const markup = figureMarkup("front", catalog, empty, settings, idle("front"));
    expect(region(markup, "vastus_medialis")?.getAttribute("data-group")).toBe("quads");
  });

  test("makes each region focusable and labelled with its sets and status", () => {
    const volumes = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    const el = region(figureMarkup("front", catalog, volumes, settings, idle("front")), "biceps");
    expect(el?.getAttribute("tabindex")).toBe("0");
    expect(el?.getAttribute("role")).toBe("button");
    expect(el?.getAttribute("aria-label")).toBe("Biceps: 3 weekly sets, below target");
  });

  test("labels a half set and an untrained region readably", () => {
    const volumes = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    const markup = figureMarkup("front", catalog, volumes, settings, idle("front"));
    expect(region(markup, "forearm_flexors")?.getAttribute("aria-label"))
      .toBe("Forearm flexors: 1.5 weekly sets, below target");
    expect(region(markup, "serratus")?.getAttribute("aria-label"))
      .toBe("Serratus anterior: 0 weekly sets, not trained");
  });

  test("leaves the silhouette out of the tab order", () => {
    const sil = parse(figureMarkup("front", catalog, empty, settings, idle("front")))
      .querySelector(".sil");
    expect(sil).not.toBeNull();
    expect(sil?.getAttribute("tabindex")).toBeNull();
    expect(sil?.getAttribute("role")).toBeNull();
  });
});

describe("renderFigures", () => {
  test("writes both views with captions into the container", () => {
    const host = document.createElement("div");
    renderFigures(host, catalog, empty, settings, { ...idle("front") });
    expect(host.querySelectorAll("svg")).toHaveLength(2);
    expect(host.textContent).toContain("Front");
    expect(host.textContent).toContain("Back");
  });

  test("leaves no duplicate element ids across the two figures", () => {
    const host = document.createElement("div");
    renderFigures(host, catalog, empty, settings, { ...idle("front") });
    const ids = [...host.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("re-rendering replaces rather than appends", () => {
    const host = document.createElement("div");
    renderFigures(host, catalog, empty, settings, { ...idle("front") });
    renderFigures(host, catalog, empty, settings, { ...idle("front") });
    expect(host.querySelectorAll("svg")).toHaveLength(2);
  });

  test("survives a program naming a family that is no longer in the data", () => {
    const volumes = computeVolumes([[item("ghost", "ghost", 3)] as Program[number]], catalog);
    const host = document.createElement("div");
    expect(() => renderFigures(host, catalog, volumes, settings, { ...idle("front") })).not.toThrow();
  });
});
