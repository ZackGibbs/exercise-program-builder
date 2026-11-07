import type { Catalog } from "../data/catalog.ts";
import type { DayCount, Family, Program, ProgramItem, Settings } from "../types.ts";
import { EQUIPMENT_NAMES, pickVariation } from "./ladder.ts";
import type { VolumeResult } from "./volume.ts";

export const DEFAULT_SETS = 3;
export const MIN_SETS = 1;
export const MAX_SETS = 8;

/** How many gaps the panel offers to fix at once. */
const MAX_GAPS = 5;
/** How many alternatives a suggestion offers. */
const MAX_SUGGESTIONS = 2;

export function emptyProgram(days: DayCount): Program {
  return Array.from({ length: days }, () => []);
}

/**
 * The starter program for this day count, with every family set to the rung the
 * level and equipment pick. Families the equipment cannot reach are left out.
 */
export function buildFromTemplate(catalog: Catalog, settings: Settings): Program {
  const template = catalog.templates[String(settings.days)];
  if (!template) return emptyProgram(settings.days);
  return materialise(template, catalog, settings);
}

/**
 * The program for the chosen goal. A goal with no programs of its own, and a goal
 * id we do not ship, both fall back to the balanced starter template, so the
 * builder always has a week to show.
 */
export function buildFromGoal(catalog: Catalog, settings: Settings): Program {
  const days = catalog.goalById.get(settings.goal)?.programs[String(settings.days)];
  if (!days) return buildFromTemplate(catalog, settings);
  return materialise(days, catalog, settings);
}

/** Turn `[family_id, sets]` days into real entries, dropping what the equipment misses. */
function materialise(
  days: Array<Array<[string, number]>>,
  catalog: Catalog,
  settings: Settings,
): Program {
  return days.map((day) =>
    day.flatMap(([familyId, sets]): ProgramItem[] => {
      const family = catalog.familyById.get(familyId);
      if (!family) return [];
      const variation = pickVariation(family, settings.equipment, settings.level);
      if (!variation) return [];
      return [{ family: familyId, variation: variation.id, sets }];
    }),
  );
}

/** The day carrying the fewest exercises, earliest on a tie. */
export function fewestDay(program: Program): number {
  let best = 0;
  program.forEach((day, index) => {
    if (day.length < (program[best]?.length ?? 0)) best = index;
  });
  return best;
}

export function addExercise(
  program: Program,
  day: number,
  familyId: string,
  catalog: Catalog,
  settings: Settings,
): Program {
  const family = catalog.familyById.get(familyId);
  if (!family || !program[day]) return program;
  const variation = pickVariation(family, settings.equipment, settings.level);
  if (!variation) return program;
  const entry: ProgramItem = { family: familyId, variation: variation.id, sets: DEFAULT_SETS };
  return program.map((entries, index) => (index === day ? [...entries, entry] : entries));
}

export function removeExercise(program: Program, day: number, index: number): Program {
  if (!program[day]?.[index]) return program;
  return program.map((entries, d) =>
    d === day ? entries.filter((_, i) => i !== index) : entries,
  );
}

export function changeSets(
  program: Program,
  day: number,
  index: number,
  delta: number,
): Program {
  const entry = program[day]?.[index];
  if (!entry) return program;
  const sets = Math.max(MIN_SETS, Math.min(MAX_SETS, entry.sets + delta));
  return program.map((entries, d) =>
    d === day ? entries.map((e, i) => (i === index ? { ...e, sets } : e)) : entries,
  );
}

/**
 * Up to two families that train this group directly and that the equipment can
 * reach, offering ones the program does not already use first.
 */
export function suggestFor(
  groupId: string,
  program: Program,
  catalog: Catalog,
  settings: Settings,
): Family[] {
  const used = new Set(program.flat().map((entry) => entry.family));
  const candidates = catalog.families.filter(
    (family) =>
      family.primary_regions.some(
        (regionId) => catalog.regionById.get(regionId)?.group === groupId,
      ) && pickVariation(family, settings.equipment, settings.level) !== null,
  );
  return [
    ...candidates.filter((family) => !used.has(family.id)),
    ...candidates.filter((family) => used.has(family.id)),
  ].slice(0, MAX_SUGGESTIONS);
}

/** Major groups below the weekly minimum, furthest behind first. Minor groups never appear. */
export function gapsFor(
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): string[] {
  return catalog.groups
    .filter((group) => group.major && (volumes.byGroup[group.id] ?? 0) < settings.min)
    .sort((a, b) => (volumes.byGroup[a.id] ?? 0) - (volumes.byGroup[b.id] ?? 0))
    .slice(0, MAX_GAPS)
    .map((group) => group.id);
}

export function programText(
  program: Program,
  catalog: Catalog,
  settings: Settings,
): string {
  const lines = [
    `${settings.days}-day strength program (${EQUIPMENT_NAMES[settings.equipment]})`,
    "",
  ];
  program.forEach((day, index) => {
    lines.push(`Day ${index + 1}`);
    for (const entry of day) {
      const family = catalog.familyById.get(entry.family);
      if (!family) continue;
      const name = catalog.variationById(entry.family, entry.variation)?.name ?? family.id;
      lines.push(`${name}: ${entry.sets} sets of ${family.reps}`);
    }
    lines.push("");
  });
  lines.push(
    "Progression: when you hit the top of the rep range on every set, add a little weight or move to the harder variation.",
  );
  return lines.join("\n");
}
