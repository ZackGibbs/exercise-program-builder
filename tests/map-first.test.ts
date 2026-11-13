import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";

/**
 * Asked for on 13 November 2026. The map is the thing this page has that other
 * program builders do not, and it was a narrow column on a wide screen and
 * fifth in line on a phone. The settings, which most people touch once, were
 * spread open above everything they change.
 *
 * So: the figure switch sits on the map it redraws, the map is wider and comes
 * second on a phone, and the settings fold to one line at every width, with a
 * small motion that says the line opens.
 */
const css = readFileSync("src/styles.css", "utf8");

describe("the map card", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const figureButtons = (scope: string) =>
    [...root.querySelectorAll<HTMLButtonElement>(`${scope} [data-action="figure"]`)];

  test("carries the figure switch, beside the figures it redraws", () => {
    expect(figureButtons(".mapcard").map((b) => b.getAttribute("data-figure"))).toEqual([
      "male",
      "female",
    ]);
  });

  test("is the only place the figure switch appears", () => {
    expect(figureButtons("details.setup")).toHaveLength(0);
    expect(root.querySelectorAll('[data-action="figure"]')).toHaveLength(2);
  });

  test("switches the figure and marks the one now drawn", () => {
    figureButtons(".mapcard")[1]?.click();
    const pressed = figureButtons(".mapcard").filter(
      (b) => b.getAttribute("aria-pressed") === "true",
    );
    expect(pressed.map((b) => b.getAttribute("data-figure"))).toEqual(["female"]);
  });

  test("names the switch for a screen reader", () => {
    expect(root.querySelector('.mapcard [role="group"][aria-label="Figure"]')).not.toBeNull();
  });

  test("has a heading, so the card says what it is", () => {
    expect(root.querySelector(".mapcard h2")?.textContent).toBe("Muscle map");
  });

  // The column stays 400px: the bars under the map share it, and widening it
  // cost the day columns their third column. The card grows sideways instead.
  test("grows past its 400px column into the headline's side", () => {
    expect(css).toMatch(/--mapgrow:clamp\(0px,[^)]*,\s*1[5-9]\dpx\)/);
    expect(css).toMatch(/\.mapcard\{margin-left:calc\(-1 \* var\(--mapgrow\)\)\}/);
    expect(css).toMatch(/\.lead\{margin-right:var\(--mapgrow\)\}/);
  });

  test("leaves the column itself at 400px, so the day columns keep their room", () => {
    expect(css).toMatch(/\.board\{[^}]*grid-template-columns:minmax\(0,1fr\) 400px/);
  });

  test("gives the growth back on a phone, where there is one column", () => {
    expect(css).toMatch(/@media \(max-width:960px\)\{[\s\S]*?\.mapcard\{margin-left:0\}/);
  });
});

describe("the map on a phone", () => {
  const order = (selector: string): number =>
    Number(new RegExp(`\\.${selector}\\{order:(\\d+)\\}`).exec(css)?.[1] ?? NaN);

  test("comes straight after the headline and score", () => {
    expect(order("mapcard")).toBeGreaterThan(order("lead"));
    expect(order("mapcard")).toBeLessThan(order("setupwrap"));
    expect(order("mapcard")).toBeLessThan(order("days"));
  });

  // Measured on a 375 by 812 phone: with the gaps list inside the headline card
  // the map began 676px down, so the figure only just showed on the first
  // screen. The gaps are a card of their own now, and follow the map.
  test("comes ahead of the gaps list, which is a card of its own", () => {
    const root = document.createElement("div");
    localStorage.clear();
    mount(root);
    expect(root.querySelector(".lead #gaps")).toBeNull();
    const card = root.querySelector("#gaps")?.closest(".gapscard");
    expect(card?.classList.contains("stage")).toBe(true);
    const children = [...(root.querySelector(".board")?.children ?? [])];
    expect(children.indexOf(card as Element)).toBeGreaterThan(
      children.indexOf(root.querySelector(".mapcard") as Element),
    );
    expect(order("gapscard")).toBeGreaterThanOrEqual(order("mapcard"));
    expect(order("gapscard")).toBeLessThan(order("setupwrap"));
  });

  test("stacks the gaps under the headline on a wide screen, beside the map", () => {
    expect(css).toMatch(/\.gapscard\{[^}]*grid-column:1[^}]*grid-row:2/);
    expect(css).toMatch(/\.mapcard\{[^}]*grid-row:1\s*\/\s*span 2/);
  });

  test("drops the four count tiles on a phone, where the map's legend follows at once", () => {
    expect(css).toMatch(/@media \(max-width:960px\)\{[\s\S]*?\.tally\{display:none\}/);
  });

  test("still puts the lifts ahead of the bars", () => {
    expect(order("days")).toBeLessThan(order("panel"));
  });
});

describe("the settings card", () => {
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

  test("starts folded at every width", () => {
    expect(setup()?.open).toBe(false);
  });

  test("opens when the headline button that points at it is used", () => {
    root.querySelector<HTMLAnchorElement>('a[href="#controls"]')?.click();
    expect(setup()?.open).toBe(true);
  });

  test("never hides its summary, open or shut, so it can always be folded back", () => {
    expect(css).not.toMatch(/\.setup[^{}]*summary\{[^}]*display:none/);
  });

  test("says what the line does in words, not only with an arrow", () => {
    expect(css).toMatch(/\.setup\s*>\s*summary::after\{[^}]*content:"Change settings"/);
    expect(css).toMatch(/\.setup\[open\]\s*>\s*summary::after\{[^}]*content:"Done"/);
  });
});

describe("the motion that says the settings line opens", () => {
  // Everything that moves sits inside this one block, so a reader who asked
  // their system for less motion gets a page that holds still.
  const moving = /@media \(prefers-reduced-motion: no-preference\)\{\n([\s\S]*?)\n\}/g;
  const blocks = [...css.matchAll(moving)].map((m) => m[1]).join("\n");

  test("nudges the settings line", () => {
    expect(blocks).toMatch(/\.setup:not\(\[open\]\)\s*>\s*summary[^{]*\{[^}]*animation:/);
  });

  test("stops by itself rather than looping for ever", () => {
    const rule = /\.setup:not\(\[open\]\)\s*>\s*summary[^{]*\{([^}]*)\}/.exec(blocks)?.[1] ?? "";
    expect(rule).toMatch(/animation:/);
    expect(rule).not.toMatch(/infinite/);
  });

  test("eases the settings in when the line is opened", () => {
    expect(blocks).toMatch(/\.setup\[open\]\s*\.controls\{[^}]*animation:/);
  });

  test("declares no animation outside that block", () => {
    const outside = css.replace(moving, "");
    expect(outside).not.toMatch(/animation:/);
  });
});
