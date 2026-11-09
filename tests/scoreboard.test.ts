import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { barsMarkup, scoreMarkup, summaryMarkup } from "../src/ui/panel.ts";
import { heroMarkup, heroStatsMarkup } from "../src/ui/hero.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Program } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const program: Program = [
  [item("hipthrust", "barbell-hip-thrust", 12)],
  [item("squat", "barbell-back-squat", 3)],
];
const volumes = computeVolumes(program, catalog);
const empty = computeVolumes([[]], catalog);

/**
 * The scoreboard direction, approved by Zack on 9 November 2026 from the
 * redesign canvas. The page asks which muscles the program is skipping, so the
 * answer goes at the top: a score, the map, and a bar per muscle group.
 */
describe("the score", () => {
  test("reads as the same sentence the summary always said", () => {
    const text = (parse(scoreMarkup(volumes, catalog, settings)).textContent ?? "")
      .replace(/\s+/g, " ").trim();
    expect(text).toBe(summaryMarkup(volumes, catalog, settings));
  });

  test("makes the count the biggest thing in it", () => {
    const doc = parse(scoreMarkup(volumes, catalog, settings));
    const majors = catalog.groups.filter((g) => g.major).length;
    expect(doc.querySelector(".num")?.textContent).toMatch(/^\d+$/);
    expect(doc.querySelector(".of")?.textContent).toBe(`of ${majors}`);
  });

  test("scores zero for an empty program rather than hiding", () => {
    expect(parse(scoreMarkup(empty, catalog, settings)).querySelector(".num")?.textContent).toBe("0");
  });
});

describe("the weekly sets bars", () => {
  const doc = () => parse(barsMarkup(volumes, catalog, settings, program));
  const rows = () => [...doc().querySelectorAll(".bar-row")];
  const rowFor = (name: string) => rows().find((r) => r.querySelector(".bar-name")?.textContent === name);

  test("draw one row per major muscle group, in the catalog's order", () => {
    const majors = catalog.groups.filter((g) => g.major).map((g) => g.name);
    expect(rows().map((r) => r.querySelector(".bar-name")?.textContent)).toEqual(majors);
  });

  test("say the number and the status in words, never by colour alone", () => {
    const glutes = rowFor("Glutes");
    expect(glutes?.querySelector(".bar-val")?.textContent).toContain("15");
    expect(glutes?.querySelector(".bar-val")?.textContent?.toLowerCase()).toContain("in target range");
  });

  test("count a half set as a half, like everything else on the page", () => {
    // Twelve hip thrust sets reach the hamstrings as a secondary: six counted.
    expect(rowFor("Hamstrings")?.querySelector(".bar-val")?.textContent).toContain("6");
    expect(rowFor("Chest")?.querySelector(".bar-val")?.textContent?.toLowerCase())
      .toContain("not trained");
  });

  test("say how many days train each group, which the bar alone cannot", () => {
    expect(rowFor("Glutes")?.querySelector(".bar-days")?.textContent).toBe("2 days");
    expect(rowFor("Quads")?.querySelector(".bar-days")?.textContent).toBe("1 day");
  });

  test("mark the target band from the settings, not from a fixed 10 to 20", () => {
    const wide = parse(barsMarkup(volumes, catalog, { ...settings, min: 5, max: 10 }, program));
    const band = wide.querySelector(".bar-band")?.getAttribute("style") ?? "";
    const normal = doc().querySelector(".bar-band")?.getAttribute("style") ?? "";
    expect(band).not.toBe(normal);
    expect(doc().textContent).toContain(`${settings.min} to ${settings.max}`);
  });

  test("never draw a bar wider than its track, however big the week", () => {
    const huge = computeVolumes([[item("hipthrust", "barbell-hip-thrust", 60)]], catalog);
    const fills = [...parse(barsMarkup(huge, catalog, settings, program)).querySelectorAll(".bar-fill")];
    for (const fill of fills) {
      const width = Number(/width:\s*([\d.]+)%/.exec(fill.getAttribute("style") ?? "")?.[1] ?? "0");
      expect(width).toBeLessThanOrEqual(100);
    }
  });

  test("carry the status as a class too, so the fill can take its colour", () => {
    expect(rowFor("Glutes")?.querySelector(".bar-fill")?.getAttribute("class")).toContain("st-good");
  });
});

describe("the hero, now that the score sits beside it", () => {
  test("no longer carries the counts, which moved to the foot of the page", () => {
    expect(parse(heroMarkup(catalog)).querySelector(".stats")).toBeNull();
  });

  test("still offers the counts on their own, each with its label", () => {
    const doc = parse(heroStatsMarkup(catalog));
    expect(doc.querySelectorAll("li")).toHaveLength(4);
    expect(doc.textContent).toContain(String(catalog.regions.length));
  });
});

