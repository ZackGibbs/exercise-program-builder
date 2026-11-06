import type { Catalog } from "../data/catalog.ts";
import { isEnabled } from "../config/flags.ts";
import type { EquipmentCode } from "../types.ts";
import { escapeHtml } from "./html.ts";

/**
 * Equipment affiliate links, MONETIZATION.md hook 5.
 *
 * Nothing renders unless an equipment entry actually carries a link, and every
 * entry ships empty in v1, so this draws nothing today. It never appears inside
 * the builder's controls: it belongs on content pages where it genuinely helps.
 */
export const DISCLOSURE =
  "Links marked with a star are affiliate links. We may earn a commission, at no cost to you.";

export function affiliateMarkup(codes: EquipmentCode[], catalog: Catalog): string {
  if (!isEnabled("affiliate")) return "";

  const links = codes
    .map((code) => catalog.equipmentById.get(code))
    .filter((equipment) => equipment?.affiliate)
    .map((equipment) => {
      const affiliate = equipment?.affiliate;
      if (!equipment || !affiliate) return "";
      return `<li><a href="${escapeHtml(affiliate.url)}" target="_blank" rel="sponsored noopener noreferrer" data-action="outbound" data-host="${escapeHtml(new URL(affiliate.url).host)}">${escapeHtml(equipment.name)} at ${escapeHtml(affiliate.merchant)} <span aria-label="affiliate link">&#9733;</span></a></li>`;
    })
    .join("");

  if (!links) return "";
  return `<aside class="affiliate"><h3>Equipment</h3><ul>${links}</ul><p class="note">${DISCLOSURE}</p></aside>`;
}
