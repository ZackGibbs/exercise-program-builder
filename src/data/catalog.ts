import equipmentJson from "../../data/equipment.json";
import musclesJson from "../../data/muscles.json";
import exercisesJson from "../../data/exercises.json";
import goalsJson from "../../data/goals.json";
import placementJson from "../../data/placement.json";
import templatesJson from "../../data/templates.json";
import type {
  Affiliate,
  Equipment,
  EquipmentCode,
  Family,
  Goal,
  Group,
  Link,
  PlacementAnswer,
  PlacementQuestion,
  Region,
  Variation,
  View,
} from "../types.ts";

/** Thrown when the data files are internally inconsistent. */
export class CatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogError";
  }
}

export interface Catalog {
  groups: Group[];
  groupById: Map<string, Group>;
  regions: Region[];
  regionById: Map<string, Region>;
  families: Family[];
  familyById: Map<string, Family>;
  /** Distinct `Family.group` values, in the order they first appear in the data. */
  patternGroups: string[];
  templates: Record<string, Array<Array<[string, number]>>>;
  goals: Goal[];
  goalById: Map<string, Goal>;
  equipment: Equipment[];
  equipmentById: Map<string, Equipment>;
  /** SPEC.md's placement questions, one per core lift. */
  placementQuestions: PlacementQuestion[];
  groupOfRegion(regionId: string): Group;
  regionsOfGroup(groupId: string): Region[];
  variationById(familyId: string, variationId: string): Variation | undefined;
}

const EQUIPMENT_CODES: readonly string[] = ["bw", "band", "db", "bb", "machine", "cable"];
const VIEWS: readonly string[] = ["front", "back"];

function asRecord(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new CatalogError(`${what} must be an object`);
  }
  return value as Record<string, unknown>;
}

function asArray(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw new CatalogError(`${what} must be an array`);
  return value;
}

function asString(value: unknown, what: string): string {
  if (typeof value !== "string") throw new CatalogError(`${what} must be a string`);
  return value;
}

function asStringArray(value: unknown, what: string): string[] {
  return asArray(value, what).map((v, i) => asString(v, `${what}[${i}]`));
}

function asBoolean(value: unknown, what: string): boolean {
  if (typeof value !== "boolean") throw new CatalogError(`${what} must be a boolean`);
  return value;
}

function asNumber(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new CatalogError(`${what} must be a number`);
  }
  return value;
}

function parseGroup(raw: unknown, what: string): Group {
  const o = asRecord(raw, what);
  return {
    id: asString(o.id, `${what}.id`),
    name: asString(o.name, `${what}.name`),
    major: asBoolean(o.major, `${what}.major`),
  };
}

function parseRegion(raw: unknown, what: string): Region {
  const o = asRecord(raw, what);
  const views = asStringArray(o.views, `${what}.views`).map((v) => {
    if (!VIEWS.includes(v)) throw new CatalogError(`${what}.views has unknown view "${v}"`);
    return v as View;
  });
  return {
    id: asString(o.id, `${what}.id`),
    name: asString(o.name, `${what}.name`),
    group: asString(o.group, `${what}.group`),
    views,
  };
}

/** Links we ship must be https with a real host: an href is a live control. */
function asHttpsUrl(value: unknown, what: string): string {
  const url = asString(value, what);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new CatalogError(`${what} must be an https url, got "${url}"`);
  }
  if (parsed.protocol !== "https:" || parsed.host === "") {
    throw new CatalogError(`${what} must be an https url with a host, got "${url}"`);
  }
  return url;
}

function parseLink(raw: unknown, what: string): Link {
  const o = asRecord(raw, what);
  const type = asString(o.type, `${what}.type`);
  if (type !== "video" && type !== "article") {
    throw new CatalogError(`${what}.type must be "video" or "article"`);
  }
  // Every link is fetched and dated before it ships, so an undated one is bad
  // data, not a link to render without its label.
  const verified_on = asString(o.verified_on, `${what}.verified_on`);
  if (verified_on === "") {
    throw new CatalogError(`${what}.verified_on must say when the link was checked`);
  }
  return {
    title: asString(o.title, `${what}.title`),
    url: asHttpsUrl(o.url, `${what}.url`),
    source: asString(o.source, `${what}.source`),
    type,
    verified_on,
  };
}

function parseVariation(raw: unknown, what: string): Variation {
  const o = asRecord(raw, what);
  const equipment = asString(o.equipment, `${what}.equipment`);
  if (!EQUIPMENT_CODES.includes(equipment)) {
    throw new CatalogError(`${what}.equipment has unknown code "${equipment}"`);
  }
  return {
    id: asString(o.id, `${what}.id`),
    name: asString(o.name, `${what}.name`),
    equipment: equipment as EquipmentCode,
    links: asArray(o.links, `${what}.links`).map((l, i) => parseLink(l, `${what}.links[${i}]`)),
  };
}

