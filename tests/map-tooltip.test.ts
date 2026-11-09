import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { regionTip, tipMarkup } from "../src/ui/map.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { clearEvents } from "../src/analytics/events.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog, parse, settings } from "./helpers.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const empty = computeVolumes([[]], catalog);

/**
 * Hovering a muscle said nothing but outline it. The figure is the point of the
 * app, so it should answer the obvious question where the pointer already is.
 * Asked for on 9 November 2026.
 */
describe("what a hovered muscle says", () => {
  test("names the region and reports its group's weekly sets", () => {
    const volumes = computeVolumes([[item("hipthrust", "barbell-hip-thrust", 12)]], catalog);
    expect(regionTip("glute_max", volumes, catalog, settings)).toEqual({
      title: "Glute max",
      detail: "Glutes: 12 weekly sets, in target range",
    });
  });

  test("names the group too, because the sets are the group's and not the region's", () => {
    const tip = regionTip("glute_med", empty, catalog, settings);
    expect(tip?.title).toBe("Glute med");
    expect(tip?.detail).toContain("Glutes:");
  });

  test("counts a half set as a half, the way the panel does", () => {
    const volumes = computeVolumes([[item("squat", "barbell-back-squat", 3)]], catalog);
    expect(regionTip("adductors", volumes, catalog, settings)?.detail)
      .toBe("Adductors: 1.5 weekly sets, below target");
  });

  test("says nothing for a region that is not in the data", () => {
    expect(regionTip("ghost", empty, catalog, settings)).toBeNull();
  });

  test("is hidden from screen readers, which already hear the region's own label", () => {
    const doc = parse(`<div>${tipMarkup({ title: "Glute max", detail: "Glutes: 0 weekly sets, not trained" })}</div>`);
    const tip = doc.querySelector("[data-tip]");
    expect(tip?.getAttribute("aria-hidden")).toBe("true");
    expect(tip?.textContent).toContain("Glute max");
    expect(tip?.textContent).toContain("Glutes: 0 weekly sets, not trained");
  });
});

describe("the tooltip on the figure", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const glute = () => root.querySelector('[data-region="glute_max"]') as Element;
  const tip = () => root.querySelector("#tip") as HTMLElement;
  const send = (el: Element, type: string) =>
    el.dispatchEvent(new MouseEvent(type, { bubbles: true }));

  test("starts hidden", () => {
    expect(tip().hidden).toBe(true);
  });

  test("appears on hover, naming the muscle under the pointer", () => {
    send(glute(), "pointerover");
    expect(tip().hidden).toBe(false);
    expect(tip().textContent).toContain("Glute max");
  });

  test("goes away when the pointer leaves", () => {
    send(glute(), "pointerover");
    send(glute(), "pointerout");
    expect(tip().hidden).toBe(true);
  });

  test("appears on keyboard focus as well, since the map is tabbable", () => {
    (glute() as SVGElement & HTMLElement).focus();
    send(glute(), "focusin");
    expect(tip().hidden).toBe(false);
    expect(tip().textContent).toContain("Glute max");
  });

  test("closes on Escape, so it can never trap the view", () => {
    send(glute(), "pointerover");
    root.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(tip().hidden).toBe(true);
  });

  test("ignores a hover that is not on a muscle", () => {
    send(root.querySelector("#legend") as Element, "pointerover");
    expect(tip().hidden).toBe(true);
  });
});

/**
 * Where each answer sits. The muscle detail answers a click on the figure, so
 * it belongs directly under the figure rather than below a how-to and a
 * frequency grid that answer something else. Asked for on 9 November 2026.
 */
describe("the order of the panel", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const idsIn = (selector: string): string[] =>
    [...(root.querySelector(selector)?.children ?? [])].map((el) => el.id).filter(Boolean);
  const order = (): string[] => idsIn(".panel");

  // Rewritten for the scoreboard layout of 9 November 2026: the figure and its
  // detail moved out of the rail into their own card on the stage.
  test("puts the muscle detail directly below the figure and its legend", () => {
    expect(idsIn(".mapcard")).toEqual(["figures", "tip", "legend", "detail"]);
  });

  test("keeps the figure first, since everything else answers for it", () => {
    expect(idsIn(".mapcard")[0]).toBe("figures");
  });

  // The how-to left the panel on 9 November 2026 for the row it answers for.
  test("holds no how-to block, which now opens in the day column", () => {
    expect(order()).not.toContain("howto");
  });

});
