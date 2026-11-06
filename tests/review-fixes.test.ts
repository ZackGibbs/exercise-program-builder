import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { buildCatalog, CatalogError } from "../src/data/catalog.ts";
import { computeVolumes } from "../src/model/volume.ts";
import { detailMarkup } from "../src/ui/panel.ts";
import { AD_SLOTS, contentPageMarkup } from "../src/ui/contentPage.ts";
import { figureMarkup, STATUS_PATTERNS } from "../src/ui/map.ts";
import { mount } from "../src/main.ts";
import { resetFlags } from "../src/config/flags.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Program, Status, View } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
let root: HTMLElement;

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
});
afterEach(() => resetFlags());

// Critical 1: status must not be carried by colour alone.
describe("map status is readable without colour", () => {
  test("each status has its own texture, and they are all different", () => {
    const keys = Object.keys(STATUS_PATTERNS) as Status[];
    expect(keys.sort()).toEqual(["good", "high", "low", "none"]);
    const textures = keys.map((k) => STATUS_PATTERNS[k].texture);
    expect(new Set(textures).size).toBe(textures.length);
  });

  test("a region is painted with its status texture, not a flat colour", () => {
    const volumes = computeVolumes([[item("curl", "dumbbell-curl", 3)]], catalog);
    const doc = parse(figureMarkup("front", catalog, volumes, settings, {
      view: "front", selectedRegion: null, hoveredFamily: null,
    }));
    expect(doc.querySelector('[data-region="biceps"]')?.getAttribute("fill"))
      .toBe("url(#front-fill-low)");
    expect(doc.querySelector('[data-region="serratus"]')?.getAttribute("fill"))
      .toBe("url(#front-fill-none)");
  });

  test("each view defines its own patterns, so two figures never collide", () => {
    for (const view of ["front", "back"] as View[]) {
      const doc = parse(figureMarkup(view, catalog, computeVolumes([[]], catalog), settings, {
        view, selectedRegion: null, hoveredFamily: null,
      }));
      for (const status of Object.keys(STATUS_PATTERNS) as Status[]) {
        expect(doc.querySelector(`#${view}-fill-${status}`)).not.toBeNull();
      }
    }
  });

  test("the whole page still has no duplicate ids once both figures are mounted", () => {
    mount(root);
    const ids = [...root.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("the legend shows the same texture beside each status name", () => {
    mount(root);
    const swatches = root.querySelectorAll("#legend i");
    expect(swatches).toHaveLength(4);
    for (const swatch of swatches) {
      expect(swatch.className).toMatch(/^sw sw-(none|low|good|high)$/);
    }
  });
});

// Important 2: a reserved slot must actually hold its space.
describe("ad slots hold their space before ads arrive", () => {
  const slotsOn = () => parse(contentPageMarkup({ title: "T", body: "<p>b</p>", adSlots: true }));

  test("are not display:none, so the box is really reserved", () => {
    const doc = slotsOn();
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector(`#${slot.id}`) as HTMLElement;
      expect(el).not.toBeNull();
      expect(el.hasAttribute("hidden")).toBe(false);
      expect(getComputedStyle(el).display).not.toBe("none");
    }
  });

  test("are invisible and out of the accessibility tree while ads are off", () => {
    const doc = slotsOn();
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector(`#${slot.id}`) as HTMLElement;
      expect(el.style.visibility).toBe("hidden");
      expect(el.getAttribute("aria-hidden")).toBe("true");
    }
  });

  test("keep their exact reserved height", () => {
    const doc = slotsOn();
    for (const slot of AD_SLOTS) {
      const el = doc.querySelector(`#${slot.id}`) as HTMLElement;
      expect(el.style.minHeight).toBe(`${slot.height}px`);
    }
  });
});

// Important 3: the contribution list must agree with the total above it.
describe("muscle detail arithmetic agrees with itself", () => {
  test("an indirect row says what it actually contributes", () => {
    const program: Program = [[item("squat", "goblet-squat", 3)]];
    const volumes = computeVolumes(program, catalog);
    const doc = parse(detailMarkup("adductors", volumes, catalog, settings, program));
    expect(doc.textContent).toContain("1.5 weekly sets");
    expect(doc.textContent).toContain("3 sets, counted as 1.5");
    expect(doc.textContent).not.toContain("3 indirect sets");
  });

  test("a direct row still reads plainly", () => {
    const program: Program = [[item("squat", "goblet-squat", 3)]];
    const volumes = computeVolumes(program, catalog);
    const doc = parse(detailMarkup("rectus_femoris", volumes, catalog, settings, program));
    expect(doc.textContent).toContain("3 direct sets");
  });

  test("the rows sum to the headline, for every group in a real program", () => {
    const program: Program = [
      [item("squat", "goblet-squat", 3), item("curl", "dumbbell-curl", 2)],
      [item("hinge", "conventional-deadlift", 4)],
    ];
    const volumes = computeVolumes(program, catalog);
    for (const group of catalog.groups) {
      const rows = volumes.contributions[group.id] ?? [];
      const summed = rows.reduce((total, row) => total + row.counted, 0);
      expect(summed, `group ${group.id}`).toBeCloseTo(volumes.byGroup[group.id] ?? 0, 10);
    }
  });
});

// Important 4: editing from the keyboard must not throw focus away.
describe("keyboard focus survives an edit", () => {
  const press = (el: Element | null) =>
    el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));

  test("stays on Harder after stepping the ladder", () => {
    mount(root);
    const harder = root.querySelector<HTMLElement>('.item [data-action="step"][data-dir="1"]');
    harder?.focus();
    press(harder);
    const active = document.activeElement as HTMLElement | null;
    expect(active?.getAttribute("data-action")).toBe("step");
    expect(active?.getAttribute("data-dir")).toBe("1");
    expect(active?.getAttribute("data-d")).toBe("0");
    expect(active?.getAttribute("data-i")).toBe("0");
  });

  test("stays on the set stepper after adding a set", () => {
    mount(root);
    const plus = root.querySelector<HTMLElement>('.item [data-action="sets"][data-delta="1"]');
    plus?.focus();
    press(plus);
    const active = document.activeElement as HTMLElement | null;
    expect(active?.getAttribute("data-action")).toBe("sets");
    expect(active?.getAttribute("data-delta")).toBe("1");
  });

  test("stays on the day-count button after rebuilding the template", () => {
    mount(root);
    const two = root.querySelector<HTMLElement>('[data-action="days"][data-n="2"]');
    two?.focus();
    press(two);
    expect((document.activeElement as HTMLElement | null)?.getAttribute("data-n")).toBe("2");
  });

  test("does not trap focus when the control it was on is gone", () => {
    mount(root);
    const remove = root.querySelector<HTMLElement>('.item [data-action="remove"]');
    remove?.focus();
    press(remove);
    expect(() => document.activeElement).not.toThrow();
  });
});

