import backSvg from "../../data/body-back.svg?raw";
import frontSvg from "../../data/body-front.svg?raw";
import type { Catalog } from "../data/catalog.ts";
import { formatSets, statusOfRegion, STATUS_TEXT, type VolumeResult } from "../model/volume.ts";
import type { Settings, View } from "../types.ts";

export interface MapView {
  view: View;
  selectedRegion: string | null;
  hoveredFamily: string | null;
}

const VIEWS: View[] = ["front", "back"];
const CAPTIONS: Record<View, string> = { front: "Front", back: "Back" };
const SOURCE: Record<View, string> = { front: frontSvg, back: backSvg };

const templates: Partial<Record<View, Element>> = {};

/** The parsed figure for a view, parsed once and never mutated. */
function template(view: View): Element {
  let parsed = templates[view];
  if (!parsed) {
    parsed = new DOMParser().parseFromString(SOURCE[view], "image/svg+xml").documentElement;
    templates[view] = parsed;
  }
  return parsed;
}

/**
 * One figure, with every region shaded by its parent group's weekly status and
 * marked for the current hover and selection.
 *
 * Region element ids are rewritten to `<view>-<regionId>` because four regions are
 * drawn in both views; the region id itself moves to `data-region`, which is what
 * every caller selects on.
 */
export function figureMarkup(
  view: View,
  catalog: Catalog,
  volumes: VolumeResult,
  settings: Settings,
  viewState: MapView,
): string {
  const svg = template(view).cloneNode(true) as Element;
  const hovered = viewState.hoveredFamily
    ? catalog.familyById.get(viewState.hoveredFamily)
    : undefined;

  for (const region of catalog.regions) {
    if (!region.views.includes(view)) continue;
    const element = svg.querySelector(`[id="${region.id}"]`);
    if (!element) continue;

    const sets = volumes.byGroup[region.group] ?? 0;
    const status = statusOfRegion(region.id, volumes, catalog, settings);
    const classes = ["m", `st-${status}`];
    if (viewState.selectedRegion === region.id) classes.push("sel");
    if (hovered) {
      if (hovered.primary_regions.includes(region.id)) classes.push("hl-p");
      else if (hovered.secondary_regions.includes(region.id)) classes.push("hl-s");
    }

    element.setAttribute("id", `${view}-${region.id}`);
    element.setAttribute("data-region", region.id);
    element.setAttribute("data-group", region.group);
    element.setAttribute("class", classes.join(" "));
    element.setAttribute("tabindex", "0");
    element.setAttribute("role", "button");
    element.setAttribute(
      "aria-label",
      `${region.name}: ${formatSets(sets)} weekly sets, ${STATUS_TEXT[status].toLowerCase()}`,
    );
  }

  return svg.outerHTML;
}

/** Both figures, side by side, with their captions. Replaces whatever is there. */
export function renderFigures(
  container: HTMLElement,
  catalog: Catalog,
  volumes: VolumeResult,
  settings: Settings,
  viewState: MapView,
): void {
  container.innerHTML = VIEWS.map(
    (view) =>
      `<div class="fig">${figureMarkup(view, catalog, volumes, settings, { ...viewState, view })}${CAPTIONS[view]}</div>`,
  ).join("");
}
