import { choose } from "./helpers.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "../src/main.ts";
import { STORAGE_KEY } from "../src/state/store.ts";

let root: HTMLElement;

const click = (el: Element | null) =>
  el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
const names = () => [...root.querySelectorAll(".item .name")].map((n) => n.textContent);

function setSelect(selector: string, value: string): void {
  const el = root.querySelector<HTMLSelectElement>(selector);
  if (!el) throw new Error(`no ${selector}`);
  el.value = value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
});

describe("a first visit", () => {
  test("mounts the three-day full-gym starter template", () => {
    mount(root);
    expect(root.querySelectorAll(".day")).toHaveLength(3);
    expect(root.querySelectorAll(".item").length).toBeGreaterThan(0);
  });

  test("draws both figures and the legend", () => {
    mount(root);
    expect(root.querySelectorAll(".fig svg")).toHaveLength(2);
    expect(root.textContent).toContain("Not trained");
  });

  test("keeps the not-medical-advice note visible", () => {
    mount(root);
    expect(root.textContent).toContain("General education, not medical advice.");
  });

  test("leaves no duplicate element ids on the page", () => {
    mount(root);
    const ids = [...root.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("settings", () => {
  test("changing the day count rebuilds the template", () => {
    mount(root);
    click(root.querySelector('[data-action="days"][data-n="2"]'));
    expect(root.querySelectorAll(".day")).toHaveLength(2);
  });

  test("switching to bodyweight remaps every row to an available rung", () => {
    mount(root);
    choose(root, "equip", "bw");
    expect(names()).not.toContain("Leg press");
    expect(names().every(Boolean)).toBe(true);
    expect(names().length).toBeGreaterThan(0);
  });

  test("raising the minimum above the maximum drags the maximum along", () => {
    mount(root);
    choose(root, "intensity", "custom");
    const min = root.querySelector<HTMLInputElement>("#min");
    if (!min) throw new Error("no #min: custom should reveal the number inputs");
    min.value = "25";
    min.dispatchEvent(new Event("change", { bubbles: true }));
    expect(root.querySelector<HTMLInputElement>("#max")?.value).toBe("25");
  });

  test("clear empties every day", () => {
    mount(root);
    click(root.querySelector('[data-action="clear"]'));
    expect(root.querySelectorAll(".item")).toHaveLength(0);
    expect(root.querySelectorAll(".day")).toHaveLength(3);
  });
});

describe("editing", () => {
  test("adding an exercise moves its muscle off not trained", () => {
    mount(root);
    click(root.querySelector('[data-action="clear"]'));
    setSelect("#add-0", "curl");
    click(root.querySelector('[data-action="add"][data-d="0"]'));
    const biceps = root.querySelector('[data-region="biceps"]');
    expect(biceps?.getAttribute("class")).not.toContain("st-none");
  });

  test("removing an exercise drops its row", () => {
    mount(root);
    const before = root.querySelectorAll(".item").length;
    click(root.querySelector('[data-action="remove"]'));
    expect(root.querySelectorAll(".item")).toHaveLength(before - 1);
  });

  test("the set stepper changes the count", () => {
    mount(root);
    const before = Number(root.querySelector(".item .sets b")?.textContent);
    click(root.querySelector('[data-action="sets"][data-delta="1"]'));
    expect(root.querySelector(".item .sets b")?.textContent).toBe(String(before + 1));
  });

  test("harder walks the ladder", () => {
    mount(root);
    const before = root.querySelector(".item .name")?.textContent;
    click(root.querySelector('[data-action="step"][data-dir="1"]'));
    expect(root.querySelector(".item .name")?.textContent).not.toBe(before);
  });

  test("a gap suggestion adds an exercise to the lightest day", () => {
    mount(root);
    const before = root.querySelectorAll(".item").length;
    const suggest = root.querySelector('#gaps [data-action="suggest"]');
    expect(suggest).not.toBeNull();
    click(suggest);
    expect(root.querySelectorAll(".item").length).toBe(before + 1);
  });

  test("an empty program offers no gap fixes, it says it is empty", () => {
    mount(root);
    click(root.querySelector('[data-action="clear"]'));
    expect(root.querySelector("#gaps")?.textContent).toContain("Your program is empty.");
    expect(root.querySelector('#gaps [data-action="suggest"]')).toBeNull();
  });
});

describe("the map", () => {
  test("clicking a muscle opens its detail, clicking again closes it", () => {
    mount(root);
    click(root.querySelector('[data-region="lats"]'));
    expect(root.querySelector('[data-region="lats"]')?.getAttribute("class")).toContain("sel");
    click(root.querySelector('[data-region="lats"]'));
    expect(root.querySelector('[data-region="lats"]')?.getAttribute("class")).not.toContain("sel");
  });

  test("enter on a focused region toggles selection and keeps focus", () => {
    mount(root);
    const el = root.querySelector<SVGElement>('[data-region="lats"]');
    el?.focus();
    el?.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(root.querySelector('[data-region="lats"]')?.getAttribute("class")).toContain("sel");
    expect((document.activeElement as HTMLElement | null)?.dataset.region).toBe("lats");
  });

  test("space works the same way", () => {
    mount(root);
    const el = root.querySelector<SVGElement>('[data-region="glute_max"]');
    el?.focus();
    el?.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(root.querySelector('[data-region="glute_max"]')?.getAttribute("class")).toContain("sel");
  });

  test("hovering an exercise row outlines the muscles it trains", () => {
    mount(root);
    const row = root.querySelector(".item");
    row?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    // Either figure: the first row may train muscles drawn only on the back.
    const figures = [...root.querySelectorAll(".fig svg")].map((svg) => svg.innerHTML).join("");
    expect(figures).toContain("hl-p");
  });
});

/**
 * Reported on 13 November 2026: on a phone the How button took two taps. A
 * touch browser sends a made up mouseover before the click, and iOS Safari
 * drops the click when that mouseover changes the page. Ours redrew the map.
 * So a finger must not count as a hover; the tap's own click does the work.
 */
describe("a tap is not a hover", () => {
  const figures = () => [...root.querySelectorAll(".fig svg")].map((svg) => svg.innerHTML).join("");
  const pointer = (el: Element | null, type: string) => {
    const event = new Event("pointerover", { bubbles: true });
    Object.defineProperty(event, "pointerType", { value: type });
    el?.dispatchEvent(event);
  };

  test("leaves the page alone on the mouseover a touch sends ahead of its click", () => {
    mount(root);
    const before = figures();
    const row = root.querySelector(".item");
    pointer(row, "touch");
    row?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(figures()).toBe(before);
  });

  test("opens the how-to on the first tap", () => {
    mount(root);
    const how = root.querySelector<HTMLButtonElement>('[data-action="howto"]');
    pointer(how, "touch");
    how?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    how?.click();
    expect(root.querySelector(".howto")).not.toBeNull();
  });

  test("still outlines for a mouse that arrives after a touch", () => {
    mount(root);
    const row = root.querySelector(".item");
    pointer(row, "touch");
    pointer(row, "mouse");
    row?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(figures()).toContain("hl-p");
  });
});

describe("persistence", () => {
  test("an edited program survives a remount", () => {
    mount(root);
    click(root.querySelector('[data-action="clear"]'));
    root.innerHTML = "";
    mount(root);
    expect(root.querySelectorAll(".item")).toHaveLength(0);
    expect(root.querySelectorAll(".day")).toHaveLength(3);
  });

  test("storage that throws on read does not stop the app", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => mount(root)).not.toThrow();
    expect(root.querySelectorAll(".day")).toHaveLength(3);
  });

  test("storage that throws on write does not stop an edit", () => {
    mount(root);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => click(root.querySelector('[data-action="clear"]'))).not.toThrow();
    expect(root.querySelectorAll(".item")).toHaveLength(0);
  });

  test("state written by an older version is ignored", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, program: [] }));
    mount(root);
    expect(root.querySelectorAll(".day")).toHaveLength(3);
    expect(root.querySelectorAll(".item").length).toBeGreaterThan(0);
  });
});

describe("copy", () => {
  test("copies the program as plain text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount(root);
    click(root.querySelector('[data-action="copy"]'));
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledOnce();
    expect(writeText.mock.calls[0]?.[0]).toContain("3-day strength program (full gym)");
  });

  test("falls back to a textarea when the clipboard is unavailable", () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    mount(root);
    click(root.querySelector('[data-action="copy"]'));
    const area = root.querySelector<HTMLTextAreaElement>("#copyText");
    expect(area?.hidden).toBe(false);
    expect(area?.value).toContain("3-day strength program");
  });
});