describe("the page, laid out as a scoreboard", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  test("puts the headline, the score and the gaps together on the stage", () => {
    const lead = root.querySelector(".stage.lead");
    expect(lead?.querySelector("h1")).not.toBeNull();
    expect(lead?.querySelector("#summary .num")).not.toBeNull();
    expect(lead?.querySelector("#gaps")).not.toBeNull();
  });

  test("puts the map and the muscle detail together, detail right under the legend", () => {
    const card = root.querySelector(".mapcard");
    const ids = [...(card?.children ?? [])].map((el) => el.id).filter(Boolean);
    expect(ids).toEqual(["figures", "tip", "legend", "detail"]);
  });

  // Zack, 9 November 2026: the diagram's look took real work and the dark
  // stage recoloured it. The map card stays on the page's own palette.
  test("leaves the map off the dark stage, so the figure keeps its tuned colours", () => {
    expect(root.querySelector(".mapcard")?.classList.contains("stage")).toBe(false);
    expect(root.querySelector(".stage #figures")).toBeNull();
  });

  test("keeps the bars in the rail beside the lifts, where edits can be watched landing", () => {
    expect([...(root.querySelector(".panel")?.children ?? [])][0]?.id).toBe("bars");
    expect(root.querySelectorAll("#bars .bar-row").length).toBeGreaterThan(0);
  });

  test("moves the bars when a set is added", () => {
    const before = root.querySelector("#bars")?.textContent;
    root.querySelector<HTMLButtonElement>('[data-action="sets"][data-delta="1"]')?.click();
    expect(root.querySelector("#bars")?.textContent).not.toBe(before);
  });

  test("moves the score's sentence with the program", () => {
    root.querySelector<HTMLButtonElement>('[data-action="clear"]')?.click();
    expect(root.querySelector("#summary .num")?.textContent).toBe("0");
  });

  test("keeps the counts on the page, at its foot", () => {
    expect(root.querySelector("#stats li")).not.toBeNull();
  });

  test("still says it is not medical advice", () => {
    expect(root.textContent).toContain("General education, not medical advice.");
  });
});

describe("the stage's look", () => {
  const css = readFileSync("src/styles.css", "utf8");

  test("is dark in both themes, by redefining the tokens rather than hard coding colours", () => {
    const rule = css.match(/\.stage\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("--surface:");
    expect(rule).toContain("--ink:");
    expect(rule).toContain("color-scheme:dark");
  });

  test("puts the lifts before the map on a phone, as the mobile work settled", () => {
    expect(css).toMatch(/\.days\{order:4\}/);
    expect(css).toMatch(/\.mapcard\{order:5\}/);
  });
});

/**
 * Zack opened the landing page after the starter weeks were rebuilt and still
 * saw "2 of 13": his browser had the old default saved, and a saved program
 * rightly beats the template. Nobody has the site yet, so the save slot moves
 * once and every pre-launch browser starts on the new default.
 */
describe("a program saved before the starter weeks were rebuilt", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
  });

  afterEach(() => root.remove());

  test("does not mask the new default", () => {
    localStorage.setItem("pb-state-v4", JSON.stringify({
      version: 4, days: 3, equipment: "full", level: 2, min: 10, max: 20, figure: "male",
      goal: "general", intensity: "build", placement: {},
      program: [[{ family: "squat", variation: "leg-press", sets: 3 }], [], []],
    }));
    mount(root);
    expect(root.querySelector("#summary .num")?.textContent).toBe("12");
  });

  test("is left where it was rather than deleted", () => {
    localStorage.setItem("pb-state-v4", "kept");
    mount(root);
    expect(localStorage.getItem("pb-state-v4")).toBe("kept");
  });
});

describe("the status tally under the score", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const tally = () =>
    Object.fromEntries(
      [...root.querySelectorAll("#tally li")].map((li) => [
        li.querySelector("span")?.textContent ?? "",
        li.querySelector("b")?.textContent ?? "",
      ]),
    );

  test("counts the major groups by status, in words", () => {
    expect(tally()).toEqual({
      "In target range": "12",
      "Below target": "1",
      "Above target": "0",
      "Not trained": "0",
    });
  });

  test("always adds up to every major group", () => {
    const total = Object.values(tally()).reduce((n, v) => n + Number(v), 0);
    expect(total).toBe(catalog.groups.filter((g) => g.major).length);
  });

  test("follows the program", () => {
    root.querySelector<HTMLButtonElement>('[data-action="clear"]')?.click();
    expect(tally()["Not trained"]).toBe("13");
  });
});
