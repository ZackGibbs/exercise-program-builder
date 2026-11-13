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

  const namesIn = (selector: string) =>
    [...doc().querySelectorAll(`${selector} .bar-row .bar-name`)].map((el) => el.textContent);

  test("draw one row per major muscle group, in the catalog's order", () => {
    const majors = catalog.groups.filter((g) => g.major).map((g) => g.name);
    expect(namesIn(".bars-major")).toEqual(majors);
  });

  // Asked for on 13 November 2026: serratus, obliques, lower back and adductors
  // are shaded on the map, so a list of the week that left them out read as a
  // list with holes in it.
  test("draw the smaller groups too, in a section of their own", () => {
    const minors = catalog.groups.filter((g) => !g.major).map((g) => g.name);
    expect(minors.length).toBeGreaterThan(0);
    expect(namesIn(".bars-minor")).toEqual(minors);
  });

  test("leave no muscle group off the list", () => {
    expect(rows()).toHaveLength(catalog.groups.length);
  });

  test("say that the smaller groups stay out of the score", () => {
    const note = doc().querySelector(".bars-minor-note")?.textContent ?? "";
    expect(note).toMatch(/not counted in the score/);
  });

  test("head each section with how many of its groups are in range", () => {
    const heads = [...doc().querySelectorAll(".bars-head")].map((el) => el.textContent ?? "");
    expect(heads).toHaveLength(2);
    expect(heads[0]).toMatch(/Major groups/);
    expect(heads[0]).toMatch(/\d+ of 13 in range/);
  });

  test("give each status its own mark, so a column can be scanned without reading", () => {
    const marks = new Map<string, string>();
    for (const row of rows()) {
      const status = /st-(\w+)/.exec(row.querySelector(".bar-fill")?.getAttribute("class") ?? "")?.[1];
      const mark = row.querySelector(".bar-mark");
      expect(mark?.getAttribute("aria-hidden")).toBe("true");
      if (status) marks.set(status, mark?.textContent ?? "");
    }
    expect(new Set(marks.values()).size).toBe(marks.size);
    expect(marks.size).toBeGreaterThan(1);
  });

  test("label the two ends of the target band with their numbers", () => {
    const axis = doc().querySelector(".bar-axis");
    expect(axis?.getAttribute("aria-hidden")).toBe("true");
    expect([...(axis?.querySelectorAll("i") ?? [])].map((el) => el.textContent)).toEqual([
      String(settings.min),
      String(settings.max),
    ]);
  });

  test("size the scale to the biggest group of either kind", () => {
    // Sixty sets of wrist extension: forearms, a smaller group, is the biggest.
    const lopsided = computeVolumes([[item("wristext", catalog.familyById.get("wristext")!.variations[0]!.id, 60)]], catalog);
    const fills = [...parse(barsMarkup(lopsided, catalog, settings, program)).querySelectorAll(".bars-minor .bar-fill")];
    const widths = fills.map((f) => Number(/width:\s*([\d.]+)%/.exec(f.getAttribute("style") ?? "")?.[1] ?? "0"));
    expect(Math.max(...widths)).toBe(100);
    const band = parse(barsMarkup(lopsided, catalog, settings, program)).querySelector(".bar-band")?.getAttribute("style") ?? "";
    expect(Number(/left:\s*([\d.]+)%/.exec(band)?.[1])).toBeCloseTo((settings.min / 60) * 100, 1);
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

  test("never say a smaller group with sets was trained on no days", () => {
    for (const row of [...doc().querySelectorAll(".bars-minor .bar-row")]) {
      const sets = Number(row.querySelector(".bar-val b")?.textContent);
      const days = Number.parseInt(row.querySelector(".bar-days")?.textContent ?? "", 10);
      expect(days > 0, row.querySelector(".bar-name")?.textContent ?? "").toBe(sets > 0);
    }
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

  // The gaps left this card on 13 November 2026 for a dark card of their own,
  // so that a phone can show the map before them.
  test("puts the headline and the score together, and the gaps on a dark card of their own", () => {
    const lead = root.querySelector(".stage.lead");
    expect(lead?.querySelector("h1")).not.toBeNull();
    expect(lead?.querySelector("#summary .num")).not.toBeNull();
    expect(root.querySelector(".stage.gapscard #gaps")).not.toBeNull();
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

  // Reversed on 13 November 2026: Zack asked for the map near the top on a
  // phone, so it now comes second and the lifts follow the settings line.
  test("puts the map before the lifts on a phone", () => {
    expect(css).toMatch(/\.mapcard\{order:2\}/);
    expect(css).toMatch(/\.days\{order:4\}/);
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
