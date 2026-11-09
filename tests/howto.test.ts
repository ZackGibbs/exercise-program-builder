import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildCatalog } from "../src/data/catalog.ts";
import { clearEvents, recentEvents } from "../src/analytics/events.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { howToMarkup, muscleSentence } from "../src/ui/howto.ts";
import { dayColumnsMarkup } from "../src/ui/days.ts";
import { catalog, parse, settings } from "./helpers.ts";
import musclesJson from "../data/muscles.json";
import exercisesJson from "../data/exercises.json";
import templatesJson from "../data/templates.json";
import type { Program } from "../src/types.ts";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** example.com is reserved for documentation, so no real site is implied. */
const LINK = {
  title: "How to squat",
  url: "https://example.com/squat",
  source: "Example",
  type: "video",
  verified_on: "2026-11-07",
};

function catalogWithSquatLinks(links: unknown[]) {
  const exercises = clone(exercisesJson) as { families: Record<string, unknown>[] };
  const squat = exercises.families.find((f) => f.id === "squat");
  if (!squat) throw new Error("test fixture: no squat family");
  squat.links = links;
  return buildCatalog({ muscles: musclesJson, exercises, templates: templatesJson });
}

const row = (family: string, variation: string): Program => [[{ family, variation, sets: 3 }]];

describe("the sentence under a how-to", () => {
  test("names what the movement trains directly and what helps", () => {
    const sentence = muscleSentence(catalog.familyById.get("squat")!, catalog);
    expect(sentence).toBe("Trains quads and glutes, with adductors and lower back helping.");
  });

  test("says nothing about helpers when a movement has none", () => {
    expect(muscleSentence(catalog.familyById.get("legext")!, catalog)).toBe("Trains quads.");
  });
});

describe("the how-to control on a row", () => {
  test("is offered on every exercise, with no link approved yet", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings));
    expect(markup.querySelector('[data-action="howto"][data-f="squat"]')).not.toBeNull();
  });

  test("is offered on an accessory too", () => {
    const markup = parse(
      dayColumnsMarkup(row("latraise", "dumbbell-lateral-raise"), catalog, settings),
    );
    expect(markup.querySelector('[data-action="howto"][data-f="latraise"]')).not.toBeNull();
  });
});

describe("the how-to panel", () => {
  test("rests until an exercise is chosen", () => {
    expect(parse(howToMarkup(null, catalog)).querySelector(".links")).toBeNull();
  });

  // Hip abduction is the one family Strength Level has no how to page for, so
  // it is the live case for a row that can offer the sentence and nothing else.
  test("is still worth opening when no link is approved", () => {
    const markup = parse(howToMarkup("hipabduct", catalog));
    expect(markup.textContent).toContain("Trains glutes");
    expect(markup.querySelector(".links")).toBeNull();
  });

  test("shows an approved link with its source and the date it was checked", () => {
    const markup = parse(howToMarkup("squat", catalogWithSquatLinks([LINK])));
    const link = markup.querySelector<HTMLAnchorElement>(".links a");
    expect(link?.getAttribute("href")).toBe("https://example.com/squat");
    expect(link?.textContent).toBe("How to squat");
    expect(markup.textContent).toContain("Example");
    expect(markup.textContent).toContain("Verified 7 Nov 2026");
  });

  test("opens links away from the builder, with no window handle back", () => {
    const markup = parse(howToMarkup("squat", catalogWithSquatLinks([LINK])));
    const link = markup.querySelector<HTMLAnchorElement>(".links a");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  test("says nothing rather than a dangling label when the date is unreadable", () => {
    const markup = parse(
      howToMarkup("squat", catalogWithSquatLinks([{ ...LINK, verified_on: "last tuesday" }])),
    );
    expect(markup.querySelector(".links a")).not.toBeNull();
    expect(markup.textContent).not.toContain("Verified");
  });

  test("marks its links so a click can be counted", () => {
    const markup = parse(howToMarkup("squat", catalogWithSquatLinks([LINK])));
    const link = markup.querySelector<HTMLAnchorElement>(".links a");
    expect(link?.getAttribute("data-action")).toBe("outbound");
    expect(link?.getAttribute("data-f")).toBe("squat");
  });
});

describe("following a how-to link", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  test("is reported as an outbound click, naming the family and nothing personal", () => {
    mount(root);
    const link = document.createElement("a");
    link.setAttribute("data-action", "outbound");
    link.setAttribute("data-f", "squat");
    link.setAttribute("href", "https://example.com/squat");
    root.appendChild(link);
    link.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    const event = recentEvents().at(-1);
    expect(event?.name).toBe("outbound_link_clicked");
    expect(event?.props).toEqual({ family: "squat" });
  });
});

/**
 * Zack could not tell the How button had done anything: the panel sits in the
 * far column, it was headed "How to do it" with no exercise named, and the
 * button it came from looked untouched. Three fixes, 9 November 2026.
 */
describe("making the How button's effect obvious", () => {
  test("the panel names the exercise it is answering for", () => {
    const doc = parse(howToMarkup("squat", catalog, "Leg press"));
    expect(doc.querySelector("h3")?.textContent).toBe("How to do it: Leg press");
  });

  test("falls back to the plain heading when no exercise is named", () => {
    const doc = parse(howToMarkup("squat", catalog, null));
    expect(doc.querySelector("h3")?.textContent).toBe("How to do it");
  });

  test("the prompt still says what to do before anything is chosen", () => {
    const doc = parse(howToMarkup(null, catalog, null));
    expect(doc.querySelector("h3")?.textContent).toBe("How to do it");
    expect(doc.textContent).toContain("Choose How on an exercise");
  });

  test("the open row's button is marked pressed, not just expanded", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings, "squat"));
    const button = markup.querySelector('[data-action="howto"]');
    expect(button?.getAttribute("aria-expanded")).toBe("true");
    expect(button?.getAttribute("class")).toContain("on");
  });

  test("a closed row's button carries no pressed state", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings, null));
    const button = markup.querySelector('[data-action="howto"]');
    expect(button?.getAttribute("class")).not.toContain("on");
  });

  test("the pressed state is more than a colour change", () => {
    const css = readFileSync("src/styles.css", "utf8");
    const rule = css.match(/\.mini\.on\{([^}]*)\}/)?.[1] ?? "";
    expect(rule, "no .mini.on rule in the stylesheet").not.toBe("");
    expect(rule).toContain("font-weight");
  });
});

describe("bringing the panel into view", () => {
  let root: HTMLElement;
  let scrolled: string[];

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    scrolled = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this.id);
    };
    root = document.createElement("div");
    document.body.appendChild(root);
  });

  afterEach(() => root.remove());

  const clickHow = (): void => {
    const button = root.querySelector<HTMLButtonElement>('[data-action="howto"]');
    if (!button) throw new Error("no How button rendered");
    button.click();
  };

  test("scrolls the how-to into view when a How button opens it", () => {
    mount(root);
    clickHow();
    expect(scrolled).toContain("howto");
  });

  test("leaves the page where it is when the same button closes it again", () => {
    mount(root);
    clickHow();
    scrolled = [];
    clickHow();
    expect(scrolled).toEqual([]);
  });

  test("names the chosen exercise in the panel, so the click has a visible result", () => {
    mount(root);
    const button = root.querySelector<HTMLButtonElement>('[data-action="howto"]');
    const name = button?.closest("li")?.querySelector(".name")?.textContent ?? "";
    button?.click();
    expect(name).not.toBe("");
    expect(root.querySelector("#howto h3")?.textContent).toBe(`How to do it: ${name}`);
  });
});
