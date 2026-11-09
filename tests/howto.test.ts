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
  test("shows no link section for a family that has none approved", () => {
    expect(parse(howToMarkup("hipabduct", catalog)).querySelector(".links")).toBeNull();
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

  // The old panel sat empty until something was chosen, so it needed a prompt.
  // Inline there is nothing to prompt: the block exists only once a row is open.
  test("no longer carries the panel's waiting prompt, which nothing can reach", () => {
    const source = readFileSync("src/ui/howto.ts", "utf8");
    expect(source).not.toContain("Choose How on an exercise");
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

/**
 * The how-to now opens inside the day column, under the row it belongs to,
 * rather than in the far panel. Approved on 9 November 2026 for every screen,
 * not just phones: an answer belongs next to the question, and keeping one copy
 * means a screen reader never meets the same links twice. See the muscle detail
 * move earlier the same day, which was the same fault.
 */
describe("where the how-to opens", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const firstHow = () => root.querySelector<HTMLButtonElement>('[data-action="howto"]');

  test("nothing is open to begin with", () => {
    expect(root.querySelectorAll(".howto")).toHaveLength(0);
  });

  test("opens inside the day column, not in the panel", () => {
    firstHow()?.click();
    const block = root.querySelector(".howto");
    expect(block).not.toBeNull();
    expect(block?.closest(".day")).not.toBeNull();
    expect(block?.closest(".panel")).toBeNull();
  });

  test("opens in the row it was asked from", () => {
    const button = firstHow();
    const name = button?.closest("li")?.querySelector(".name")?.textContent ?? "";
    button?.click();
    const opened = root.querySelector(".howto");
    expect(name).not.toBe("");
    expect(opened?.closest("li")?.querySelector(".name")?.textContent).toBe(name);
    expect(opened?.querySelector("h3")?.textContent).toBe(`How to do it: ${name}`);
  });

  test("only ever opens one, so two rows cannot both answer", () => {
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-action="howto"]')];
    buttons[0]?.click();
    [...root.querySelectorAll<HTMLButtonElement>('[data-action="howto"]')][2]?.click();
    expect(root.querySelectorAll(".howto")).toHaveLength(1);
  });

  test("closes again when the same button is pressed", () => {
    firstHow()?.click();
    firstHow()?.click();
    expect(root.querySelectorAll(".howto")).toHaveLength(0);
  });

  test("ties the button to the block it opens, for anyone not looking at it", () => {
    firstHow()?.click();
    const button = firstHow();
    const controls = button?.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    expect(root.querySelector(`#${controls}`)?.classList.contains("howto")).toBe(true);
  });

  test("leaves no how-to block in the panel at all", () => {
    firstHow()?.click();
    expect(root.querySelector(".panel #howto")).toBeNull();
    expect(root.querySelector(".panel .howto")).toBeNull();
  });
});

/**
 * Zack opened the how-to on the dumbbell bench press and found a guide for the
 * barbell bench press. That is the family-level link convention SPEC.md chose
 * on purpose, but inline under a row headed "How to do it: Dumbbell bench
 * press" it reads as an error rather than a convention. So the panel now says
 * when the guide is about the pattern rather than the rung in front of you.
 */
describe("a guide that is not about this exact rung", () => {
  test("says so, naming what the guide actually covers", () => {
    const doc = parse(howToMarkup("hpush", catalog, "Dumbbell bench press"));
    const note = doc.querySelector(".links.form")?.nextElementSibling?.textContent ?? "";
    expect(note).toContain("pattern");
    expect(note).toContain("Bench press how to");
  });

  test("stays quiet when the guide is about the rung you are looking at", () => {
    const doc = parse(howToMarkup("hpush", catalog, "Barbell bench press"));
    expect(doc.querySelector(".pattern-note")).toBeNull();
  });

  test("stays quiet when no rung is named, since there is nothing to compare", () => {
    const doc = parse(howToMarkup("hpush", catalog));
    expect(doc.querySelector(".pattern-note")).toBeNull();
  });

  test("stays quiet for a family with no guide at all", () => {
    const doc = parse(howToMarkup("hipabduct", catalog, "Hip abduction machine"));
    expect(doc.querySelector(".pattern-note")).toBeNull();
  });
});
