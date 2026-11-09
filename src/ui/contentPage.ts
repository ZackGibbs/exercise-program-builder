import { isEnabled } from "../config/flags.ts";
import { escapeHtml } from "./html.ts";

/**
 * The content page template, MONETIZATION.md hook 1.
 *
 * Exercise, muscle and progression pages render through here. Each reserves its
 * ad slots at full height from the first paint, so turning ads on later shifts
 * nothing on the page. The builder does not import this module, and MONETIZATION.md
 * puts ads on content pages only, never in the builder and not on the legal pages.
 */
export interface AdSlot {
  id: string;
  width: number;
  height: number;
  label: string;
}

export const AD_SLOTS: AdSlot[] = [
  { id: "ad-leaderboard", width: 728, height: 90, label: "Leaderboard" },
  { id: "ad-mrec", width: 300, height: 250, label: "Medium rectangle" },
  { id: "ad-halfpage", width: 300, height: 600, label: "Half page" },
];

function slotMarkup(slot: AdSlot): string {
  const shown = isEnabled("ads");
  // The box is reserved whether or not an ad fills it: `visibility:hidden` keeps the
  // space, where `hidden` would collapse it and shift the page when ads arrive.
  const style = `min-width:${slot.width}px;min-height:${slot.height}px${shown ? "" : ";visibility:hidden"}`;
  return `<div class="ad-slot" id="${slot.id}" data-ad-slot="${slot.label}" style="${style}"${shown ? "" : ' aria-hidden="true"'}></div>`;
}

export interface ContentPageOptions {
  title: string;
  body: string;
  /** Opt in. Legal pages pass false, as does anything that is not an article. */
  adSlots?: boolean;
}

export function contentPageMarkup({ title, body, adSlots = false }: ContentPageOptions): string {
  const top = adSlots && AD_SLOTS[0] ? slotMarkup(AD_SLOTS[0]) : "";
  const side = adSlots ? AD_SLOTS.slice(1).map(slotMarkup).join("") : "";

  return `<div class="wrap content">
  <header class="top"><div><h1>${escapeHtml(title)}</h1></div></header>
  ${top}
  <div class="content-layout">
    <article class="content-body">${body}</article>
    <aside class="content-side">${side}</aside>
  </div>
  <footer class="content-footer">
    <p><a href="/">Back to the program builder</a></p>
    <p><a href="/how-it-works.html">How this works</a> &middot; <a href="/privacy.html">Privacy</a> &middot; <a href="/terms.html">Terms</a> &middot; <a href="/attributions.html">Attributions</a></p>
    <p class="note">General education, not medical advice.</p>
  </footer>
</div>`;
}
