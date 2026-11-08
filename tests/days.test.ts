import { describe, expect, test } from "vitest";
import { addOptionsMarkup, dayColumnsMarkup } from "../src/ui/days.ts";
import { controlsMarkup } from "../src/ui/controls.ts";
import { escapeHtml } from "../src/ui/html.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Program, Settings } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const bodyweight: Settings = { ...settings, equipment: "bw" };
const oneSquat: Program = [[item("squat", "goblet-squat", 3)]];

describe("escapeHtml", () => {
  test("neutralizes markup in data-supplied text", () => {
    expect(escapeHtml(`<b>&"x"</b>`)).toBe("&lt;b&gt;&amp;&quot;x&quot;&lt;/b&gt;");
  });
});

describe("exercise rows", () => {
  test("show the variation name, the set count, and the rep range", () => {
    const doc = parse(dayColumnsMarkup(oneSquat, catalog, settings));
    expect(doc.querySelector(".item .name")?.textContent).toBe("Goblet squat");
    expect(doc.querySelector(".item .meta")?.textContent).toBe("3 sets of 6–10");
  });

  test("carry the family id so the map can highlight on hover", () => {
    const doc = parse(dayColumnsMarkup(oneSquat, catalog, settings));
    expect(doc.querySelector(".item")?.getAttribute("data-f")).toBe("squat");
  });

  test("carry the day and row index on every control", () => {
    const doc = parse(dayColumnsMarkup([[], oneSquat[0]!], catalog, settings));
    const remove = doc.querySelector('[data-action="remove"]');
    expect(remove?.getAttribute("data-d")).toBe("1");
    expect(remove?.getAttribute("data-i")).toBe("0");
  });

  test("skip an entry naming a family that is no longer in the data", () => {
    const doc = parse(dayColumnsMarkup([[item("ghost", "ghost", 3)]], catalog, settings));
    expect(doc.querySelectorAll(".item")).toHaveLength(0);
    expect(doc.textContent).not.toContain("ghost");
  });
});

describe("day headings", () => {
  test("count exercises and sets", () => {
    const program: Program = [[item("squat", "goblet-squat", 3), item("curl", "dumbbell-curl", 2)]];
    const doc = parse(dayColumnsMarkup(program, catalog, settings));
    expect(doc.querySelector(".day h2 span")?.textContent).toBe("2 exercises, 5 sets");
  });

  test("use the singular for one exercise and one set", () => {
    const doc = parse(dayColumnsMarkup([[item("curl", "dumbbell-curl", 1)]], catalog, settings));
    expect(doc.querySelector(".day h2 span")?.textContent).toBe("1 exercise, 1 set");
  });

  test("number every day, including empty ones", () => {
    const doc = parse(dayColumnsMarkup([[], [], []], catalog, settings));
    expect([...doc.querySelectorAll(".day h2")].map((h) => h.textContent?.slice(0, 5)))
      .toEqual(["Day 1", "Day 2", "Day 3"]);
  });

  test("invite the user to fill an empty day", () => {
    const doc = parse(dayColumnsMarkup([[]], catalog, settings));
    expect(doc.querySelector(".empty")?.textContent)
      .toBe("Add exercises below, or load a starter template.");
  });
});

describe("ladder buttons", () => {
  test("disable easier on the lowest rung and leave harder open", () => {
    const program: Program = [[item("squat", "bodyweight-squat", 3)]];
    const doc = parse(dayColumnsMarkup(program, catalog, bodyweight2()));
    expect(doc.querySelector('[data-action="step"][data-dir="-1"]')?.hasAttribute("disabled")).toBe(true);
    expect(doc.querySelector('[data-action="step"][data-dir="1"]')?.hasAttribute("disabled")).toBe(false);
  });

  test("disable harder on the highest rung", () => {
    const program: Program = [[item("squat", "goblet-squat", 3)]];
    const doc = parse(dayColumnsMarkup(program, catalog, bodyweight2()));
    expect(doc.querySelector('[data-action="step"][data-dir="1"]')?.hasAttribute("disabled")).toBe(true);
  });

  function bodyweight2(): Settings {
    return { ...settings, equipment: "db" };
  }
});

