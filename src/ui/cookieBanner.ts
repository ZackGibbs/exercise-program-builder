import { consentNeeded, writeConsent, type Consent } from "../config/consent.ts";

/**
 * The cookie approach, MONETIZATION.md hook 7.
 *
 * v1 sets no cookies and loads no advertising script, so this renders nothing.
 * Once the ads flag is on it asks once. Declining and accepting are the same kind of
 * button, in that order: MONETIZATION.md rules out dark patterns.
 */
export function cookieBannerMarkup(): string {
  if (!consentNeeded()) return "";
  return `<div class="cookie-banner" role="region" aria-label="Cookie choice">
  <p>We would like to use non-essential cookies for advertising. Your program is stored in your own browser either way.</p>
  <p><a href="/privacy.html">How we handle your data</a></p>
  <div class="cookie-actions">
    <button class="btn" data-action="consent" data-consent="declined">Decline</button>
    <button class="btn" data-action="consent" data-consent="granted">Accept</button>
  </div>
</div>`;
}

export function wireCookieBanner(root: HTMLElement): void {
  root.addEventListener("click", (event) => {
    const button = (event.target as Element | null)?.closest?.('[data-action="consent"]');
    if (!button) return;
    const choice = button.getAttribute("data-consent");
    if (choice !== "declined" && choice !== "granted") return;
    writeConsent(choice as Consent);
    root.querySelector(".cookie-banner")?.remove();
  });
}
