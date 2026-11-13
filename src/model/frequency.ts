import type { Catalog } from "../data/catalog.ts";
import type { Program } from "../types.ts";

/**
 * Which days of the week train each muscle group, as sorted day indices.
 *
 * Volume answers how many sets a muscle gets; this answers how many days it is
 * trained, which is a separate variable and invisible in the bars. A day counts
 * once per group however many exercises on it reach that group, and it counts
 * whether the work is direct or indirect, matching how the volume math decides
 * that a group was reached at all.
 *
 * Every group is counted, major or not. The smaller ones were once left out,
 * and when the bars began listing them each read as trained on no days.
 */
export function trainingDays(program: Program, catalog: Catalog): Record<string, number[]> {
  const days: Record<string, number[]> = {};

  program.forEach((day, dayIndex) => {
    const reached = new Set<string>();
    for (const entry of day) {
      const family = catalog.familyById.get(entry.family);
      if (!family) continue;
      for (const regionId of [...family.primary_regions, ...family.secondary_regions]) {
        const group = catalog.groupById.get(catalog.regionById.get(regionId)?.group ?? "");
        if (group) reached.add(group.id);
      }
    }
    for (const groupId of reached) (days[groupId] ??= []).push(dayIndex);
  });

  return days;
}
