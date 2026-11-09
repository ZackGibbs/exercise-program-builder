import type { Catalog } from "../data/catalog.ts";
import { canStep, pickVariation } from "../model/ladder.ts";
import { MAX_SETS, MIN_SETS } from "../model/program.ts";
import type { Program, ProgramItem, Settings } from "../types.ts";
import { escapeHtml, plural } from "./html.ts";

/** The add list: one option per family that the equipment can reach, grouped by pattern. */
export function addOptionsMarkup(catalog: Catalog, settings: Settings): string {
  return catalog.patternGroups
    .map((group) => {
      const options = catalog.families
        .filter((family) => family.group === group)
        .map((family) => {
          const variation = pickVariation(family, settings.equipment, settings.level);
          if (!variation) return "";
          return `<option value="${escapeHtml(family.id)}">${escapeHtml(variation.name)}</option>`;
        })
        .join("");
      return options ? `<optgroup label="${escapeHtml(group)}">${options}</optgroup>` : "";
    })
    .join("");
}

function rowMarkup(
  entry: ProgramItem,
  day: number,
  index: number,
  catalog: Catalog,
  settings: Settings,
  openFamily: string | null,
): string {
  const family = catalog.familyById.get(entry.family);
  if (!family) return "";
  const name = catalog.variationById(entry.family, entry.variation)?.name ?? family.id;
  const where = `data-d="${day}" data-i="${index}"`;
  const fewer = entry.sets <= MIN_SETS ? " disabled" : "";
  const more = entry.sets >= MAX_SETS ? " disabled" : "";
  const core = family.core_lift ? " core" : "";
  const badge = family.core_lift ? `<span class="badge">Core lift</span>` : "";
  const easier = canStep(family, settings.equipment, entry.variation, -1) ? "" : " disabled";
  const harder = canStep(family, settings.equipment, entry.variation, 1) ? "" : " disabled";

  return `<li class="item${core}" data-f="${escapeHtml(family.id)}">
    <div class="row">
      <div>
        <div class="name">${escapeHtml(name)}</div>
        ${badge}
        <div class="meta">${plural(entry.sets, "set")} of ${escapeHtml(family.reps)}</div>
      </div>
      <button class="remove" data-action="remove" ${where} aria-label="Remove ${escapeHtml(name.toLowerCase())}">&times;</button>
    </div>
    <div class="ctrl">
      <span class="sets"><button class="mini" data-action="sets" ${where} data-delta="-1" aria-label="One fewer set"${fewer}>&minus;</button><b>${entry.sets}</b><button class="mini" data-action="sets" ${where} data-delta="1" aria-label="One more set"${more}>+</button></span>
      <button class="mini" data-action="step" ${where} data-dir="-1"${easier}>Easier</button>
      <button class="mini" data-action="step" ${where} data-dir="1"${harder}>Harder</button>
      <button class="mini${openFamily === family.id ? " on" : ""}" data-action="howto" data-f="${escapeHtml(family.id)}" aria-expanded="${openFamily === family.id}" aria-label="How to do ${escapeHtml(name.toLowerCase())}">How</button>
    </div>
  </li>`;
}

export function dayColumnsMarkup(
  program: Program,
  catalog: Catalog,
  settings: Settings,
  openFamily: string | null = null,
): string {
  const options = addOptionsMarkup(catalog, settings);

  return program
    .map((day, dayIndex) => {
      const shown = day
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => catalog.familyById.has(entry.family));
      const sets = shown.reduce((total, { entry }) => total + entry.sets, 0);
      const rows = shown
        .map(({ entry, index }) =>
          rowMarkup(entry, dayIndex, index, catalog, settings, openFamily),
        )
        .join("");
      const body = rows || `<li class="empty">Add exercises below, or load a starter template.</li>`;

      return `<article class="day">
  <h2>Day ${dayIndex + 1}<span>${plural(shown.length, "exercise", "exercises")}, ${plural(sets, "set")}</span></h2>
  <ul class="items">${body}</ul>
  <div class="add">
    <select id="add-${dayIndex}" aria-label="Exercise to add to day ${dayIndex + 1}">${options}</select>
    <button class="btn" data-action="add" data-d="${dayIndex}">Add</button>
  </div>
</article>`;
    })
    .join("");
}
