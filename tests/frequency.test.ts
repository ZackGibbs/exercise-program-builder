import { describe, expect, test } from "vitest";
import { trainingDays } from "../src/model/frequency.ts";
import { catalog } from "./helpers.ts";
import type { Program } from "../src/types.ts";

const item = (family: string, variation: string, sets = 3) => ({ family, variation, sets });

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
