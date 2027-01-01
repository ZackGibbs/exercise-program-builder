import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AD_SLOTS, contentPageMarkup } from "../src/ui/contentPage.ts";
import { cookieBannerMarkup, wireCookieBanner } from "../src/ui/cookieBanner.ts";
import { readConsent } from "../src/config/consent.ts";
import { resetFlags, setFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { parse } from "./helpers.ts";

let root: HTMLElement;

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
});
afterEach(() => resetFlags());

const page = (adSlots: boolean) =>
  parse(contentPageMarkup({ title: "Barbell back squat", body: "<p>How to do it.</p>", adSlots }));

describe("ad slots", () => {
  test("cover the standard units", () => {
    expect(AD_SLOTS.map((s) => `${s.width}x${s.height}`)).toEqual(["728x90", "300x250", "300x600"]);
  });

  test("reserve their exact height from the first render, so nothing shifts later", () => {
    const doc = page(true);
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector(`#${slot.id}`);
      expect(el?.getAttribute("style")).toContain(`min-height:${slot.height}px`);
    }
  });

  test("are hidden from sight and from assistive tech, but keep their box", () => {
    const doc = page(true);
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector<HTMLElement>(`#${slot.id}`);
      expect(el?.style.visibility).toBe("hidden");
      expect(el?.getAttribute("aria-hidden")).toBe("true");
      // `hidden` would collapse the box and shift the page when ads arrive.
      expect(el?.hasAttribute("hidden")).toBe(false);
    }
  });

  test("become visible once the ads flag is on, keeping the reserved height", () => {
    setFlags({ ads: true });
    const doc = page(true);
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector<HTMLElement>(`#${slot.id}`);
      expect(el?.style.visibility).toBe("");
      expect(el?.getAttribute("style")).toContain(`min-height:${slot.height}px`);
    }
  });

  test("are absent entirely when a page opts out", () => {
    const doc = page(false);
    for (const slot of AD_SLOTS) expect(doc.querySelector(`#${slot.id}`)).toBeNull();
  });

  test("are absent by default, since adSlots is opt in", () => {
    const doc = parse(contentPageMarkup({ title: "T", body: "<p>b</p>" }));
    for (const slot of AD_SLOTS) expect(doc.querySelector(`#${slot.id}`)).toBeNull();
  });
});

describe("the builder never carries an ad", () => {
  test("has no ad slot, with ads off", () => {
    mount(root);
    for (const slot of AD_SLOTS) expect(root.querySelector(`#${slot.id}`)).toBeNull();
    expect(root.innerHTML).not.toContain("ad-slot");
  });

  test("has no ad slot even with the ads flag forced on", () => {
    setFlags({ ads: true });
    mount(root);
    for (const slot of AD_SLOTS) expect(root.querySelector(`#${slot.id}`)).toBeNull();
    expect(root.innerHTML).not.toContain("ad-slot");
  });
});

describe("the content page", () => {
  test("renders the title and the body it is given", () => {
    const doc = page(false);
    expect(doc.querySelector("h1")?.textContent).toBe("Barbell back squat");
    expect(doc.textContent).toContain("How to do it.");
  });

  test("escapes the title", () => {
    expect(contentPageMarkup({ title: "<script>x</script>", body: "" })).not.toContain("<script>");
  });

  test("links back to the builder and to both legal pages", () => {
    const doc = page(false);
    const hrefs = [...doc.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/");
    expect(hrefs).toContain("/privacy.html");
    expect(hrefs).toContain("/terms.html");
  });

  test("keeps the not-medical-advice note", () => {
    expect(page(false).textContent).toContain("General education, not medical advice.");
  });
});

describe("the cookie banner", () => {
  test("stays away while ads are off, because nothing sets a cookie", () => {
    expect(cookieBannerMarkup()).toBe("");
  });

  test("appears once ads are on and nothing has been chosen", () => {
    setFlags({ ads: true });
    expect(cookieBannerMarkup()).not.toBe("");
  });

  test("offers declining as a plain, equally weighted choice", () => {
    setFlags({ ads: true });
    const doc = parse(cookieBannerMarkup());
    const decline = doc.querySelector('[data-action="consent"][data-consent="declined"]');
    const accept = doc.querySelector('[data-action="consent"][data-consent="granted"]');
    expect(decline).not.toBeNull();
    expect(accept).not.toBeNull();
    expect(decline?.className).toBe(accept?.className);
  });

  test("declining records declined and takes the banner away", () => {
    setFlags({ ads: true });
    document.body.innerHTML = `<div id="host">${cookieBannerMarkup()}</div>`;
    const host = document.getElementById("host") as HTMLElement;
    wireCookieBanner(host);
    host
      .querySelector('[data-consent="declined"]')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(readConsent()).toBe("declined");
    expect(host.querySelector(".cookie-banner")).toBeNull();
  });

  test("accepting records granted", () => {
    setFlags({ ads: true });
    document.body.innerHTML = `<div id="host">${cookieBannerMarkup()}</div>`;
    const host = document.getElementById("host") as HTMLElement;
    wireCookieBanner(host);
    host
      .querySelector('[data-consent="granted"]')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(readConsent()).toBe("granted");
  });
});

describe("the legal pages", () => {
  const privacy = readFileSync("src/privacy.html", "utf8");
  const terms = readFileSync("src/terms.html", "utf8");

  test("both exist and name themselves", () => {
    expect(privacy).toContain("Privacy");
    expect(terms).toContain("Terms");
  });

  test("privacy says what v1 actually does", () => {
    expect(privacy).toContain("no account");
    expect(privacy).toContain("your browser");
    expect(privacy).toContain("cookie");
  });

  test("terms keep the not-medical-advice line", () => {
    expect(terms).toContain("not medical advice");
  });

  test("both link back to the builder", () => {
    expect(privacy).toContain('href="/"');
    expect(terms).toContain('href="/"');
  });

  test("neither carries an ad slot, per MONETIZATION.md", () => {
    for (const slot of AD_SLOTS) {
      expect(privacy).not.toContain(slot.id);
      expect(terms).not.toContain(slot.id);
    }
  });
});
