import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { decodeShare, encodeShare } from "../src/state/share.ts";
import { buildFromTemplate } from "../src/model/program.ts";
import { DEFAULT_SETTINGS, loadState, STATE_VERSION, STORAGE_KEY } from "../src/state/store.ts";
import { catalog } from "./helpers.ts";
import type { AppState } from "../src/types.ts";

const state = (over: Partial<AppState> = {}): AppState => ({
  version: STATE_VERSION,
  ...DEFAULT_SETTINGS,
  program: buildFromTemplate(catalog, DEFAULT_SETTINGS),
  ...over,
});

describe("encoding a program into the url", () => {
  test("round-trips a whole program unchanged", () => {
    const before = state();
    expect(decodeShare(encodeShare(before), catalog)).toEqual(before);
  });

  test("round-trips settings that are not the defaults", () => {
    const before = state({
      days: 2,
      equipment: "speediance",
      level: 3,
      figure: "female",
      intensity: "custom",
      min: 7,
      max: 23,
      program: [[{ family: "squat", variation: "goblet-squat", sets: 4 }], []],
    });
    expect(decodeShare(encodeShare(before), catalog)).toEqual(before);
  });

  test("is plain readable names, so a shared link hides nothing", () => {
    const hash = encodeShare(state({
      days: 1,
      program: [[{ family: "squat", variation: "goblet-squat", sets: 4 }]],
    }));
    expect(hash).toContain("squat");
    expect(hash).toContain("goblet-squat");
    expect(hash).not.toMatch(/[A-Za-z0-9+/]{40,}={0,2}/);
  });

  test("carries nothing but the fields the state object has", () => {
    const keys = encodeShare(state())
      .split("&")
      .map((part) => part.split("=")[0]);
    expect(keys.sort()).toEqual(["d", "e", "f", "g", "i", "l", "p", "t", "v"]);
  });
});

describe("reading a url someone sent you", () => {
  test("refuses a hash from a different state version", () => {
    const hash = encodeShare(state()).replace(`v=${STATE_VERSION}`, "v=99");
    expect(decodeShare(hash, catalog)).toBeNull();
  });

  test("refuses nonsense rather than half loading it", () => {
    expect(decodeShare("", catalog)).toBeNull();
    expect(decodeShare("not-a-program", catalog)).toBeNull();
    expect(decodeShare("v=4&d=9&e=full", catalog)).toBeNull();
  });

  test("drops an exercise that is no longer in the data, keeping the rest", () => {
    const hash = encodeShare(state({
      days: 1,
      program: [[
        { family: "squat", variation: "goblet-squat", sets: 3 },
        { family: "squat", variation: "goblet-squat", sets: 3 },
      ]],
    })).replace("squat:goblet-squat:3,", "squat:deleted-exercise:3,");
    const loaded = decodeShare(hash, catalog);
    expect(loaded?.program[0]).toHaveLength(1);
  });

  test("refuses a day count that does not match the days it carries", () => {
    const hash = encodeShare(state({ days: 1, program: [[]] })).replace("d=1", "d=3");
    expect(decodeShare(hash, catalog)).toBeNull();
  });
});

describe("the share control in the builder", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    location.hash = "";
    root = document.createElement("div");
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
    location.hash = "";
  });

  test("offers a way to get a link", () => {
    mount(root);
    expect(root.querySelector('[data-action="share"]')).not.toBeNull();
  });

  test("opens the program a link carries, in preference to what was stored", () => {
    const shared = state({
      days: 1,
      program: [[{ family: "squat", variation: "goblet-squat", sets: 5 }]],
    });
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state()));
    location.hash = `#${encodeShare(shared)}`;
    mount(root);
    expect(root.querySelectorAll(".item")).toHaveLength(1);
  });

  test("keeps the shared program after the link is gone, so a reload still works", () => {
    const shared = state({
      days: 1,
      program: [[{ family: "squat", variation: "goblet-squat", sets: 5 }]],
    });
    location.hash = `#${encodeShare(shared)}`;
    mount(root);
    expect(loadState(catalog)?.program[0]?.[0]?.sets).toBe(5);
  });

  /**
   * Found in a browser, not by these tests: changing only the hash is a
   * same-document navigation, so nothing reloads. Someone pasting a link they
   * were sent into a tab that already has the builder open saw their own
   * program sit there unchanged, with the link in the address bar.
   */
  test("opens a link pasted into a tab that already has the builder open", () => {
    mount(root);
    const shared = state({
      days: 1,
      program: [[{ family: "squat", variation: "goblet-squat", sets: 5 }]],
    });
    location.hash = `#${encodeShare(shared)}`;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(root.querySelectorAll(".item")).toHaveLength(1);
    expect(location.hash).toBe("");
  });

  test("ignores a hash that carries no program, leaving the week alone", () => {
    mount(root);
    const before = root.querySelectorAll(".item").length;
    location.hash = "#somewhere";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(root.querySelectorAll(".item")).toHaveLength(before);
  });

  test("clears the link from the address bar, so editing cannot drift from it", () => {
    location.hash = `#${encodeShare(state({ days: 1, program: [[]] }))}`;
    mount(root);
    expect(location.hash).toBe("");
  });
});
