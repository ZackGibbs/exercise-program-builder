import { isEnabled } from "./flags.ts";

/**
 * The cookie approach from MONETIZATION.md hook 7.
 *
 * v1 sets no cookies and loads no advertising or tracking script, so there is
 * nothing to consent to and no banner appears. The pages do fetch two typefaces
 * from Google Fonts, which privacy.html states plainly. Once the `ads` flag is on, a choice is asked for once and
 * kept in the browser's own storage. The default is always to decline.
 */
export type Consent = "declined" | "granted";

export const CONSENT_KEY = "pb-consent-v1";

function stored(): Consent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    return raw === "granted" || raw === "declined" ? raw : null;
  } catch {
    return null;
  }
}

/** True only when ads are on and the person has not chosen yet. */
export function consentNeeded(): boolean {
  return isEnabled("ads") && stored() === null;
}

export function readConsent(): Consent {
  return stored() ?? "declined";
}

export function writeConsent(value: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Declined is the default, so a failed write leaves the safe outcome in place.
  }
}

/** Non-essential storage is allowed only when ads are on and consent was granted. */
export function nonEssentialAllowed(): boolean {
  return isEnabled("ads") && readConsent() === "granted";
}
