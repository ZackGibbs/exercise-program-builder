import { describe, expect, test } from "vitest";
import { trainingDays } from "../src/model/frequency.ts";
import { frequencyMarkup } from "../src/ui/frequency.ts";
import { catalog, parse } from "./helpers.ts";
import type { Program } from "../src/types.ts";

const item = (family: string, variation: string, sets = 3) => ({ family, variation, sets });
const oneSquatDay: Program = [[item("squat", "leg-press")]];

describe("counting the days a muscle is trained", () => {
  test("counts a day once however many exercises on it hit the group", () => {
    const program: Program = [
      [item("squat", "leg-press"), item("lunge", "walking-lunge")],
    ];
    expect(trainingDays(program, catalog).quads).toEqual([0]);
  });

  test("counts a day the group is only worked indirectly", () => {
    const program: Program = [[item("hpush", "push-up")]];
    expect(trainingDays(program, catalog).triceps).toEqual([0]);
  });

  test("reports the days in order", () => {
    const program: Program = [
      [item("squat", "leg-press")],
      [],
      [item("lunge", "walking-lunge")],
    ];
    expect(trainingDays(program, catalog).quads).toEqual([0, 2]);
  });

  test("leaves out minor groups, which never trigger a gap either", () => {
    const program: Program = [[item("carry", "farmer-carry")]];
    const reported = trainingDays(program, catalog);
    expect(Object.keys(reported)).not.toContain("forearms");
    expect(reported.upperback).toEqual([0]);
  });

  test("ignores entries naming a family the catalog no longer has", () => {
    const program: Program = [[item("no-such-family", "whatever")]];
    expect(trainingDays(program, catalog)).toEqual({});
  });
});

describe("the frequency grid", () => {
  test("says what to do instead of drawing an empty table", () => {
    const markup = parse(frequencyMarkup([[], [], []], catalog));
    expect(markup.querySelector("table")).toBeNull();
    expect(markup.textContent).toContain("Add exercises");
  });

  test("does not throw on a program of exercises the catalog lost", () => {
    const program: Program = [[item("no-such-family", "whatever")]];
    expect(() => frequencyMarkup(program, catalog)).not.toThrow();
    expect(parse(frequencyMarkup(program, catalog)).querySelector("table")).toBeNull();
  });

  test("states each row's day count in words, not only as a filled cell", () => {
    expect(parse(frequencyMarkup(oneSquatDay, catalog)).textContent).toContain("1 day");
  });

  test("gives a column per day", () => {
    const program: Program = [[item("squat", "leg-press")], [], []];
    const markup = parse(frequencyMarkup(program, catalog));
    expect(markup.querySelectorAll("th[scope='col'].d")).toHaveLength(3);
  });

  test("carries headers both ways, so the grid reads in a screen reader", () => {
    const markup = parse(frequencyMarkup(oneSquatDay, catalog));
    expect(markup.querySelector("th[scope='col']")).not.toBeNull();
    expect(markup.querySelector("th[scope='row']")).not.toBeNull();
  });

  test("marks a trained cell in text as well as in fill", () => {
    const markup = parse(frequencyMarkup(oneSquatDay, catalog));
    const cell = markup.querySelector("td.on");
    expect(cell).not.toBeNull();
    expect(cell?.textContent?.trim()).not.toBe("");
  });

  test("shows a row only for the groups the program trains", () => {
    const markup = parse(frequencyMarkup(oneSquatDay, catalog));
    const rows = [...markup.querySelectorAll("th[scope='row']")].map((th) => th.textContent);
    expect(rows).toContain("Quads");
    expect(rows).not.toContain("Chest");
  });
});
