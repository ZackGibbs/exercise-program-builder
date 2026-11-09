import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { buildFromTemplate } from "../src/model/program.ts";
import { computeVolumes, statusFor } from "../src/model/volume.ts";
import { trainingDays } from "../src/model/frequency.ts";
import { resetFlags } from "../src/config/flags.ts";
import { mount } from "../src/main.ts";
import { catalog, settings } from "./helpers.ts";
import type { DayCount, Program } from "../src/types.ts";

/**
 * The starter templates, rebuilt on 9 November 2026 to put as many major muscle
 * groups as possible inside the default 10 to 20 weekly set range. They were
 * found by a search over the app's own counting rule, then held to what a real
 * session needs: a lower body lift, a push and a pull every day, and a session
 * someone can finish.
 *
 * What these numbers are not: evidence that the programs produce better
 * results. They are the best coverage the counting rule allows at each day
 * count, which is the thing the page scores.
 */
const majors = catalog.groups.filter((g) => g.major);
const build = (days: DayCount): Program => buildFromTemplate(catalog, { ...settings, days });
const inRange = (program: Program): number => {
  const volumes = computeVolumes(program, catalog);
  return majors.filter(
    (g) => statusFor(volumes.byGroup[g.id] ?? 0, settings.min, settings.max) === "good",
  ).length;
};

const LOWER = ["squat", "hinge", "lunge", "hipthrust"];
const PUSH = ["hpush", "incline", "vpush", "dip"];
const PULL = ["vpull", "hpull"];
const DAY_COUNTS: DayCount[] = [1, 2, 3, 4, 5];

describe("how many major groups each starter week puts in range", () => {
  test("three days, the landing default, reaches 12 of 13", () => {
    expect(inRange(build(3))).toBe(12);
  });

  test("four days reaches all 13", () => {
    expect(inRange(build(4))).toBe(13);
  });

  test("five days reaches all 13", () => {
    expect(inRange(build(5))).toBe(13);
  });

  test("two days reaches 9, which is what two sessions can carry", () => {
    expect(inRange(build(2))).toBe(9);
  });

  test("one day trains every major group, though one session cannot reach the range", () => {
    const volumes = computeVolumes(build(1), catalog);
    for (const group of majors) {
      expect(volumes.byGroup[group.id] ?? 0, group.name).toBeGreaterThan(0);
    }
  });

  test.each([2, 3, 4, 5] as DayCount[])("%i days pushes no group above the range", (days) => {
    const volumes = computeVolumes(build(days), catalog);
    for (const group of majors) {
      expect(volumes.byGroup[group.id] ?? 0, group.name).toBeLessThanOrEqual(settings.max);
    }
  });
});

describe("every starter session is one a person can actually do", () => {
  test.each(DAY_COUNTS)("%i days: each session holds a lower body lift, a push and a pull", (days) => {
    for (const day of build(days)) {
      const families = day.map((e) => e.family);
      expect(families.some((f) => LOWER.includes(f)), "lower").toBe(true);
      expect(families.some((f) => PUSH.includes(f)), "push").toBe(true);
      expect(families.some((f) => PULL.includes(f)), "pull").toBe(true);
    }
  });

  test.each(DAY_COUNTS)("%i days: no session runs past 25 sets or 8 exercises", (days) => {
    for (const day of build(days)) {
      expect(day.reduce((n, e) => n + e.sets, 0)).toBeLessThanOrEqual(25);
      expect(day.length).toBeLessThanOrEqual(8);
    }
  });

  test.each(DAY_COUNTS)("%i days: no exercise appears twice in one session", (days) => {
    for (const day of build(days)) {
      const families = day.map((e) => e.family);
      expect(new Set(families).size).toBe(families.length);
    }
  });

  test.each([3, 4, 5] as DayCount[])("%i days: every group in range is trained on two days or more", (days) => {
    const program = build(days);
    const volumes = computeVolumes(program, catalog);
    const frequency = trainingDays(program, catalog);
    for (const group of majors) {
      const sets = volumes.byGroup[group.id] ?? 0;
      if (statusFor(sets, settings.min, settings.max) !== "good") continue;
      expect(frequency[group.id]?.length ?? 0, group.name).toBeGreaterThanOrEqual(2);
    }
  });

  test("the week still squats and still hinges, which the raw search dropped", () => {
    for (const days of [2, 3, 4, 5] as DayCount[]) {
      const families = build(days).flat().map((e) => e.family);
      expect(families, `${days} days`).toContain("squat");
      expect(families, `${days} days`).toContain("hinge");
    }
  });
});

describe("the landing page", () => {
  let root: HTMLElement;

  beforeEach(() => {
    localStorage.clear();
    resetFlags();
    root = document.createElement("div");
    document.body.appendChild(root);
    mount(root);
  });

  afterEach(() => root.remove());

  test("opens on the three day week, scoring 12 of 13", () => {
    expect(root.querySelector('[data-action="days"][aria-pressed="true"]')?.textContent).toBe("3");
    expect(root.querySelector("#summary .num")?.textContent).toBe("12");
  });
});
