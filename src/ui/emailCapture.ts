import { track } from "../analytics/events.ts";
import { isEnabled } from "../config/flags.ts";

/**
 * Optional email capture, MONETIZATION.md hook 4: "email me this program".
 *
 * v1 collects nothing. There is no endpoint to receive an address, so the
 * `emailCapture` flag ships off and the form does not render. The code path
 * exists so switching it on later is configuration, not a rewrite.
 *
 * When it is on, the address is posted straight to the endpoint with the
 * program text and is never written to storage, and the analytics event
 * carries no part of it.
 */
export const EMAIL_ENDPOINT: string | null = null;

let endpoint: string | null = EMAIL_ENDPOINT;

/** Configuration seam. Also how the tests switch the hook on. */
export function setEmailEndpoint(next: string | null): void {
  endpoint = next;
}

function available(): boolean {
  return isEnabled("emailCapture") && endpoint !== null;
}

function looksLikeAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function emailCaptureMarkup(): string {
  if (!available()) return "";
  return `<form class="email-capture" data-action="email-form">
  <label for="emailAddress">Email me this program</label>
  <input id="emailAddress" name="emailAddress" type="email" autocomplete="email" placeholder="you@example.com" required>
  <button class="btn" type="submit" data-action="email">Send it</button>
  <p class="note">We store your address only to send you this program. Nothing else is kept, and you can unsubscribe at any time.</p>
  <p class="email-status" role="status" aria-live="polite"></p>
</form>`;
}

export type EmailResult = "sent" | "invalid" | "unavailable";

export async function submitEmail(
  address: string,
  programAsText: string,
): Promise<EmailResult> {
  if (!looksLikeAddress(address)) return "invalid";
  if (!available() || endpoint === null) return "unavailable";

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: address.trim(), program: programAsText }),
    });
    if (!response.ok) return "unavailable";
  } catch {
    return "unavailable";
  }

  track("email_captured", { source: "builder" });
  return "sent";
}
