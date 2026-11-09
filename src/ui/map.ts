import femaleBackSvg from "../../data/body-female-back.svg?raw";
import femaleFrontSvg from "../../data/body-female-front.svg?raw";
import maleBackSvg from "../../data/body-male-back.svg?raw";
import maleFrontSvg from "../../data/body-male-front.svg?raw";
import type { Catalog } from "../data/catalog.ts";
import { formatSets, statusOfRegion, STATUS_TEXT, type VolumeResult } from "../model/volume.ts";
import type { Figure, Settings, Status, View } from "../types.ts";
import { escapeHtml } from "./html.ts";

export interface MapView {
  view: View;
  selectedRegion: string | null;
  hoveredFamily: string | null;
}

/**
 * Status is never carried by colour alone: each one also has its own texture, so a
 * colour-blind reader can tell them apart at a glance. The same textures appear on
 * the legend swatches in styles.css.
 */
export const STATUS_PATTERNS: Record<Status, { texture: string; overlay: string }> = {
  none: { texture: "flat", overlay: "" },
  low: {
    texture: "diagonal",
    overlay: '<path d="M-1,7 L7,-1 M-1,13 L13,-1" stroke="var(--texture)" stroke-width="1.5"/>',
  },
  good: {
    texture: "dots",
    overlay: '<circle cx="3" cy="3" r="1.3" fill="var(--texture)"/><circle cx="9" cy="9" r="1.3" fill="var(--texture)"/>',
  },
  high: {
    texture: "crosshatch",
    overlay:
      '<path d="M-1,7 L7,-1 M-1,13 L13,-1 M-1,-1 L13,13 M-1,5 L7,13" stroke="var(--texture)" stroke-width="1.2"/>',
  },
};

const STATUSES: Status[] = ["none", "low", "good", "high"];

/** Pattern ids are scoped per view, like region ids, so two figures never collide. */
function defsMarkup(view: View): string {
  const patterns = STATUSES.map((status) => {
    const { overlay } = STATUS_PATTERNS[status];
    return `<pattern id="${view}-fill-${status}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="var(--${status})"/>${overlay}</pattern>`;
  }).join("");
  return `<defs>${patterns}</defs>`;
}

const VIEWS: View[] = ["front", "back"];
const CAPTIONS: Record<View, string> = { front: "Front", back: "Back" };
const SOURCE: Record<Figure, Record<View, string>> = {
  male: { front: maleFrontSvg, back: maleBackSvg },
  female: { front: femaleFrontSvg, back: femaleBackSvg },
};

const templates = new Map<string, Element>();

/** The artwork for one figure and view, parsed once and never mutated. */
function template(figure: Figure, view: View): Element {
  const key = `${figure}-${view}`;
  let parsed = templates.get(key);
  if (!parsed) {
    parsed = new DOMParser().parseFromString(SOURCE[figure][view], "image/svg+xml").documentElement;
    templates.set(key, parsed);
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
  const svg = template(settings.figure, view).cloneNode(true) as Element;
  svg.insertAdjacentHTML("afterbegin", defsMarkup(view));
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
      // Fading everything else is what makes the highlight readable: an outline
      // alone competes with four status fills and the muscle separation lines.
      if (hovered.primary_regions.includes(region.id)) classes.push("hl-p");
      else if (hovered.secondary_regions.includes(region.id)) classes.push("hl-s");
      else classes.push("hl-off");
    }

    element.setAttribute("id", `${view}-${region.id}`);
    element.setAttribute("data-region", region.id);
    element.setAttribute("data-group", region.group);
    element.setAttribute("class", classes.join(" "));
    element.setAttribute("fill", `url(#${view}-fill-${status})`);
    element.setAttribute("tabindex", "0");
    element.setAttribute("role", "button");
    element.setAttribute(
      "aria-label",
      `${region.name}: ${formatSets(sets)} weekly sets, ${STATUS_TEXT[status].toLowerCase()}`,
    );
  }

  return svg.outerHTML;
}


export interface RegionTip {
  title: string;
  detail: string;
}

/**
 * What a muscle says when the pointer is on it. The detail names the group as
 * well as the count, because the count is the group's: every region of a group
 * shades and reports the same number, so a region whose group has a better
 * trained sibling reads as trained unless the group is named.
 */
export function regionTip(
  regionId: string,
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): RegionTip | null {
  const region = catalog.regionById.get(regionId);
  if (!region) return null;
  const group = catalog.groupById.get(region.group);
  if (!group) return null;
  const sets = volumes.byGroup[region.group] ?? 0;
  const status = statusOfRegion(regionId, volumes, catalog, settings);
  return {
    title: region.name,
    detail: `${group.name}: ${formatSets(sets)} weekly sets, ${STATUS_TEXT[status].toLowerCase()}`,
  };
}

/**
 * Hidden from screen readers on purpose: each region already carries the same
 * sentence as its aria-label, and a reader should not hear it twice.
 */
export function tipMarkup(tip: RegionTip): string {
  return `<div data-tip aria-hidden="true"><b>${escapeHtml(tip.title)}</b><span>${escapeHtml(tip.detail)}</span></div>`;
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
