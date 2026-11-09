import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { controlsMarkup } from "../src/ui/controls.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog, choose, chosen, parse, settings } from "./helpers.ts";

/**
 * The second half of the scoreboard redesign, approved on 9 November 2026: the
 * four dropdowns become chips, so every choice is visible and one tap away
 * instead of hidden until a menu is opened. They are radio groups underneath,
 * which is what a set of mutually exclusive choices is, so arrow keys and
 * screen readers work without any script.
 */
describe("the settings as chips", () => {
  const doc = () => parse(controlsMarkup(settings, catalog.goals, []));
  const KEYS = ["equip", "level", "intensity", "goal"];

  test.each(KEYS)("%s is a labelled radio group, not a dropdown", (key) => {
    const group = doc().querySelector(`fieldset#${key}`);
    expect(group?.querySelector("legend")?.textContent?.trim()).toBeTruthy();
    expect(group?.querySelectorAll(`input[type="radio"][name="${key}"]`).length).toBeGreaterThan(1);
    expect(doc().querySelector(`select#${key}`)).toBeNull();
  });

  test.each(KEYS)("%s has exactly one chip chosen", (key) => {
    expect(doc().querySelectorAll(`input[name="${key}"]:checked`)).toHaveLength(1);
  });

  test("shows the current settings as the chosen chips", () => {
    const d = parse(controlsMarkup({ ...settings, equipment: "bw", level: 3, intensity: "push" }, catalog.goals, []));
    expect(chosen(d, "equip")).toBe("bw");
    expect(chosen(d, "level")).toBe("3");
    expect(chosen(d, "intensity")).toBe("push");
    expect(chosen(d, "goal")).toBe(settings.goal);
  });

  test("offers every goal in the catalog, by name", () => {
    const labels = [...doc().querySelectorAll("#goal label")].map((l) => l.textContent?.trim());
    expect(labels).toEqual(catalog.goals.map((g) => g.name));
  });

  test("gives each chip an id, so focus can be put back after a re-render", () => {
    for (const radio of doc().querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
      expect(radio.id, radio.name).toBeTruthy();
    }
  });

  test("keeps the chosen goal's blurb, which the dropdown used to show", () => {
    const blurb = catalog.goals.find((g) => g.id === settings.goal)?.blurb ?? "";
    expect(blurb).not.toBe("");
    expect(doc().querySelector("#goal")?.textContent).toContain(blurb);
  });

  test("is big enough to tap and shows which chip has the keyboard", () => {
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toMatch(/\.chip span\{[^}]*min-height:44px/);
    expect(css).toMatch(/\.chip input:focus-visible \+ span\{/);
    expect(css).toMatch(/\.chip input:checked \+ span\{[^}]*font-weight/);
  });
});

describe("choosing a chip in the running app", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  const names = () => [...root.querySelectorAll(".item .name")].map((n) => n.textContent);

  test("changes the equipment and remaps the program", () => {
    choose(root, "equip", "bw");
    expect(chosen(root, "equip")).toBe("bw");
    expect(names()).not.toContain("Leg press");
  });

  test("changes the goal and loads its program", () => {
    const before = names().join("|");
    choose(root, "goal", "glutes");
    expect(chosen(root, "goal")).toBe("glutes");
    expect(names().join("|")).not.toBe(before);
  });

  test("changes the intensity and moves the target the score is read against", () => {
    choose(root, "intensity", "maintain");
    expect(root.querySelector("#summary")?.textContent).toContain("6 to 10");
  });

  test("reveals the custom range only when custom is chosen", () => {
    expect(root.querySelector("#min")).toBeNull();
    choose(root, "intensity", "custom");
    expect(root.querySelector("#min")).not.toBeNull();
  });

  test("changes the starting level", () => {
    choose(root, "level", "3");
    expect(chosen(root, "level")).toBe("3");
  });

  test("puts focus back on the chosen chip, so arrow keys keep working", () => {
    const radio = root.querySelector<HTMLInputElement>('input[name="equip"][value="db"]');
    radio?.focus();
    radio?.click();
    expect((document.activeElement as HTMLInputElement | null)?.value).toBe("db");
  });
});
