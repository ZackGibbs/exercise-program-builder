import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildCatalog, CatalogError } from "../src/data/catalog.ts";
import { clearEvents, recentEvents } from "../src/analytics/events.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { dayColumnsMarkup } from "../src/ui/days.ts";
import { catalog, parse, settings } from "./helpers.ts";
import musclesJson from "../data/muscles.json";
import exercisesJson from "../data/exercises.json";
import templatesJson from "../data/templates.json";
import type { Program } from "../src/types.ts";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const GOOD_LINK = {
  title: "How to squat",
  url: "https://example.com/squat",
  source: "Example",
  type: "video",
  verified_on: "2026-11-07",
};

function buildWithSquatLink(link: Record<string, unknown>) {
  const exercises = clone(exercisesJson) as { families: Record<string, unknown>[] };
  const squat = exercises.families.find((f) => f.id === "squat");
  if (!squat) throw new Error("test fixture: no squat family");
  squat.links = [link];
  return () =>
    buildCatalog({ muscles: musclesJson, exercises, templates: templatesJson });
}

describe("what a form link has to be before it ships", () => {
  test("an https link with a date loads", () => {
    expect(buildWithSquatLink(GOOD_LINK)).not.toThrow();
  });

  test("a javascript url is refused, the same as an affiliate url would be", () => {
    expect(buildWithSquatLink({ ...GOOD_LINK, url: "javascript:alert(1)" })).toThrow(
      CatalogError,
    );
  });

  test("a plain http url is refused", () => {
    expect(buildWithSquatLink({ ...GOOD_LINK, url: "http://example.com/squat" })).toThrow(
      CatalogError,
    );
  });

  test("a scheme-relative url is refused", () => {
    expect(buildWithSquatLink({ ...GOOD_LINK, url: "//example.com/squat" })).toThrow(
      CatalogError,
    );
  });

  test("an undated link is refused, because the rule is that every link carries its date", () => {
    expect(buildWithSquatLink({ ...GOOD_LINK, verified_on: "" })).toThrow(CatalogError);
  });
});

describe("the how-to control", () => {
  const row = (family: string, variation: string): Program => [
    [{ family, variation, sets: 3 }],
  ];

  test("names the exercise it belongs to, so a button list is not fifteen Hows", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings));
    const button = markup.querySelector('[data-action="howto"]');
    expect(button?.getAttribute("aria-label")).toBe("How to do leg press");
  });

  test("says whether it is open", () => {
    const markup = parse(dayColumnsMarkup(row("squat", "leg-press"), catalog, settings));
    expect(markup.querySelector('[data-action="howto"]')?.getAttribute("aria-expanded"))
      .toBe("false");
  });
});

describe("the app, once the how-to panel exists", () => {
  let root: HTMLElement;
  const click = (el: Element | null | undefined) =>
    el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const howButtons = () => [...root.querySelectorAll('[data-action="howto"]')];
  // The how-to moved into the open row on 9 November 2026, so there is no
  // panel to read: its text is whatever the one open block says.
  const panelText = () => root.querySelector(".howto")?.textContent ?? "";

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => {
    root.remove();
  });

  test("ties the pressed control to the block it opened, so it is not silent", () => {
    click(howButtons()[0]);
    const controls = howButtons()[0]?.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    expect(root.querySelector(`#${controls}`)).not.toBeNull();
  });

  test("marks the open control as expanded", () => {
    click(howButtons()[0]);
    expect(howButtons()[0]?.getAttribute("aria-expanded")).toBe("true");
  });

  test("lets hovering an exercise still drive the map while the panel is open", () => {
    click(howButtons()[0]);
    const rows = [...root.querySelectorAll(".item")];
    const second = rows[1];
    const secondFamily = second?.getAttribute("data-f");
    second?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    const family = catalog.familyById.get(secondFamily ?? "");
    const outlined = [...root.querySelectorAll(".hl-p")].map((el) =>
      el.getAttribute("data-region"),
    );
    expect(outlined.length).toBeGreaterThan(0);
    for (const regionId of outlined) {
      expect(family?.primary_regions).toContain(regionId);
    }
  });

  // Inline, closing is the block going away: there is no panel left to fall back
  // to a prompt, and a how-to for an exercise that is no longer there would be
  // answering a question nobody can see.
  test("takes the how-to away with the exercise it belonged to", () => {
    click(howButtons()[0]);
    expect(panelText()).toContain("Trains");
    click(root.querySelector('[data-action="remove"]'));
    expect(root.querySelectorAll(".howto")).toHaveLength(0);
  });

  test("takes it away when the program is cleared", () => {
    click(howButtons()[0]);
    click(root.querySelector('[data-action="clear"]'));
    expect(root.querySelectorAll(".howto")).toHaveLength(0);
  });

  test("names the dropped exercises when a full gym program moves to a cable gym", () => {
    const equip = root.querySelector<HTMLSelectElement>("#equip");
    if (!equip) throw new Error("no #equip");
    const before = root.querySelectorAll(".item").length;
    equip.value = "speediance";
    equip.dispatchEvent(new Event("change", { bubbles: true }));
    const after = root.querySelectorAll(".item").length;
    const notice = root.querySelector("#equipNotice")?.textContent ?? "";
    if (before === after) {
      expect(notice).toBe("");
    } else {
      expect(notice).toContain(String(before - after));
      expect(notice).toContain("removed");
    }
  });
});

describe("counting an outbound click", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    clearEvents();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => {
    root.remove();
  });

  const clickLink = (attrs: Record<string, string>) => {
    const link = document.createElement("a");
    for (const [key, value] of Object.entries(attrs)) link.setAttribute(key, value);
    link.setAttribute("href", "https://example.com/x");
    root.appendChild(link);
    link.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return recentEvents().at(-1);
  };

  test("keeps the host an affiliate link carries, rather than dropping it for an empty family", () => {
    const event = clickLink({ "data-action": "outbound", "data-host": "shop.example.com" });
    expect(event?.name).toBe("outbound_link_clicked");
    expect(event?.props).toEqual({ host: "shop.example.com" });
  });

  test("keeps the family a how-to link carries", () => {
    expect(clickLink({ "data-action": "outbound", "data-f": "squat" })?.props).toEqual({
      family: "squat",
    });
  });
});
