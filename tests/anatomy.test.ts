import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { catalog } from "./helpers.ts";
import type { Figure, View } from "../src/types.ts";

const VIEWS: View[] = ["front", "back"];
const FIGURES: Figure[] = ["male", "female"];
/** Every figure and view the app can draw. */
const SHEETS = FIGURES.flatMap((figure) => VIEWS.map((view) => [figure, view] as const));

const source = new Map(
  SHEETS.map(([figure, view]) =>
    [`${figure}-${view}`, readFileSync(`data/body-${figure}-${view}.svg`, "utf8")] as const,
  ),
);

function doc(figure: Figure, view: View): Document {
  return new DOMParser().parseFromString(source.get(`${figure}-${view}`)!, "image/svg+xml");
}

function regionsIn(view: View): string[] {
  return catalog.regions.filter((r) => r.views.includes(view)).map((r) => r.id);
}

describe.each(SHEETS)("the %s %s sheet", (figure, view) => {
  test("has exactly one element per region the data assigns to it", () => {
    const parsed = doc(figure, view);
    for (const id of regionsIn(view)) {
      expect(parsed.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    }
  });

  test("carries no id that is not a region", () => {
    const ids = [...doc(figure, view).querySelectorAll("[id]")].map((el) => el.id);
    for (const id of ids) expect(catalog.regionById.has(id)).toBe(true);
  });

  test("omits every region the data assigns to the other view only", () => {
    const parsed = doc(figure, view);
    const mine = new Set(regionsIn(view));
    for (const region of catalog.regions) {
      if (mine.has(region.id)) continue;
      expect(parsed.querySelector(`[id="${region.id}"]`)).toBeNull();
    }
  });

  test("declares a viewBox and parses without error", () => {
    const parsed = doc(figure, view);
    expect(parsed.querySelector("parsererror")).toBeNull();
    expect(parsed.documentElement.getAttribute("viewBox")).toBe("0 0 200 384");
  });

  test("leaves fill, stroke, and class on the region groups to the app", () => {
    const parsed = doc(figure, view);
    for (const id of regionsIn(view)) {
      const el = parsed.querySelector(`[id="${id}"]`);
      expect(el?.getAttribute("fill")).toBeFalsy();
      expect(el?.getAttribute("stroke")).toBeFalsy();
      expect(el?.getAttribute("class")).toBeFalsy();
    }
  });

  test("draws a silhouette that is not a region and not interactive", () => {
    const sil = doc(figure, view).querySelector(".sil");
    expect(sil).not.toBeNull();
    expect(sil?.hasAttribute("id")).toBe(false);
    expect(sil?.getAttribute("tabindex")).toBeNull();
  });

  test("gives every region group some geometry to draw", () => {
    const parsed = doc(figure, view);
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

/**
 * Every region the figures draw gets a tab stop and an aria label, so a region
 * no family can train is a permanent dead end for a keyboard user. Approved on
 * 9 November 2026: keep the regions and give each one a family, rather than
 * stop drawing it. See docs/mapping-review-2026-11-09.md.
 */
test("every drawn region can be trained by at least one family", () => {
  const named = new Set(
    catalog.families.flatMap((f) => [...f.primary_regions, ...f.secondary_regions]),
  );
  const unreachable = catalog.regions.map((r) => r.id).filter((id) => !named.has(id));
  expect(unreachable).toEqual([]);
});

test("every drawn region is some family's primary, not only a secondary", () => {
  const primary = new Set(catalog.families.flatMap((f) => f.primary_regions));
  const secondaryOnly = catalog.regions.map((r) => r.id).filter((id) => !primary.has(id));
  expect(secondaryOnly).toEqual(["serratus", "lower_traps", "teres_infraspinatus"]);
});
