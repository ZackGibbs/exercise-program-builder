import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");

/** The token block a selector defines, as a map, so two blocks can be compared. */
function tokens(selector: string): Record<string, string> {
  const at = css.indexOf(selector);
  if (at < 0) throw new Error(`no rule for ${selector}`);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
  const out: Record<string, string> = {};
  for (const match of body.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)) {
    const name = match[1];
    const value = match[2];
    if (name && value !== undefined) out[name] = value.trim();
  }
  return out;
}

const LIGHT = tokens(":root{");
const DARK_AUTO = tokens(':root:not([data-theme="light"])');
const DARK_SET = tokens(':root[data-theme="dark"]');

function srgb(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a hex colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return 0.2126 * srgb((n >> 16) & 255) + 0.7152 * srgb((n >> 8) & 255) + 0.0722 * srgb(n & 255);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** WCAG AA: 4.5 for body text, 3 for large text and for a control's own edges. */
const TEXT_PAIRS: Array<[string, string, number]> = [
  ["--ink", "--bg", 4.5],
  ["--ink", "--surface", 4.5],
  ["--muted", "--bg", 4.5],
  ["--muted", "--surface", 4.5],
  ["--accent", "--surface", 4.5],
  ["--accent", "--bg", 4.5],
  ["--accent-ink", "--accent", 4.5],
  ["--line", "--surface", 1.2],
  ["--focus", "--bg", 3],
];

describe("the two themes define the same thing", () => {
  test("every token the light theme sets, the dark theme sets too", () => {
    expect(Object.keys(DARK_SET).sort()).toEqual(Object.keys(LIGHT).sort());
  });

  // The dark values are written twice, once for the OS preference and once for
  // an explicit choice. They are only safe duplicated while they stay identical.
  test("the OS dark theme and the chosen dark theme are the same theme", () => {
    expect(DARK_AUTO).toEqual(DARK_SET);
  });

  test("the light theme is not quietly reused as the dark one", () => {
    expect(DARK_SET["--bg"]).not.toBe(LIGHT["--bg"]);
    expect(DARK_SET["--ink"]).not.toBe(LIGHT["--ink"]);
  });
});

describe.each([["light", LIGHT], ["dark", DARK_SET]])("readable in the %s theme", (_name, set) => {
  test.each(TEXT_PAIRS)("%s on %s clears %f to 1", (fg, bg, floor) => {
    const ratio = contrast(set[fg]!, set[bg]!);
    expect(ratio, `${fg} ${set[fg]} on ${bg} ${set[bg]} is ${ratio.toFixed(2)}:1`)
      .toBeGreaterThanOrEqual(floor);
  });
});

describe("the status colours", () => {
  // Status is never carried by colour alone, so these need only be visible
  // against the body fill, not legible as text.
  test.each(["--none", "--low", "--good", "--high"])(
    "%s separates from the body fill in both themes",
    (token) => {
      for (const set of [LIGHT, DARK_SET]) {
        expect(contrast(set[token]!, set["--body"]!)).toBeGreaterThanOrEqual(1.2);
      }
    },
  );
});
