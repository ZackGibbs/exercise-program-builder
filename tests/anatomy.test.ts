import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { catalog } from "./helpers.ts";
import type { View } from "../src/types.ts";

const VIEWS: View[] = ["front", "back"];

const source: Record<View, string> = {
  front: readFileSync("data/body-front.svg", "utf8"),
  back: readFileSync("data/body-back.svg", "utf8"),
};

function doc(view: View): Document {
  return new DOMParser().parseFromString(source[view], "image/svg+xml");
}

function regionsIn(view: View): string[] {
  return catalog.regions.filter((r) => r.views.includes(view)).map((r) => r.id);
}

describe.each(VIEWS)("the %s view", (view) => {
  test("has exactly one element per region the data assigns to it", () => {
    const parsed = doc(view);
    for (const id of regionsIn(view)) {
      expect(parsed.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    }
  });

  test("carries no id that is not a region", () => {
    const ids = [...doc(view).querySelectorAll("[id]")].map((el) => el.id);
    for (const id of ids) expect(catalog.regionById.has(id)).toBe(true);
  });

  test("omits every region the data assigns to the other view only", () => {
    const parsed = doc(view);
    const mine = new Set(regionsIn(view));
    for (const region of catalog.regions) {
      if (mine.has(region.id)) continue;
      expect(parsed.querySelector(`[id="${region.id}"]`)).toBeNull();
    }
  });

  test("declares a viewBox and parses without error", () => {
    const parsed = doc(view);
    expect(parsed.querySelector("parsererror")).toBeNull();
    expect(parsed.documentElement.getAttribute("viewBox")).toBe("0 0 200 384");
  });

  test("leaves fill, stroke, and class on the region groups to the app", () => {
    const parsed = doc(view);
    for (const id of regionsIn(view)) {
      const el = parsed.querySelector(`[id="${id}"]`);
      expect(el?.getAttribute("fill")).toBeFalsy();
      expect(el?.getAttribute("stroke")).toBeFalsy();
      expect(el?.getAttribute("class")).toBeFalsy();
    }
  });

  test("draws a silhouette that is not a region and not interactive", () => {
    const sil = doc(view).querySelector(".sil");
    expect(sil).not.toBeNull();
    expect(sil?.hasAttribute("id")).toBe(false);
    expect(sil?.getAttribute("tabindex")).toBeNull();
  });

  test("gives every region group some geometry to draw", () => {
    const parsed = doc(view);
    for (const id of regionsIn(view)) {
      expect(parsed.querySelector(`[id="${id}"]`)?.children.length).toBeGreaterThan(0);
    }
  });
});

test("the two views between them draw every region in the data", () => {
  const drawn = new Set([...regionsIn("front"), ...regionsIn("back")]);
  expect(drawn.size).toBe(catalog.regions.length);
});

test("four regions are drawn in both views", () => {
  const both = catalog.regions.filter((r) => r.views.length === 2).map((r) => r.id);
  expect(both.sort()).toEqual(["gastrocnemius", "obliques", "side_delts", "upper_traps"]);
});