function parseAnswer(raw: unknown, what: string): PlacementAnswer {
  const o = asRecord(raw, what);
  return {
    label: asString(o.label, `${what}.label`),
    variation: asString(o.variation, `${what}.variation`),
  };
}

function parseQuestion(raw: unknown, what: string): PlacementQuestion {
  const o = asRecord(raw, what);
  return {
    family: asString(o.family, `${what}.family`),
    ask: asString(o.ask, `${what}.ask`),
    answers: asArray(o.answers, `${what}.answers`).map((a, i) =>
      parseAnswer(a, `${what}.answers[${i}]`),
    ),
  };
}

function parseFamily(raw: unknown, what: string): Family {
  const o = asRecord(raw, what);
  return {
    id: asString(o.id, `${what}.id`),
    group: asString(o.group, `${what}.group`),
    reps: asString(o.reps, `${what}.reps`),
    primary_regions: asStringArray(o.primary_regions, `${what}.primary_regions`),
    secondary_regions: asStringArray(o.secondary_regions, `${what}.secondary_regions`),
    citations: asStringArray(o.citations, `${what}.citations`),
    mapping_status: asString(o.mapping_status, `${what}.mapping_status`),
    core_lift:
      o.core_lift === undefined ? false : asBoolean(o.core_lift, `${what}.core_lift`),
    links:
      o.links === undefined
        ? []
        : asArray(o.links, `${what}.links`).map((l, i) => parseLink(l, `${what}.links[${i}]`)),
    variations: asArray(o.variations, `${what}.variations`).map((v, i) =>
      parseVariation(v, `${what}.variations[${i}]`),
    ),
  };
}

/** `{ "3": [day, day, day] }`, each day a list of `[family_id, sets]` pairs. */
function parseDayPrograms(
  raw: unknown,
  what: string,
): Record<string, Array<Array<[string, number]>>> {
  const o = asRecord(raw, what);
  const out: Record<string, Array<Array<[string, number]>>> = {};
  for (const [dayCount, rawDays] of Object.entries(o)) {
    out[dayCount] = asArray(rawDays, `${what}["${dayCount}"]`).map((rawDay, d) => {
      const where = `${what}["${dayCount}"][${d}]`;
      return asArray(rawDay, where).map((rawEntry, i) => {
        const pair = asArray(rawEntry, `${where}[${i}]`);
        if (pair.length !== 2) {
          throw new CatalogError(`${where}[${i}] must be a [family, sets] pair`);
        }
        return [
          asString(pair[0], `${where}[${i}][0]`),
          asNumber(pair[1], `${where}[${i}][1]`),
        ] as [string, number];
      });
    });
  }
  return out;
}

function parseTemplates(raw: unknown): Record<string, Array<Array<[string, number]>>> {
  return parseDayPrograms(asRecord(raw, "templates file").templates, "templates");
}

function parseGoal(raw: unknown, what: string): Goal {
  const o = asRecord(raw, what);
  return {
    id: asString(o.id, `${what}.id`),
    name: asString(o.name, `${what}.name`),
    blurb: asString(o.blurb, `${what}.blurb`),
    citations: asStringArray(o.citations, `${what}.citations`),
    status: asString(o.status, `${what}.status`),
    programs: parseDayPrograms(o.programs, `${what}.programs`),
  };
}

function parseAffiliate(raw: unknown, what: string): Affiliate | null {
  if (raw === null || raw === undefined) return null;
  const o = asRecord(raw, what);
  return {
    url: asHttpsUrl(o.url, `${what}.url`),
    merchant: asString(o.merchant, `${what}.merchant`),
  };
}

function parseEquipment(raw: unknown, what: string): Equipment {
  const o = asRecord(raw, what);
  const id = asString(o.id, `${what}.id`);
  if (!EQUIPMENT_CODES.includes(id)) {
    throw new CatalogError(`${what}.id has unknown equipment code "${id}"`);
  }
  return {
    id: id as EquipmentCode,
    name: asString(o.name, `${what}.name`),
    affiliate: parseAffiliate(o.affiliate, `${what}.affiliate`),
  };
}

function requireUnique(ids: string[], what: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new CatalogError(`duplicate ${what} id "${id}"`);
    seen.add(id);
  }
}