describe("set steppers", () => {
  test("disable the minus at one set and the plus at eight", () => {
    const one = parse(dayColumnsMarkup([[item("curl", "dumbbell-curl", 1)]], catalog, settings));
    expect(one.querySelector('[data-action="sets"][data-delta="-1"]')?.hasAttribute("disabled")).toBe(true);
    expect(one.querySelector('[data-action="sets"][data-delta="1"]')?.hasAttribute("disabled")).toBe(false);
    const eight = parse(dayColumnsMarkup([[item("curl", "dumbbell-curl", 8)]], catalog, settings));
    expect(eight.querySelector('[data-action="sets"][data-delta="1"]')?.hasAttribute("disabled")).toBe(true);
  });
});

describe("the add list", () => {
  test("groups families by movement pattern, in catalog order", () => {
    const doc = parse(`<select>${addOptionsMarkup(catalog, settings)}</select>`);
    expect([...doc.querySelectorAll("optgroup")].map((g) => g.getAttribute("label")))
      .toEqual(catalog.patternGroups);
  });

  test("names the rung the level would pick", () => {
    const doc = parse(`<select>${addOptionsMarkup(catalog, settings)}</select>`);
    expect(doc.querySelector('option[value="squat"]')?.textContent).toBe("Leg press");
    const beginner = parse(`<select>${addOptionsMarkup(catalog, { ...settings, level: 1 })}</select>`);
    expect(beginner.querySelector('option[value="squat"]')?.textContent).toBe("Bodyweight squat");
  });

  test("omits families with no available rung, and any group left empty", () => {
    const doc = parse(`<select>${addOptionsMarkup(catalog, bodyweight)}</select>`);
    expect(doc.querySelector('option[value="legext"]')).toBeNull();
    for (const group of doc.querySelectorAll("optgroup")) {
      expect(group.children.length).toBeGreaterThan(0);
    }
  });
});

describe("the settings bar", () => {
  test("marks the active day count", () => {
    const doc = parse(controlsMarkup({ ...settings, days: 2 }));
    expect(doc.querySelector('[data-action="days"][data-n="2"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(doc.querySelector('[data-action="days"][data-n="3"]')?.getAttribute("aria-pressed")).toBe("false");
  });

  test("offers every day count the spec allows", () => {
    const doc = parse(controlsMarkup(settings));
    expect([...doc.querySelectorAll('[data-action="days"]')].map((b) => b.getAttribute("data-n")))
      .toEqual(["1", "2", "3", "4", "5"]);
  });

  test("reflects the stored equipment, level, and target range", () => {
    const doc = parse(
      controlsMarkup({ ...settings, equipment: "bw", level: 3, min: 8, max: 16, intensity: "custom" }),
    );
    expect(doc.querySelector<HTMLSelectElement>("#equip")?.value).toBe("bw");
    expect(doc.querySelector<HTMLSelectElement>("#level")?.value).toBe("3");
    expect(doc.querySelector<HTMLInputElement>("#min")?.value).toBe("8");
    expect(doc.querySelector<HTMLInputElement>("#max")?.value).toBe("16");
  });

  test("offers the template and clear actions", () => {
    const doc = parse(controlsMarkup(settings));
    expect(doc.querySelector('[data-action="template"]')).not.toBeNull();
    expect(doc.querySelector('[data-action="clear"]')).not.toBeNull();
  });
});

describe("accessible names", () => {
  test("every control is named", () => {
    const doc = parse(
      controlsMarkup(settings) + dayColumnsMarkup(oneSquat, catalog, settings),
    );
    const named = (el: Element) =>
      Boolean(
        el.getAttribute("aria-label") ||
          el.textContent?.trim() ||
          doc.querySelector(`label[for="${el.id}"]`),
      );
    for (const el of doc.querySelectorAll("button, select, input")) {
      expect(named(el), `unnamed control: ${el.outerHTML.slice(0, 80)}`).toBe(true);
    }
  });

  test("the remove button names the exercise it removes", () => {
    const doc = parse(dayColumnsMarkup(oneSquat, catalog, settings));
    expect(doc.querySelector('[data-action="remove"]')?.getAttribute("aria-label"))
      .toBe("Remove goblet squat");
  });

  test("the add select names its day", () => {
    const doc = parse(dayColumnsMarkup([[], []], catalog, settings));
    expect(doc.querySelector("#add-1")?.getAttribute("aria-label"))
      .toBe("Exercise to add to day 2");
  });
});
