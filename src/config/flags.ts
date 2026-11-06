/**
 * The feature-flag layer from MONETIZATION.md hook 2.
 *
 * v1 ships no paywall and no ads: `ads` and `pro` are off and nothing in the app
 * turns them on. They exist so monetization can be switched on later without
 * refactoring the code that reads them.
 */
export type FlagName = "ads" | "pro" | "analytics" | "emailCapture" | "affiliate";

export const DEFAULT_FLAGS: Record<FlagName, boolean> = {
  /** Reveals the reserved ad slots on content pages. Never affects the builder. */
  ads: false,
  /** Gates future Pro features. Nothing reads it yet, by design. */
  pro: false,
  /** Whether privacy-friendly events are recorded at all. */
  analytics: true,
  /** Off in v1: there is no endpoint to receive an address, so nothing is collected. */
  emailCapture: false,
  /** Whether a populated affiliate field renders. Every field ships empty. */
  affiliate: true,
};

let active: Record<FlagName, boolean> = { ...DEFAULT_FLAGS };

export function isEnabled(flag: FlagName): boolean {
  return active[flag];
}

export function setFlags(overrides: Partial<Record<FlagName, boolean>>): void {
  active = { ...active, ...overrides };
}

export function resetFlags(): void {
  active = { ...DEFAULT_FLAGS };
}

export function currentFlags(): Record<FlagName, boolean> {
  return { ...active };
}
