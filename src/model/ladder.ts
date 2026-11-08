import type { Catalog } from "../data/catalog.ts";
import type {
  EquipmentChoice,
  EquipmentCode,
  Family,
  Level,
  Program,
  Settings,
  Variation,
} from "../types.ts";

/** Which equipment codes each setting makes available. Carried over from the prototype. */
export const EQUIPMENT_SETS: Record<EquipmentChoice, EquipmentCode[]> = {
  full: ["bw", "band", "db", "bb", "machine", "cable"],
  db: ["bw", "band", "db"],
  bw: ["bw", "band"],
  speediance: ["bw", "band", "cable"],
};

export const EQUIPMENT_NAMES: Record<EquipmentChoice, string> = {
  full: "full gym",
  db: "dumbbells and bands",
  bw: "bodyweight and bands",
  speediance: "cable gym or Speediance",
};

/** The family's variations that the equipment allows, still easiest to hardest. */
export function availableVariations(family: Family, equipment: EquipmentChoice): Variation[] {
  const allowed = EQUIPMENT_SETS[equipment];
  return family.variations.filter((v) => allowed.includes(v.equipment));
}

/** The rung a starting level lands on, spread over the available rungs. */
export function pickVariation(
  family: Family,
  equipment: EquipmentChoice,
  level: Level,
): Variation | null {
  const rungs = availableVariations(family, equipment);
  if (rungs.length === 0) return null;
  const index = Math.min(rungs.length - 1, Math.round(((rungs.length - 1) * (level - 1)) / 2));
  return rungs[index] ?? null;
}

/**
 * The rung someone should start on: their own answer to this family's placement
 * question when they gave one, otherwise the level dropdown as before.
 *
 * An answer naming a rung this equipment cannot reach is moved to the nearest
 * rung it can, and an answer naming data that is no longer there is ignored
 * rather than costing a program. Both make answering safe to leave in place
 * while the catalog and the equipment setting change around it.
 */
export function placeVariation(family: Family, settings: Settings): Variation | null {
  const chosen = settings.placement?.[family.id];
  if (chosen && family.variations.some((v) => v.id === chosen)) {
    const reachable = remapVariation(family, settings.equipment, chosen);
    if (reachable !== null) {
      return family.variations.find((v) => v.id === reachable) ?? null;
    }
    return null;
  }
  return pickVariation(family, settings.equipment, settings.level);
}

/** Whether Easier (dir -1) or Harder (dir 1) has anywhere to go. */
export function canStep(
  family: Family,
  equipment: EquipmentChoice,
  variationId: string,
  dir: -1 | 1,
): boolean {
  const rungs = availableVariations(family, equipment);
  const at = rungs.findIndex((v) => v.id === variationId);
  if (at < 0) return false;
  const next = at + dir;
  return next >= 0 && next < rungs.length;
}

/** One rung easier or harder. Stops at both ends rather than wrapping. */
export function stepVariation(
  family: Family,
  equipment: EquipmentChoice,
  variationId: string,
  dir: -1 | 1,
): string {
  const rungs = availableVariations(family, equipment);
  const easiest = rungs[0];
  if (!easiest) return variationId;
  const at = rungs.findIndex((v) => v.id === variationId);
  if (at < 0) return easiest.id;
  return (rungs[at + dir] ?? rungs[at] ?? easiest).id;
}

/**
 * The nearest available rung to the one given, measured on the family's full ladder.
 * A tie goes to the easier rung. Null when the equipment reaches none of them.
 */
export function remapVariation(
  family: Family,
  equipment: EquipmentChoice,
  variationId: string,
): string | null {
  const rungs = availableVariations(family, equipment);
  const easiest = rungs[0];
  if (!easiest) return null;
  if (rungs.some((v) => v.id === variationId)) return variationId;

  const ladder = family.variations;
  const from = ladder.findIndex((v) => v.id === variationId);
  if (from < 0) return easiest.id;

  let best = easiest;
  let bestDistance = Infinity;
  for (const rung of rungs) {
    const distance = Math.abs(ladder.findIndex((v) => v.id === rung.id) - from);
    if (distance < bestDistance) {
      best = rung;
      bestDistance = distance;
    }
  }
  return best.id;
}

/**
 * Move every entry of one family onto the rung that family is now placed at.
 *
 * Only that family is touched: answering one placement question must not
 * reshuffle the rest of someone's week. An entry whose family has no reachable
 * rung is left exactly as it was rather than dropped, because the user asked a
 * question about placement, not to lose an exercise.
 */
export function remapPlacement(
  program: Program,
  catalog: Catalog,
  settings: Settings,
  familyId: string,
): Program {
  const family = catalog.familyById.get(familyId);
  if (!family) return program;
  const placed = placeVariation(family, settings);
  if (!placed) return program;
  return program.map((day) =>
    day.map((item) => (item.family === familyId ? { ...item, variation: placed.id } : item)),
  );
}

/**
 * Move every entry to a rung the equipment reaches, dropping the ones it cannot
 * reach at all. Days are preserved, including empty ones. Returns a new program.
 */
export function remapProgram(
  program: Program,
  catalog: Catalog,
  equipment: EquipmentChoice,
): Program {
  return program.map((day) =>
    day.flatMap((item) => {
      const family = catalog.familyById.get(item.family);
      if (!family) return [];
      const variation = remapVariation(family, equipment, item.variation);
      if (variation === null) return [];
      return [{ ...item, variation }];
    }),
  );
}
