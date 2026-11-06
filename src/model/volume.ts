import type { Catalog } from "../data/catalog.ts";
import type { Program, Settings, Status } from "../types.ts";

export const STATUS_TEXT: Record<Status, string> = {
  none: "Not trained",
  low: "Below target",
  good: "In target range",
  high: "Above target",
};

export interface Contribution {
  familyId: string;
  variationName: string;
  /** The exercise's own set count, as programmed. */
  sets: number;
  /** What this entry actually adds to the group: `sets` when direct, half when not. */
  counted: number;
  /** True when the family trains this group through a primary region. */
  direct: boolean;
  /** Zero-based day index. */
  day: number;
}

export interface VolumeResult {
  /** Weekly sets per group id. Every group is present, at 0 when untrained. */
  byGroup: Record<string, number>;
  /** What trains each group, in program order. Every group is present. */
  contributions: Record<string, Contribution[]>;
}

/** The distinct groups a list of region ids belongs to, in first-seen order. */
function groupsOf(regionIds: string[], catalog: Catalog): string[] {
  const groups: string[] = [];
  for (const regionId of regionIds) {
    const region = catalog.regionById.get(regionId);
    if (!region) continue;
    if (!groups.includes(region.group)) groups.push(region.group);
  }
  return groups;
}

/**
 * Weekly sets per muscle group.
 *
 * A program entry counts one set toward a group when any of its primary regions
 * belongs to that group, and half a set when only its secondary regions do. Each
 * entry counts once per group, never once per region, so the three quad heads in a
 * squat are one contribution to quads and not three.
 */
export function computeVolumes(program: Program, catalog: Catalog): VolumeResult {
  const byGroup: Record<string, number> = {};
  const contributions: Record<string, Contribution[]> = {};
  for (const group of catalog.groups) {
    byGroup[group.id] = 0;
    contributions[group.id] = [];
  }

  program.forEach((day, dayIndex) => {
    for (const entry of day) {
      const family = catalog.familyById.get(entry.family);
      if (!family) continue;
      const variationName =
        catalog.variationById(entry.family, entry.variation)?.name ?? family.id;

      const primary = groupsOf(family.primary_regions, catalog);
      const secondary = groupsOf(family.secondary_regions, catalog).filter(
        (groupId) => !primary.includes(groupId),
      );

      const add = (groupId: string, sets: number, direct: boolean) => {
        if (!(groupId in byGroup)) return;
        byGroup[groupId] = (byGroup[groupId] ?? 0) + sets;
        contributions[groupId]?.push({
          familyId: family.id,
          variationName,
          sets: entry.sets,
          counted: sets,
          direct,
          day: dayIndex,
        });
      };

      for (const groupId of primary) add(groupId, entry.sets, true);
      for (const groupId of secondary) add(groupId, entry.sets * 0.5, false);
    }
  });

  return { byGroup, contributions };
}

/** Where a weekly set count sits against the target range. */
export function statusFor(sets: number, min: number, max: number): Status {
  if (sets === 0) return "none";
  if (sets < min) return "low";
  if (sets <= max) return "good";
  return "high";
}

/** A region shades by its parent group's weekly status. */
export function statusOfRegion(
  regionId: string,
  volumes: VolumeResult,
  catalog: Catalog,
  settings: Settings,
): Status {
  const region = catalog.regionById.get(regionId);
  if (!region) return "none";
  return statusFor(volumes.byGroup[region.group] ?? 0, settings.min, settings.max);
}

/** Whole sets print plainly, halves to one decimal. */
export function formatSets(sets: number): string {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1);
}
