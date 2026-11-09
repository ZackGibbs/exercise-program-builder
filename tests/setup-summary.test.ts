import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { controlsMarkup, setupSummary } from "../src/ui/controls.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog, parse, settings } from "./helpers.ts";

/**
 * On a 375px phone the settings card ran most of two screens before anything
 * happened. It is now folded behind a one line summary of what it currently
 * says, open on a wide screen and closed on a narrow one. Asked for on
 * 9 November 2026.
 */
describe("the settings summary", () => {
  test("says the settings in the words the controls use", () => {
    expect(setupSummary(settings, catalog.goals)).toBe(
      "3 days a week, full gym, whole body balanced, build muscle",
    );
  });

  test("follows the settings rather than describing a default", () => {
    const changed = { ...settings, days: 5 as const, equipment: "bw" as const };
    expect(setupSummary(changed, catalog.goals)).toContain("5 days a week");
    expect(setupSummary(changed, catalog.goals)).toContain("bodyweight and bands");
  });

  test("names a custom target, since that is the setting with a number in it", () => {
    const custom = { ...settings, intensity: "custom" as const, min: 8, max: 14 };
    expect(setupSummary(custom, catalog.goals)).toContain("8 to 14 sets");
  });

  test("survives a goal that is no longer in the data", () => {
    expect(() => setupSummary({ ...settings, goal: "ghost" }, catalog.goals)).not.toThrow();
  });
});

describe("the settings card", () => {
  const doc = (open = true) => parse(controlsMarkup(settings, catalog.goals, [], open));

  test("folds into a details element that carries the summary", () => {
    const summary = doc().querySelector("details.setup > summary");
    expect(summary?.textContent).toContain("3 days a week");
  });

  test("is open when told to be, which is what a wide screen asks for", () => {
    expect(doc(true).querySelector("details.setup")?.hasAttribute("open")).toBe(true);
  });

  test("is closed when told to be, which is what a phone asks for", () => {
    expect(doc(false).querySelector("details.setup")?.hasAttribute("open")).toBe(false);
  });

  test("keeps every control inside it, so nothing is lost by folding", () => {
    const open = doc(true);
    for (const id of ["goal", "equip", "level", "intensity"]) {
      expect(open.querySelector(`details.setup #${id}`), id).not.toBeNull();
    }
    expect(open.querySelectorAll("details.setup [data-action='days']")).toHaveLength(5);
  });

  // Corrected the same day: this originally asserted that the summary is hidden
  // on a wide screen full stop, which is what made the card unreachable once it
  // was closed. It is hidden only while the card is open.
  test("hides the summary once the card is open, where it would be noise", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.setup\[open\]\s*>\s*summary\{[^}]*display:none/);
    expect(css).toMatch(/@media \(max-width:960px\)[\s\S]{0,900}\.setup\s*>\s*summary\{[^}]*display:flex/);
  });
});

describe("folding and unfolding in the running app", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const setup = () => root.querySelector<HTMLDetailsElement>("details.setup");

  test("remembers being opened across a re-render", () => {
    const el = setup();
    if (!el) throw new Error("no setup element");
    el.open = false;
    el.dispatchEvent(new Event("toggle", { bubbles: true }));
    setup()!.open = true;
    setup()!.dispatchEvent(new Event("toggle", { bubbles: true }));
    root.querySelector<HTMLButtonElement>('[data-action="days"][data-n="4"]')?.click();
    expect(setup()?.open).toBe(true);
  });

  test("remembers being closed across a re-render", () => {
    setup()!.open = false;
    setup()!.dispatchEvent(new Event("toggle", { bubbles: true }));
    root.querySelector<HTMLButtonElement>('[data-action="figure"]')?.click();
    expect(setup()?.open).toBe(false);
  });

  test("updates the summary when a setting changes", () => {
    root.querySelector<HTMLButtonElement>('[data-action="days"][data-n="4"]')?.click();
    expect(setup()?.querySelector("summary")?.textContent).toContain("4 days a week");
  });
});

/**
 * Below 960px the panel was hoisted above the days, so the figure, the legend,
 * the summary, the detail, the how-to, the frequency grid and the gaps all sat
 * between the controls and the lifts. The program is the output; the map is the
 * check on it, and a check belongs after the thing it checks.
 */
describe("what comes first on a phone", () => {
  const css = readFileSync("src/styles.css", "utf8");

  // Searched across the whole stylesheet, not one media block: there are four
  // of them at this width now, and matching the first one passed vacuously.
  test("stops hoisting the whole panel above the days", () => {
    expect(css).not.toMatch(/\.panel\{order:-1\}/);
  });

  test("puts the days first and the panel after, by order rather than by markup", () => {
    // Renumbered by the scoreboard layout: more sections share the grid now, but
    // the lifts still come before the map and the rail.
    expect(css).toMatch(/\.days\{order:4\}/);
    expect(css).toMatch(/\.panel\{order:6\}/);
  });
});

/**
 * The trap this shipped with on 9 November 2026, in 0611910. The card's open
 * state was decided once, at mount, from the viewport, and the stylesheet hid
 * the summary on a wide screen. So a page loaded narrow and then widened had a
 * closed card with no summary to open it: Days 1 to 5, goal, equipment, level,
 * figure, intensity, Load starter program and Clear all unreachable, with the
 * card measuring zero pixels tall. Zack found it by asking where the day
 * selector had gone.
 */
describe("the settings card cannot become unreachable", () => {
  const css = readFileSync("src/styles.css", "utf8");

  test("hides the summary only while the card is open, never while it is shut", () => {
    expect(css).not.toMatch(/(^|\})\s*\.setup\s*>\s*summary\{[^}]*display:none/);
    expect(css).toMatch(/\.setup\[open\]\s*>\s*summary\{[^}]*display:none/);
  });

  test("opens the card when the viewport stops being narrow", () => {
    const listeners: Array<(e: { matches: boolean }) => void> = [];
    const original = window.matchMedia;
    // jsdom has no matchMedia, so the app's optional call reads as "not narrow".
    // Standing one in lets the narrow case, and the crossing, be exercised.
    (window as unknown as { matchMedia: unknown }).matchMedia = () => ({
      matches: true,
      addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => listeners.push(fn),
      removeEventListener: () => {},
    });
    const root = document.createElement("div");
    document.body.appendChild(root);
    try {
      mount(root);
      expect(root.querySelector<HTMLDetailsElement>("details.setup")?.open).toBe(false);
      expect(listeners.length, "nothing is watching the viewport").toBeGreaterThan(0);
      for (const fn of listeners) fn({ matches: false });
      expect(root.querySelector<HTMLDetailsElement>("details.setup")?.open).toBe(true);
    } finally {
      root.remove();
      (window as unknown as { matchMedia: unknown }).matchMedia = original;
    }
  });
});
