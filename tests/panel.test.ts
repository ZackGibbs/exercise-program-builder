import { describe, expect, test } from "vitest";
import { detailMarkup, gapsMarkup, legendMarkup, summaryMarkup } from "../src/ui/panel.ts";
import { buildFromTemplate } from "../src/model/program.ts";
import { computeVolumes, STATUS_TEXT } from "../src/model/volume.ts";
import { catalog, parse, settings } from "./helpers.ts";
import type { Program } from "../src/types.ts";

const item = (family: string, variation: string, sets: number) => ({ family, variation, sets });
const nothing: Program = [[]];
const emptyVolumes = computeVolumes(nothing, catalog);
const majors = catalog.groups.filter((g) => g.major).length;

describe("the legend", () => {
  test("names every status in words, not only in color", () => {
    const text = parse(legendMarkup()).textContent ?? "";
    for (const status of ["none", "low", "good", "high"] as const) {
      expect(text).toContain(STATUS_TEXT[status]);
    }
  });
});

describe("the summary", () => {
  test("counts major groups inside the target range", () => {
    expect(parse(summaryMarkup(emptyVolumes, catalog, settings)).textContent)
      .toBe(`0 of ${majors} major muscle groups are in your 10 to 20 weekly set range.`);
  });

  test("counts a group that reaches the range", () => {
    const volumes = computeVolumes([[item("curl", "dumbbell-curl", 12)]], catalog);
    expect(parse(summaryMarkup(volumes, catalog, settings)).textContent)
      .toBe(`1 of ${majors} major muscle groups are in your 10 to 20 weekly set range.`);
  });

  test("uses the user's own target numbers", () => {
    const text = parse(summaryMarkup(emptyVolumes, catalog, { ...settings, min: 6, max: 14 })).textContent;
    expect(text).toContain("6 to 14 weekly set range");
  });
});

describe("muscle detail", () => {
  test("explains the map when nothing is selected", () => {
    const text = parse(detailMarkup(null, emptyVolumes, catalog, settings, nothing)).textContent ?? "";
    expect(text).toContain("Select a muscle");
    expect(text).not.toContain("undefined");
  });

  test("reports on the region's parent group, not the region", () => {
    const program: Program = [[item("squat", "goblet-squat", 3)]];
    const volumes = computeVolumes(program, catalog);
    const doc = parse(detailMarkup("vastus_medialis", volumes, catalog, settings, program));
    expect(doc.querySelector("h3")?.textContent).toBe("Quads");
    expect(doc.textContent).toContain("3 weekly sets, below target");
  });

  test("lists what trains it, with the day and whether it is direct", () => {
    const program: Program = [[], [item("squat", "goblet-squat", 3)]];
    const volumes = computeVolumes(program, catalog);
    const quads = parse(detailMarkup("rectus_femoris", volumes, catalog, settings, program));
    expect(quads.textContent).toContain("Goblet squat (day 2)");
    expect(quads.textContent).toContain("3 direct sets");
    const adductors = parse(detailMarkup("adductors", volumes, catalog, settings, program));
    expect(adductors.textContent).toContain("3 sets, counted as 1.5");
  });

  test("says when nothing trains it, and still offers a way to fix that", () => {
    const doc = parse(detailMarkup("soleus", emptyVolumes, catalog, settings, nothing));
    expect(doc.textContent).toContain("Nothing in this program trains it yet.");
    expect(doc.querySelector('[data-action="suggest"]')).not.toBeNull();
  });

  test("offers no suggestion for a group no family trains directly", () => {
    const doc = parse(detailMarkup("serratus", emptyVolumes, catalog, settings, nothing));
    expect(doc.querySelector('[data-action="suggest"]')).toBeNull();
  });

  test("survives a region that is no longer in the data", () => {
    expect(() => detailMarkup("ghost", emptyVolumes, catalog, settings, nothing)).not.toThrow();
  });
});

describe("gaps", () => {
  // The old headline, moved here on 13 November 2026: this card is where the
  // question is literally answered.
  test("heads the gaps with the question they answer, whatever the answer is", () => {
    const question = "Which muscles is your program quietly skipping?";
    const full = [[item("squat", catalog.familyById.get("squat")!.variations[0]!.id, 3)]];
    for (const markup of [
      gapsMarkup(emptyVolumes, catalog, settings, nothing),
      gapsMarkup(computeVolumes(full, catalog), catalog, settings, full),
    ]) {
      expect(parse(markup).querySelector("h2.gaps-q")?.textContent).toBe(question);
    }
  });

  test("say so when the program is empty", () => {
    const doc = parse(gapsMarkup(emptyVolumes, catalog, settings, nothing));
    expect(doc.textContent).toContain("Your program is empty.");
    expect(doc.querySelector('[data-action="suggest"]')).toBeNull();
  });

  test("list major groups below target, each with a one-click fix", () => {
    const program: Program = [[item("curl", "dumbbell-curl", 3)]];
    const doc = parse(gapsMarkup(computeVolumes(program, catalog), catalog, settings, program));
    expect(doc.querySelectorAll(".gap").length).toBeGreaterThan(0);
    expect(doc.querySelectorAll('[data-action="suggest"]').length).toBeGreaterThan(0);
    expect(doc.textContent).not.toContain("Forearms");
  });

  test("state the shortfall in numbers", () => {
    const program: Program = [[item("curl", "dumbbell-curl", 3)]];
    const doc = parse(gapsMarkup(computeVolumes(program, catalog), catalog, settings, program));
    expect(doc.textContent).toContain("of 10 sets");
  });

  test("say the program is covered when every major group reaches the minimum", () => {
    const volumes = computeVolumes(nothing, catalog);
    for (const group of catalog.groups) volumes.byGroup[group.id] = 12;
    const program: Program = [[item("curl", "dumbbell-curl", 3)]];
    const doc = parse(gapsMarkup(volumes, catalog, settings, program));
    expect(doc.textContent).toContain("Every major muscle group reaches at least 10 weekly sets.");
  });

  test("never name a minor group", () => {
    const program = buildFromTemplate(catalog, settings);
    const doc = parse(gapsMarkup(computeVolumes(program, catalog), catalog, settings, program));
    for (const group of catalog.groups.filter((g) => !g.major)) {
      expect(doc.textContent).not.toContain(group.name);
    }
  });
});
