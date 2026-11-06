import type { Catalog } from "../data/catalog.ts";
import { pickVariation } from "../model/ladder.ts";
import { fewestDay, gapsFor, suggestFor } from "../model/program.ts";
import {
  formatSets,
  statusFor,
  STATUS_TEXT,
  type Contribution,
  type VolumeResult,
} from "../model/volume.ts";
import type { Family, Program, Settings, Status } from "../types.ts";
import { escapeHtml } from "./html.ts";

const STATUSES: Status[] = ["none", "low", "good", "high"];

/**
 * A direct row adds its full set count, so it reads plainly. An indirect row adds
 * half, so it says both numbers: the list has to add up to the headline above it.
 */
function contributionText(c: Contribution): string {
  const sets = `${c.sets} ${c.sets === 1 ? "set" : "sets"}`;
  return c.direct ? `${c.sets} direct ${c.sets === 1 ? "set" : "sets"}` : `${sets}, counted as ${formatSets(c.counted)}`;
}

export function legendMarkup(): string {
  return STATUSES.map(
    (status) => `<span><i class="sw sw-${status}"></i>${STATUS_TEXT[status]}</span>`,
  ).join("");
}

export function summaryMarkup(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): string {
  const majors = catalog.groups.filter((group) => group.major);
  const inRange = majors.filter(
    (group) =>
      statusFor(volumes.byGroup[group.id] ?? 0, settings.min, settings.max) === "good",
  ).length;
  return `${inRange} of ${majors.length} major muscle groups are in your ${settings.min} to ${settings.max} weekly set range.`;
}

function suggestButton(
  family: Family,
  program: Program,
  settings: Settings,
  groupId: string,
): string {
  const variation = pickVariation(family, settings.equipment, settings.level);
  if (!variation) return "";
  const day = fewestDay(program) + 1;
  return `<button class="mini suggest" data-action="suggest" data-f="${escapeHtml(family.id)}" data-group="${escapeHtml(groupId)}">Add ${escapeHtml(variation.name.toLowerCase())} to day ${day}</button>`;
}

/**
 * Detail for the selected region, reported at its parent group's level: clicking any
 * of the three quad heads opens "Quads", because volume targets live on groups.
 */
export function detailMarkup(
  selectedRegion: string | null,
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
  program: Program,
): string {
  if (!selectedRegion) {
    return `<h3>Muscle detail</h3><p class="meta">Select a muscle on the map to see what trains it. Hover an exercise to see the muscles it works.</p>`;
  }

  const region = catalog.regionById.get(selectedRegion);
  const group = region ? catalog.groupById.get(region.group) : undefined;
  if (!group) {
    return `<h3>Muscle detail</h3><p class="meta">That muscle is not in the data.</p>`;
  }

  const sets = volumes.byGroup[group.id] ?? 0;
  const status = statusFor(sets, settings.min, settings.max);
  const rows = (volumes.contributions[group.id] ?? [])
    .map(
      (c) =>
        `<li>${escapeHtml(c.variationName)} (day ${c.day + 1})<span>${contributionText(c)}</span></li>`,
    )
    .join("");
  const suggestions = suggestFor(group.id, program, catalog, settings)
    .map((family) => suggestButton(family, program, settings, group.id))
    .filter(Boolean)
    .join(" ");

  return `<h3>${escapeHtml(group.name)}</h3>
    <p>${formatSets(sets)} weekly sets, ${STATUS_TEXT[status].toLowerCase()}.</p>
    ${rows ? `<ul class="contrib">${rows}</ul>` : `<p class="meta">Nothing in this program trains it yet.</p>`}
    ${suggestions ? `<p>${suggestions}</p>` : ""}`;
}

export function gapsMarkup(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
  program: Program,
): string {
  if (!program.some((day) => day.length > 0)) {
    return `<h3>Gaps</h3><p class="meta">Your program is empty.</p>`;
  }

  const gaps = gapsFor(volumes, catalog, settings);
  if (gaps.length === 0) {
    return `<h3>Gaps</h3><p>Every major muscle group reaches at least ${settings.min} weekly sets.</p>`;
  }

  const rows = gaps
    .map((groupId) => {
      const group = catalog.groupById.get(groupId);
      if (!group) return "";
      const [first] = suggestFor(groupId, program, catalog, settings);
      const button = first ? suggestButton(first, program, settings, groupId) : "";
      const sets = formatSets(volumes.byGroup[groupId] ?? 0);
      return `<div class="gap"><span><strong>${escapeHtml(group.name)}</strong>: ${sets} of ${settings.min} sets</span>${button}</div>`;
    })
    .join("");

  return `<h3>Gaps</h3>${rows}`;
}
