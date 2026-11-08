import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog } from "./helpers.ts";

/**
 * SPEC.md says the map outlines what an exercise trains when it is "hovered or
 * focused", and CLAUDE.md sets a keyboard-operable floor. Only the pointer was
 * wired, so a keyboard user tabbing through a day column got no outline at all.
 */
describe("outlining the map from the keyboard", () => {
  let root: HTMLElement;

  const outlined = () =>
    [...root.querySelectorAll(".hl-p")].map((el) => el.getAttribute("data-region"));

  const rowAt = (index: number) => [...root.querySelectorAll(".item")][index] as HTMLElement;
  const controlIn = (row: HTMLElement) => row.querySelector<HTMLElement>("button")!;

  /** jsdom fires no focus events for .focus() on a detached-ish tree, so send them. */
  const focus = (el: HTMLElement, from: HTMLElement | null = null) => {
    el.focus();
    el.dispatchEvent(new FocusEvent("focusin", { bubbles: true, relatedTarget: from }));
  };

  const blurOut = (el: HTMLElement, to: HTMLElement | null) => {
    el.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: to }));
  };

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  test("focusing a control inside a row outlines what that exercise trains", () => {
    const row = rowAt(0);
    const family = catalog.familyById.get(row.getAttribute("data-f") ?? "");
    focus(controlIn(row));
    expect(outlined().length).toBeGreaterThan(0);
    for (const regionId of outlined()) {
      expect(family?.primary_regions).toContain(regionId);
    }
  });

  test("tabbing on to another exercise moves the outline with it", () => {
    const first = rowAt(0);
    const second = rowAt(1);
    const secondFamily = catalog.familyById.get(second.getAttribute("data-f") ?? "");
    focus(controlIn(first));
    focus(controlIn(second), controlIn(first));
    expect(outlined().length).toBeGreaterThan(0);
    for (const regionId of outlined()) {
      expect(secondFamily?.primary_regions).toContain(regionId);
    }
  });

  test("keeps the outline while focus moves between controls in one row", () => {
    const row = rowAt(0);
    const buttons = [...row.querySelectorAll("button")] as HTMLElement[];
    focus(buttons[0]!);
    const before = outlined();
    expect(before.length).toBeGreaterThan(0);
    blurOut(buttons[0]!, buttons[1]!);
    focus(buttons[1]!, buttons[0]!);
    expect(outlined()).toEqual(before);
  });

  test("drops the outline when focus leaves the day columns entirely", () => {
    const row = rowAt(0);
    const away = root.querySelector<HTMLElement>("#equip")!;
    focus(controlIn(row));
    expect(outlined().length).toBeGreaterThan(0);
    blurOut(controlIn(row), away);
    expect(outlined()).toEqual([]);
  });
});
