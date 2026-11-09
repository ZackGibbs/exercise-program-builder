import type { Catalog } from "../data/catalog.ts";
import { canStep, pickVariation } from "../model/ladder.ts";
import { MAX_SETS, MIN_SETS } from "../model/program.ts";
import type { Program, ProgramItem, Settings } from "../types.ts";
import { escapeHtml, plural } from "./html.ts";
import { howToMarkup } from "./howto.ts";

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
  openAt: string | null = null,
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

  // The how-to opens here, under the row it answers for, rather than in the far
  // panel. One copy, in the one place it makes sense, so a screen reader never
  // meets the same links twice and nobody has to go looking for the answer.
  // One row, not one family. The same lift can sit in two days of a week, and
  // keying on the family opened a how-to under every copy of it at once. When a
  // position is given it decides; the family alone is the older, looser call.
  const open = openAt !== null ? openAt === `${day}-${index}` : openFamily === family.id;
  const howToId = `howto-${day}-${index}`;
  const howTo = open
    ? `<div class="howto" id="${howToId}">${howToMarkup(family.id, catalog, name, entry.variation)}</div>`
    : "";

  return `<li class="item${core}${open ? " open" : ""}" data-f="${escapeHtml(family.id)}">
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
      <button class="mini${open ? " on" : ""}" data-action="howto" ${where} data-f="${escapeHtml(family.id)}" aria-expanded="${open}"${open ? ` aria-controls="${howToId}"` : ""} aria-label="How to do ${escapeHtml(name.toLowerCase())}">How</button>
    </div>
    ${howTo}
  </li>`;
}

/**
 * The day switcher, drawn only below 960px by the stylesheet. One day at a time
 * is both shorter to scroll and closer to the moment it is read in: standing in
 * a gym, today is the only day that matters. A one day program gets no
 * switcher, because there is nothing to switch between.
 *
 * Buttons with aria-pressed rather than a tablist: on a wide screen every day is
 * visible at once and the switcher is gone, so calling these tabs would promise
 * a relationship the layout does not keep.
 */
function daySwitcherMarkup(dayCount: number, visibleDay: number): string {
  if (dayCount < 2) return "";
  const buttons = Array.from({ length: dayCount }, (_, index) => {
    const on = index === visibleDay;
    return `<button class="mini${on ? " on" : ""}" data-action="day" data-d="${index}" aria-pressed="${on}" aria-label="Show day ${index + 1}">Day ${index + 1}</button>`;
  }).join("");
  return `<div class="day-tabs" role="group" aria-label="Which day to show">${buttons}</div>`;
}

export function dayColumnsMarkup(
  program: Program,
  catalog: Catalog,
  settings: Settings,
  openFamily: string | null = null,
  visibleDay = 0,
  openAt: string | null = null,
): string {
  const options = addOptionsMarkup(catalog, settings);
  // A day index from state can outlive the program it pointed into, when the day
  // count drops. Falling back to the first day beats rendering nothing at all.
  const shownDay = visibleDay >= 0 && visibleDay < program.length ? visibleDay : 0;

  return daySwitcherMarkup(program.length, shownDay) + program
    .map((day, dayIndex) => {
      const shown = day
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => catalog.familyById.has(entry.family));
      const sets = shown.reduce((total, { entry }) => total + entry.sets, 0);
      const rows = shown
        .map(({ entry, index }) =>
          rowMarkup(entry, dayIndex, index, catalog, settings, openFamily, openAt),
        )
        .join("");
      const body = rows || `<li class="empty">Add exercises below, or load a starter template.</li>`;

      return `<article class="day${dayIndex === shownDay ? " on" : ""}">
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
