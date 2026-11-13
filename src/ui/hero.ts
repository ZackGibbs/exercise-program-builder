import type { Catalog } from "../data/catalog.ts";
import { escapeHtml } from "./html.ts";

export interface HeroStat {
  value: string;
  label: string;
}

/**
 * The four counts under the headline. Read from the catalog rather than written
 * into the copy: a number typed into a sentence is wrong the first time a
 * family, a rung or a citation is added, and this project adds all three often.
 *
 * The last one is a claim rather than a count, and it is the one MONETIZATION.md
 * binds: v1 ships no paywall, no price and no ads in the builder.
 */
export function heroStats(catalog: Catalog): HeroStat[] {
  const rungs = catalog.families.reduce((total, family) => total + family.variations.length, 0);
  // A study cited by two families is one study. The id is everything before the
  // first comma, which is the shape the citations test pins.
  const studies = new Set(
    catalog.families.flatMap((family) => family.citations.map((c) => c.split(",")[0])),
  );
  return [
    { value: String(catalog.regions.length), label: "muscle regions on the map" },
    { value: String(rungs), label: `exercises across ${catalog.families.length} patterns` },
    { value: String(studies.size), label: "open-access studies cited" },
    { value: "0", label: "accounts, prices or ads" },
  ];
}

/**
 * The top of the builder. It names the outcome both kinds of visitor want: a
 * newcomer reads it as "this hands me a week", someone with a program reads it
 * as "this checks mine". The earlier headline was a question that spoke only
 * to the second; it now heads the gaps card, where it is answered.
 *
 * The first button says "Make it yours" because a good week is already loaded
 * when the page opens, so the next step is changing it, not building it.
 */
export function heroMarkup(_catalog: Catalog): string {
  return `<p class="eyebrow"><span class="dot" aria-hidden="true"></span>Science-backed strength programming</p>
    <h1>A full week of training, with every muscle accounted for.</h1>
    <p class="lede">Start from a ready-made week or build your own. Every set lands on the muscle map, so you can see what is covered and what is not.</p>
    <p class="cta">
      <a class="btn primary" href="#controls">Make it yours</a>
      <a class="btn" href="/how-it-works.html">How this works</a>
    </p>`;
}

/**
 * The four counts, on their own since the scoreboard redesign: the score now
 * sits beside the headline, and two sets of big numbers there would compete.
 * They close the page instead.
 */
export function heroStatsMarkup(catalog: Catalog): string {
  const stats = heroStats(catalog)
    .map(
      (stat) => `<li>
        <b>${escapeHtml(stat.value)}</b>
        <span>${escapeHtml(stat.label)}</span>
      </li>`,
    )
    .join("");
  return `<ul class="stats">${stats}</ul>`;
}
