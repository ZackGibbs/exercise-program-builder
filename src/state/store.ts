import type { Catalog } from "../data/catalog.ts";
import { MAX_SETS, MIN_SETS } from "../model/program.ts";
import type {
  AppState,
  DayCount,
  EquipmentChoice,
  Figure,
  Intensity,
  Level,
  Program,
  ProgramItem,
  Settings,
} from "../types.ts";

/**
 * The save slot. Moved from "pb-state-v4" on 9 November 2026, when the starter
 * weeks were rebuilt: a browser that had saved the old default would otherwise
 * keep showing it, since a saved program rightly beats the template. Nobody has
 * the site yet, so this costs no one their work, and the old slot is left
 * untouched rather than deleted. STATE_VERSION is unchanged because the shape
 * of the state is: this is a one time move, not a migration.
 */
export const STORAGE_KEY = "pb-state-v5";
export const STATE_VERSION = 4;

/** The lowest and highest weekly target the controls accept. */
export const MIN_TARGET = 1;
export const MAX_TARGET = 60;

/** The weekly target each named intensity sets. "custom" has none by definition. */
export const INTENSITY_PRESETS: Record<Exclude<Intensity, "custom">, { min: number; max: number }> = {
  build: { min: 10, max: 20 },
  maintain: { min: 6, max: 10 },
  push: { min: 15, max: 25 },
};

export const DEFAULT_SETTINGS: Settings = {
  days: 3,
  equipment: "full",
  level: 2,
  min: 10,
  max: 20,
  figure: "male",
  goal: "general",
  intensity: "build",
  placement: {},
};

function isDayCount(value: unknown): value is DayCount {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function isLevel(value: unknown): value is Level {
  return value === 1 || value === 2 || value === 3;
}

function isEquipment(value: unknown): value is EquipmentChoice {
  return value === "full" || value === "db" || value === "bw" || value === "speediance";
}

function isIntensity(value: unknown): value is Intensity {
  return value === "build" || value === "maintain" || value === "push" || value === "custom";
}

function isFigure(value: unknown): value is Figure {
  return value === "male" || value === "female";
}

function isTarget(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value)
    && value >= MIN_TARGET && value <= MAX_TARGET;
}

/**
 * The only path from raw storage to app state. Settings must all be in range or
 * the whole state is rejected; individual program entries naming data that is no
 * longer there are dropped instead, so one stale exercise cannot cost a program.
 */
export function sanitizeState(raw: unknown, catalog: Catalog): AppState | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const stored = raw as Record<string, unknown>;

  if (stored.version !== STATE_VERSION) return null;
  const { days, equipment, level, min, max, figure, goal } = stored;
  if (!isDayCount(days) || !isEquipment(equipment) || !isLevel(level)) return null;
  if (!isFigure(figure)) return null;
  if (typeof goal !== "string" || !catalog.goalById.has(goal)) return null;
  if (!isTarget(min) || !isTarget(max) || min > max) return null;
  // Absent or unrecognised reads as the default rather than rejecting the whole
  // state: a program saved before this field existed must still load.
  const intensity: Intensity = isIntensity(stored.intensity) ? stored.intensity : "build";
  // Answers naming data that is gone are dropped one by one, like program
  // entries: one retired exercise must not cost someone their whole state.
  const placement: Record<string, string> = {};
  if (typeof stored.placement === "object" && stored.placement !== null
      && !Array.isArray(stored.placement)) {
    for (const [familyId, variationId] of Object.entries(stored.placement)) {
      if (typeof variationId !== "string") continue;
      if (catalog.variationById(familyId, variationId)) placement[familyId] = variationId;
    }
  }
  if (!Array.isArray(stored.program) || stored.program.length !== days) return null;

  const program: Program = [];
  for (const rawDay of stored.program) {
    if (!Array.isArray(rawDay)) return null;
    const day: ProgramItem[] = [];
    for (const rawEntry of rawDay) {
      if (typeof rawEntry !== "object" || rawEntry === null) continue;
      const entry = rawEntry as Record<string, unknown>;
      if (typeof entry.family !== "string" || typeof entry.variation !== "string") continue;
      if (!catalog.variationById(entry.family, entry.variation)) continue;
      const sets = typeof entry.sets === "number" && Number.isFinite(entry.sets)
        ? Math.max(MIN_SETS, Math.min(MAX_SETS, Math.round(entry.sets)))
        : MIN_SETS;
      day.push({ family: entry.family, variation: entry.variation, sets });
    }
    program.push(day);
  }

  return {
    version: STATE_VERSION,
    days, equipment, level, min, max, figure, goal, intensity, placement, program,
  };
}

/** Stored state, or null when there is none, it is unreadable, or it is invalid. */
export function loadState(catalog: Catalog): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    return sanitizeState(JSON.parse(raw), catalog);
  } catch {
    return null;
  }
}

/** Best effort. Private windows and blocked storage must not break the app. */
export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Nothing to do: the program still lives in memory and in the page.
  }
}

/**
 * Apply one end of the weekly target, held between 1 and 60. When the edit would
 * invert the range, the other end follows it, as the prototype does.
 */
export function clampTarget(
  settings: Settings,
  edited: "min" | "max",
  value: number,
): Settings {
  const n = Math.max(MIN_TARGET, Math.min(MAX_TARGET, Math.round(value) || MIN_TARGET));
  const next: Settings = { ...settings };
  if (edited === "min") next.min = n;
  else next.max = n;
  if (next.min > next.max) {
    if (edited === "min") next.max = n;
    else next.min = n;
  }
  return next;
}
