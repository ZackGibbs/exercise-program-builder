import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  currentFlags,
  DEFAULT_FLAGS,
  isEnabled,
  resetFlags,
  setFlags,
} from "../src/config/flags.ts";
import {
  CONSENT_KEY,
  consentNeeded,
  nonEssentialAllowed,
  readConsent,
  writeConsent,
} from "../src/config/consent.ts";

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
afterEach(() => resetFlags());

describe("defaults", () => {
  test("ads and pro are off, so v1 ships no ads and no paywall", () => {
    expect(DEFAULT_FLAGS.ads).toBe(false);
    expect(DEFAULT_FLAGS.pro).toBe(false);
  });

  test("email capture is off, because v1 has no endpoint to receive an address", () => {
    expect(DEFAULT_FLAGS.emailCapture).toBe(false);
  });

  test("analytics and affiliate rendering are on", () => {
    expect(DEFAULT_FLAGS.analytics).toBe(true);
    expect(DEFAULT_FLAGS.affiliate).toBe(true);
  });

  test("isEnabled reads the defaults", () => {
    expect(isEnabled("ads")).toBe(false);
    expect(isEnabled("analytics")).toBe(true);
  });
});

describe("overrides", () => {
  test("setFlags changes one flag and leaves the rest", () => {
    setFlags({ ads: true });
    expect(isEnabled("ads")).toBe(true);
    expect(isEnabled("pro")).toBe(false);
    expect(isEnabled("analytics")).toBe(true);
  });

  test("resetFlags restores every default", () => {
    setFlags({ ads: true, pro: true, analytics: false });
    resetFlags();
    expect(currentFlags()).toEqual(DEFAULT_FLAGS);
  });

  test("currentFlags hands back a copy, not the live object", () => {
    const snapshot = currentFlags();
    snapshot.ads = true;
    expect(isEnabled("ads")).toBe(false);
  });
});

describe("consent", () => {
  test("is not needed while ads are off", () => {
    expect(consentNeeded()).toBe(false);
  });

  test("is needed once ads are on and nothing has been chosen", () => {
    setFlags({ ads: true });
    expect(consentNeeded()).toBe(true);
  });

  test("is no longer needed once a choice is stored", () => {
    setFlags({ ads: true });
    writeConsent("declined");
    expect(consentNeeded()).toBe(false);
  });

  test("defaults to declined, the privacy-preserving choice", () => {
    expect(readConsent()).toBe("declined");
    expect(nonEssentialAllowed()).toBe(false);
  });

  test("a granted choice round-trips through storage", () => {
    setFlags({ ads: true });
    writeConsent("granted");
    expect(readConsent()).toBe("granted");
    expect(nonEssentialAllowed()).toBe(true);
  });

  test("ignores a stored value that is not a choice", () => {
    localStorage.setItem(CONSENT_KEY, "maybe");
    expect(readConsent()).toBe("declined");
  });

  test("stays declined when storage throws on read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readConsent()).toBe("declined");
    expect(() => writeConsent("granted")).not.toThrow();
  });

  test("survives storage that throws on write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => writeConsent("granted")).not.toThrow();
  });

  test("allows nothing non-essential while ads are off, whatever is stored", () => {
    setFlags({ ads: true });
    writeConsent("granted");
    setFlags({ ads: false });
    expect(nonEssentialAllowed()).toBe(false);
  });
});
