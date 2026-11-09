import type { Catalog } from "../data/catalog.ts";
import type { Family, Link } from "../types.ts";
import { escapeHtml } from "./html.ts";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** `2026-11-07` as `7 Nov 2026`. Anything else returns "", so no label is drawn. */
function readableDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return "";
  const [, year, month, day] = match;
  const name = MONTHS[Number(month) - 1];
  if (!name) return "";
  return `${Number(day)} ${name} ${year}`;
}

function groupNames(regionIds: string[], catalog: Catalog): string[] {
  const names: string[] = [];
  for (const regionId of regionIds) {
    const group = catalog.groupById.get(catalog.regionById.get(regionId)?.group ?? "");
    // Lower case: these land mid-sentence, and the copy rules are sentence case.
    const name = group ? group.name.charAt(0).toLowerCase() + group.name.slice(1) : "";
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * One plain sentence naming the muscles a family trains. Generated from the
 * mapping rather than written per exercise, so adding a family needs no copy.
 */
export function muscleSentence(family: Family, catalog: Catalog): string {
  const primary = groupNames(family.primary_regions, catalog);
  const secondary = groupNames(family.secondary_regions, catalog).filter(
    (name) => !primary.includes(name),
  );
  if (primary.length === 0) return "";
  const helpers = secondary.length > 0 ? `, with ${joinNames(secondary)} helping` : "";
  return `Trains ${joinNames(primary)}${helpers}.`;
}

function linkMarkup(link: Link, familyId: string): string {
  const when = readableDate(link.verified_on);
  const checked = when ? `<span class="when">Verified ${escapeHtml(when)}</span>` : "";
  return `<li><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" data-action="outbound" data-f="${escapeHtml(familyId)}">${escapeHtml(link.title)}</a>
    <span class="src">${escapeHtml(link.source)}</span>${checked}</li>`;
}

/**
 * One titled list of links. Reading a form guide and watching a video are
 * different jobs in the gym, so they get their own heading rather than one
 * mixed list where the icons would have to carry the difference.
 */
function section(title: string, kind: string, links: Link[], familyId: string): string {
  if (links.length === 0) return "";
  return `<h4>${escapeHtml(title)}</h4>
    <ul class="links ${escapeHtml(kind)}">${links.map((l) => linkMarkup(l, familyId)).join("")}</ul>`;
}

/**
 * The how-to for one family: what it trains, then the approved links under
 * their own headings.
 *
 * The sentence needs no approval and is useful on its own, so a family with no
 * link still opens something worth reading. Only the link sections are
 * conditional, and a row never shows a guess.
 */
export function howToMarkup(
  familyId: string | null,
  catalog: Catalog,
  exerciseName: string | null = null,
): string {
  // Naming the rung is what ties the panel to the button that opened it. The
  // panel sits in the far column, so without it the reader has to guess which
  // row they are reading about.
  const heading = exerciseName
    ? `<h3>How to do it: ${escapeHtml(exerciseName)}</h3>`
    : `<h3>How to do it</h3>`;

  if (familyId === null) {
    return `<h3>How to do it</h3><p class="meta">Choose How on an exercise to see what it trains and where to learn the movement.</p>`;
  }

  const family = catalog.familyById.get(familyId);
  if (!family) {
    return `<h3>How to do it</h3><p class="meta">That exercise is not in the data.</p>`;
  }

  const sections =
    section("Form guide", "form", family.links.filter((l) => l.type === "article"), family.id) +
    section("Watch it", "watch", family.links.filter((l) => l.type === "video"), family.id);

  return `${heading}
    <p>${escapeHtml(muscleSentence(family, catalog))}</p>
    <p class="meta">Reps: ${escapeHtml(family.reps)}. The map outlines what it works.</p>
    ${sections || `<p class="meta">No form link has been checked and approved for this one yet.</p>`}`;
}
