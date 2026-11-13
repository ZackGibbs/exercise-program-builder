import type { Catalog } from "../data/catalog.ts";
import { pickVariation } from "../model/ladder.ts";
import { trainingDays } from "../model/frequency.ts";
import { fewestDay, gapsFor, suggestFor } from "../model/program.ts";
import {
  formatSets,
  statusFor,
  STATUS_TEXT,
  type Contribution,
  type VolumeResult,
} from "../model/volume.ts";
import type { Family, Group, Program, Settings, Status } from "../types.ts";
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

/**
 * The score: the summary sentence with its count pulled out as the biggest
 * thing on the page. The text still reads as the same sentence, so nothing is
 * lost to a screen reader or to anyone who copies it.
 */
export function scoreMarkup(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): string {
  const majors = catalog.groups.filter((group) => group.major);
  const inRange = majors.filter(
    (group) =>
      statusFor(volumes.byGroup[group.id] ?? 0, settings.min, settings.max) === "good",
  ).length;
  return `<b class="num">${inRange}</b> <span class="of">of ${majors.length}</span> <span class="what">major muscle groups are in your ${settings.min} to ${settings.max} weekly set range.</span>`;
}

/**
 * How many major groups sit in each status, as words with a count: the same
 * four statuses the map and the legend use. The score says how many are in
 * range; this says where the rest are.
 */
export function tallyMarkup(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): string {
  const counts: Record<Status, number> = { none: 0, low: 0, good: 0, high: 0 };
  for (const group of catalog.groups) {
    if (!group.major) continue;
    counts[statusFor(volumes.byGroup[group.id] ?? 0, settings.min, settings.max)] += 1;
  }
  const order: Status[] = ["good", "low", "high", "none"];
  return order
    .map((status) => `<li class="t-${status}"><b>${counts[status]}</b><span>${STATUS_TEXT[status]}</span></li>`)
    .join("");
}

/** A mark per status, so a column of rows can be scanned for the odd one out
 *  without reading it. Decoration: the same status is beside it in words. */
const STATUS_MARK: Record<Status, string> = {
  good: "\u2713",
  low: "\u2193",
  high: "\u2191",
  none: "\u2013",
};

/**
 * One bar per muscle group against the target band, every group the map draws.
 * The major groups come first because they are the score. The smaller ones
 * follow in their own section: the map shades them against the same target,
 * so leaving them off this list made it disagree with the picture above it.
 *
 * The number, the status in words and the day count all print beside the bar,
 * so the colour is a second signal and never the only one.
 *
 * The scale grows with the week: a quarter above the target's top, or the
 * biggest group if that is larger, so no bar can outrun its track.
 */
export function barsMarkup(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
  program: Program,
): string {
  const setsOf = (group: Group): number => volumes.byGroup[group.id] ?? 0;
  const biggest = Math.max(0, ...catalog.groups.map(setsOf));
  const scale = Math.max(settings.max * 1.25, biggest, 1);
  const pct = (sets: number): string => `${Math.min(100, (sets / scale) * 100).toFixed(1)}%`;
  const days = trainingDays(program, catalog);

  const row = (group: Group): string => {
    const sets = setsOf(group);
    const status = statusFor(sets, settings.min, settings.max);
    const count = days[group.id]?.length ?? 0;
    return `<div class="bar-row is-${status}">
      <i class="bar-mark" aria-hidden="true">${STATUS_MARK[status]}</i>
      <span class="bar-name">${escapeHtml(group.name)}</span>
      <span class="bar-track" aria-hidden="true"><i class="bar-band" style="left: ${pct(settings.min)}; width: ${pct(settings.max - settings.min)}"></i><i class="bar-fill st-${status}" style="width: ${pct(sets)}"></i></span>
      <span class="bar-val"><b>${formatSets(sets)}</b> ${STATUS_TEXT[status].toLowerCase()}</span>
      <span class="bar-days">${count} ${count === 1 ? "day" : "days"}</span>
    </div>`;
  };

  // The two ends of the band, numbered once above each section instead of on
  // every row. Hidden from a screen reader, which is told the target in words.
  const axis = `<div class="bar-axis" aria-hidden="true"><i style="left: ${pct(settings.min)}">${settings.min}</i><i style="left: ${pct(settings.max)}">${settings.max}</i></div>`;

  const section = (kind: "major" | "minor", title: string, groups: Group[], note = ""): string => {
    if (groups.length === 0) return "";
    const inRange = groups.filter(
      (group) => statusFor(setsOf(group), settings.min, settings.max) === "good",
    ).length;
    return `<p class="bars-head"><b>${title}</b><span>${inRange} of ${groups.length} in range</span></p>
    ${note}
    ${axis}
    <div class="bars bars-${kind}">${groups.map(row).join("")}</div>`;
  };

  return `<h3>Weekly sets by muscle</h3>
    <p class="meta">The shaded band is your ${settings.min} to ${settings.max} set target.</p>
    ${section("major", "Major groups", catalog.groups.filter((group) => group.major))}
    ${section(
      "minor",
      "Smaller groups",
      catalog.groups.filter((group) => !group.major),
      `<p class="meta bars-minor-note">Shaded on the map against the same target, but not counted in the score.</p>`,
    )}`;
}

/** The page's first headline, kept as the heading of the card that answers it. */
const GAPS_HEADING = `<h2 class="gaps-q">Which muscles is your program quietly skipping?</h2>`;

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
    return `${GAPS_HEADING}<p class="meta">Your program is empty.</p>`;
  }

  const gaps = gapsFor(volumes, catalog, settings);
  if (gaps.length === 0) {
    return `${GAPS_HEADING}<p>None of the major ones. Every major muscle group reaches at least ${settings.min} weekly sets.</p>`;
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
    .filter(Boolean);

  // Three up front, the rest one tap away. A new program can be short on most
  // groups at once, and a dozen rows above the lifts buries the lifts; folding
  // rather than cutting means nothing is hidden without saying so.
  const SHOWN = 3;
  const rest = rows.slice(SHOWN);
  const more = rest.length > 0
    ? `<details class="more-gaps"><summary>${rest.length} more ${rest.length === 1 ? "gap" : "gaps"}</summary>${rest.join("")}</details>`
    : "";
  return `${GAPS_HEADING}${rows.slice(0, SHOWN).join("")}${more}`;
}
