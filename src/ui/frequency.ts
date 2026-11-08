import type { Catalog } from "../data/catalog.ts";
import { trainingDays } from "../model/frequency.ts";
import type { Program } from "../types.ts";
import { escapeHtml, plural } from "./html.ts";

/**
 * The frequency grid: major muscle groups down the side, days across the top.
 *
 * It reports and does not prescribe. There is no target, no threshold and no
 * status colour here, because saying a count is too low is a programming claim
 * and this grid has no citation to make one with. The day count is text, so the
 * fill is decoration rather than the only way to read a row.
 */
export function frequencyMarkup(program: Program, catalog: Catalog): string {
  const days = trainingDays(program, catalog);
  const groups = catalog.groups.filter((group) => days[group.id]?.length);

  if (groups.length === 0) {
    return `<h3>How often</h3><p class="meta">Add exercises to see how many days a week each muscle is trained.</p>`;
  }

  const head = program
    .map((_, index) => `<th scope="col" class="d">Day ${index + 1}</th>`)
    .join("");

  const rows = groups
    .map((group) => {
      const trained = new Set(days[group.id]);
      const cells = program
        .map((_, index) =>
          trained.has(index)
            ? `<td class="on"><span class="sr">trained</span><i aria-hidden="true"></i></td>`
            : `<td><span class="sr">not trained</span></td>`,
        )
        .join("");
      return `<tr><th scope="row">${escapeHtml(group.name)}</th>${cells}<td class="count">${plural(trained.size, "day")}</td></tr>`;
    })
    .join("");

  return `<h3>How often</h3>
    <table class="freq">
      <caption class="meta">Days a week each muscle group is trained, directly or indirectly.</caption>
      <thead><tr><th scope="col"><span class="sr">Muscle group</span></th>${head}<th scope="col"><span class="sr">Days a week</span></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}