export function buildCatalog(raw: {
  muscles: unknown;
  exercises: unknown;
  templates: unknown;
  goals?: unknown;
  equipment?: unknown;
  placement?: unknown;
}): Catalog {
  const muscles = asRecord(raw.muscles, "muscles file");
  const groups = asArray(muscles.groups, "muscles.groups").map((g, i) =>
    parseGroup(g, `muscles.groups[${i}]`),
  );
  requireUnique(groups.map((g) => g.id), "group");
  const groupById = new Map(groups.map((g) => [g.id, g]));

  const regions = asArray(muscles.regions, "muscles.regions").map((r, i) =>
    parseRegion(r, `muscles.regions[${i}]`),
  );
  requireUnique(regions.map((r) => r.id), "region");
  const regionById = new Map(regions.map((r) => [r.id, r]));

  for (const region of regions) {
    if (!groupById.has(region.group)) {
      throw new CatalogError(`region "${region.id}" names unknown group "${region.group}"`);
    }
  }

  const exercises = asRecord(raw.exercises, "exercises file");
  const families = asArray(exercises.families, "exercises.families").map((f, i) =>
    parseFamily(f, `exercises.families[${i}]`),
  );
  requireUnique(families.map((f) => f.id), "family");
  const familyById = new Map(families.map((f) => [f.id, f]));

  for (const family of families) {
    requireUnique(family.variations.map((v) => v.id), `variation in family "${family.id}"`);
    for (const regionId of [...family.primary_regions, ...family.secondary_regions]) {
      if (!regionById.has(regionId)) {
        throw new CatalogError(`family "${family.id}" names unknown region "${regionId}"`);
      }
    }
  }

  const templates = parseTemplates(raw.templates);
  for (const [dayCount, days] of Object.entries(templates)) {
    for (const day of days) {
      for (const [familyId] of day) {
        if (!familyById.has(familyId)) {
          throw new CatalogError(
            `template "${dayCount}" names unknown family "${familyId}"`,
          );
        }
      }
    }
  }

  const goals =
    raw.goals === undefined
      ? []
      : asArray(asRecord(raw.goals, "goals file").goals, "goals").map((g, i) =>
          parseGoal(g, `goals[${i}]`),
        );
  requireUnique(goals.map((g) => g.id), "goal");
  const goalById = new Map(goals.map((g) => [g.id, g]));

  for (const goal of goals) {
    for (const [dayCount, days] of Object.entries(goal.programs)) {
      for (const day of days) {
        for (const [familyId] of day) {
          if (!familyById.has(familyId)) {
            throw new CatalogError(
              `goal "${goal.id}" day count "${dayCount}" names unknown family "${familyId}"`,
            );
          }
        }
      }
    }
  }

  const equipment =
    raw.equipment === undefined
      ? []
      : asArray(asRecord(raw.equipment, "equipment file").equipment, "equipment").map((e, i) =>
          parseEquipment(e, `equipment[${i}]`),
        );
  requireUnique(equipment.map((e) => e.id), "equipment");
  const equipmentById = new Map(equipment.map((e) => [e.id as string, e]));

  const placementQuestions =
    raw.placement === undefined
      ? []
      : asArray(asRecord(raw.placement, "placement file").questions, "placement.questions").map(
          (q, i) => parseQuestion(q, `placement.questions[${i}]`),
        );
  requireUnique(placementQuestions.map((q) => q.family), "placement question");
  for (const question of placementQuestions) {
    const family = familyById.get(question.family);
    if (!family) {
      throw new CatalogError(`placement question names unknown family "${question.family}"`);
    }
    for (const answer of question.answers) {
      if (!family.variations.some((v) => v.id === answer.variation)) {
        throw new CatalogError(
          `placement answer "${answer.label}" names unknown variation "${answer.variation}" on "${question.family}"`,
        );
      }
    }
  }

  const patternGroups: string[] = [];
  for (const family of families) {
    if (!patternGroups.includes(family.group)) patternGroups.push(family.group);
  }

  const byGroup = new Map<string, Region[]>();
  for (const region of regions) {
    const list = byGroup.get(region.group);
    if (list) list.push(region);
    else byGroup.set(region.group, [region]);
  }

  return {
    groups,
    groupById,
    regions,
    regionById,
    families,
    familyById,
    patternGroups,
    templates,
    goals,
    goalById,
    equipment,
    equipmentById,
    placementQuestions,
    groupOfRegion(regionId) {
      const region = regionById.get(regionId);
      if (!region) throw new CatalogError(`unknown region "${regionId}"`);
      const group = groupById.get(region.group);
      if (!group) throw new CatalogError(`unknown group "${region.group}"`);
      return group;
    },
    regionsOfGroup(groupId) {
      return byGroup.get(groupId) ?? [];
    },
    variationById(familyId, variationId) {
      return familyById.get(familyId)?.variations.find((v) => v.id === variationId);
    },
  };
}

let cached: Catalog | undefined;

/** The catalog built from the shipped `data/*.json` files. */
export function loadCatalog(): Catalog {
  cached ??= buildCatalog({
    muscles: musclesJson,
    exercises: exercisesJson,
    templates: templatesJson,
    goals: goalsJson,
    equipment: equipmentJson,
    placement: placementJson,
  });
  return cached;
}