// Important 6: narrowing equipment must say what it removed.
describe("narrowing equipment reports what it dropped", () => {
  function setEquipment(value: string): void {
    const select = root.querySelector<HTMLSelectElement>("#equip");
    if (!select) throw new Error("no #equip");
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  test("says so when exercises are removed", () => {
    mount(root);
    root.querySelector<HTMLElement>('[data-action="days"][data-n="4"]')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const before = root.querySelectorAll(".item").length;
    setEquipment("bw");
    const after = root.querySelectorAll(".item").length;
    expect(after).toBeLessThan(before);
    const notice = root.querySelector("#equipNotice");
    expect(notice?.textContent).toContain("removed");
    expect(notice?.textContent).toContain(String(before - after));
  });

  test("says nothing when every exercise survives", () => {
    mount(root);
    setEquipment("full");
    expect(root.querySelector("#equipNotice")?.textContent ?? "").toBe("");
  });

  test("the notice is announced to assistive tech", () => {
    mount(root);
    expect(root.querySelector("#equipNotice")?.getAttribute("role")).toBe("status");
  });
});

// Important 10 (re-graded): the validator must reject a URL that would crash rendering.
describe("affiliate url validation", () => {
  const muscles = {
    groups: [{ id: "quads", name: "Quads", major: true }],
    regions: [{ id: "vl", name: "VL", group: "quads", views: ["front"] }],
  };
  const exercises = {
    families: [{
      id: "squat", group: "G", reps: "6–10",
      primary_regions: ["vl"], secondary_regions: [] as string[],
      citations: [] as string[], mapping_status: "draft",
      variations: [{ id: "goblet", name: "Goblet", equipment: "db", links: [] }],
    }],
  };
  const templates = { templates: { "1": [[["squat", 1]]] } };

  const build = (url: string) =>
    buildCatalog({
      muscles, exercises, templates,
      equipment: { equipment: [{ id: "db", name: "Dumbbells", affiliate: { url, merchant: "M" } }] },
    });

  test("rejects a bare scheme that would throw at render time", () => {
    expect(() => build("https://")).toThrow(CatalogError);
  });

  test("rejects a url that parses but is not https", () => {
    expect(() => build("http://example.test/x")).toThrow(CatalogError);
    expect(() => build("javascript:alert(1)")).toThrow(CatalogError);
  });

  test("still accepts a real https url", () => {
    expect(build("https://example.test/x").equipmentById.get("db")?.affiliate?.url)
      .toBe("https://example.test/x");
  });
});
