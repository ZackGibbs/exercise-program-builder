import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { mount } from "../src/main.ts";
import { clearEvents, recentEvents, type AnalyticsEvent } from "../src/analytics/events.ts";
import { resetFlags } from "../src/config/flags.ts";
import { buildFromTemplate } from "../src/model/program.ts";
import { DEFAULT_SETTINGS, STATE_VERSION, STORAGE_KEY } from "../src/state/store.ts";
import { catalog } from "./helpers.ts";

let root: HTMLElement;

const click = (el: Element | null) =>
  el?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
const names = () => recentEvents().map((e) => e.name);
const last = (): AnalyticsEvent | undefined => recentEvents().at(-1);

function storeAProgram(): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      version: STATE_VERSION,
      ...DEFAULT_SETTINGS,
      program: buildFromTemplate(catalog, DEFAULT_SETTINGS),
    }),
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  clearEvents();
  document.body.innerHTML = '<div id="app"></div>';
  root = document.getElementById("app") as HTMLElement;
});
afterEach(() => resetFlags());

describe("a visit", () => {
  test("records program_created once on a first visit", () => {
    mount(root);
    expect(names().filter((n) => n === "program_created")).toHaveLength(1);
  });

  test("records nothing of the kind on a returning visit", () => {
    storeAProgram();
    mount(root);
    expect(names()).not.toContain("program_created");
  });
});

describe("the builder's events", () => {
  beforeEach(() => {
    storeAProgram();
    mount(root);
    clearEvents();
  });

  test("the template button records template_loaded", () => {
    click(root.querySelector('[data-action="template"]'));
    expect(last()).toMatchObject({ name: "template_loaded", props: { days: 3 } });
  });

  test("changing the day count records template_loaded with the new count", () => {
    click(root.querySelector('[data-action="days"][data-n="2"]'));
    expect(last()).toMatchObject({ name: "template_loaded", props: { days: 2 } });
  });

  test("Harder records exercise_swapped with the direction", () => {
    click(root.querySelector('[data-action="step"][data-dir="1"]'));
    expect(last()).toMatchObject({ name: "exercise_swapped", props: { direction: "harder" } });
  });

  test("Easier records the other direction", () => {
    click(root.querySelector('[data-action="step"][data-dir="-1"]'));
    expect(last()).toMatchObject({ name: "exercise_swapped", props: { direction: "easier" } });
  });

  test("a gap suggestion records gap_fixed with the group it fixes", () => {
    const suggest = root.querySelector('#gaps [data-action="suggest"]');
    expect(suggest).not.toBeNull();
    click(suggest);
    expect(last()?.name).toBe("gap_fixed");
    expect(catalog.groupById.has(String(last()?.props.group))).toBe(true);
  });

  test("copy records program_copied with the day count and equipment", () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    click(root.querySelector('[data-action="copy"]'));
    expect(last()).toMatchObject({
      name: "program_copied",
      props: { days: 3, equipment: "full" },
    });
  });

  test("removing an exercise is not an event, it is not in the list", () => {
    click(root.querySelector('[data-action="remove"]'));
    expect(names()).toEqual([]);
  });
});

describe("what the events carry", () => {
  test("no event carries an exercise name or any free text", () => {
    mount(root);
    click(root.querySelector('[data-action="step"][data-dir="1"]'));
    click(root.querySelector('#gaps [data-action="suggest"]'));
    const exerciseNames = catalog.families.flatMap((f) => f.variations.map((v) => v.name));
    for (const event of recentEvents()) {
      for (const value of Object.values(event.props)) {
        expect(exerciseNames).not.toContain(String(value));
      }
    }
  });

  test("every prop value is a primitive", () => {
    mount(root);
    click(root.querySelector('[data-action="template"]'));
    for (const event of recentEvents()) {
      for (const value of Object.values(event.props)) {
        expect(["string", "number", "boolean"]).toContain(typeof value);
      }
    }
  });
});
