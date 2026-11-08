export type EquipmentCode = "bw" | "band" | "db" | "bb" | "machine" | "cable";
export type EquipmentChoice = "full" | "db" | "bw" | "speediance";
export type Level = 1 | 2 | 3;
export type DayCount = 1 | 2 | 3 | 4 | 5;
export type View = "front" | "back";
/** Which body the map draws. Both figures carry exactly the same regions. */
export type Figure = "male" | "female";
export type Status = "none" | "low" | "good" | "high";
/** What someone is training for. Picks the weekly target; "custom" lets them set it. */
export type Intensity = "build" | "maintain" | "push" | "custom";

export interface Group {
  id: string;
  name: string;
  major: boolean;
}

export interface Region {
  id: string;
  name: string;
  group: string;
  views: View[];
}

export interface Link {
  title: string;
  url: string;
  source: string;
  type: "video" | "article";
  verified_on: string;
}

export interface Variation {
  id: string;
  name: string;
  equipment: EquipmentCode;
  links: Link[];
}

/** A goal preset: a named week the builder can load in one click. */
export interface Goal {
  id: string;
  name: string;
  blurb: string;
  citations: string[];
  status: string;
  /**
   * `[family_id, sets]` per day, keyed by day count. Empty means this goal has no
   * programs of its own and uses the starter templates.
   */
  programs: Record<string, Array<Array<[string, number]>>>;
}

export interface Family {
  id: string;
  group: string;
  /**
   * A well evidenced compound pattern the week is built around. Flagged on the
   * family, not the rung, so the badge survives whichever variation the level
   * picks. Labelling only: it changes no program and no volume.
   */
  core_lift: boolean;
  reps: string;
  primary_regions: string[];
  secondary_regions: string[];
  citations: string[];
  mapping_status: string;
  /**
   * Form explainers for the whole family, one or two. Per family rather than per
   * variation: every link is fetched, dated and approved by hand, and the squat
   * links serve the goblet squat and the front squat alike. Variation.links stays
   * empty in v1 and is where per variation links would go.
   */
  links: Link[];
  variations: Variation[];
}

/** One placement question: what someone already does, mapped to a rung. */
export interface PlacementAnswer {
  label: string;
  /** A `Variation.id` on this question's family, never a level or an index. */
  variation: string;
}

export interface PlacementQuestion {
  family: string;
  ask: string;
  answers: PlacementAnswer[];
}

/** `variation` holds a variation id, not an index into `Family.variations`. */
export interface ProgramItem {
  family: string;
  variation: string;
  sets: number;
}

export type Program = ProgramItem[][];

export interface Settings {
  days: DayCount;
  equipment: EquipmentChoice;
  level: Level;
  min: number;
  max: number;
  figure: Figure;
  /** A goal id from data/goals.json. */
  goal: string;
  /**
   * Which preset set `min` and `max`, or "custom" when the numbers are the
   * user's own. Optional in stored state: anything unrecognised reads as
   * "build", which is what keeps STATE_VERSION at 4.
   */
  intensity: Intensity;
  /**
   * Family id to the rung that family's placement question was answered with.
   * A family with no answer falls back to `level`, so answering is optional and
   * a partly answered set is normal. Held by variation id, never by index:
   * inserting a rung must not move an answer someone already gave.
   */
  placement: Record<string, string>;
}

export interface AppState extends Settings {
  version: number;
  program: Program;
}

/** Optional, from MONETIZATION.md hook 5. Ships null on every entry in v1. */
export interface Affiliate {
  url: string;
  merchant: string;
}

export interface Equipment {
  id: EquipmentCode;
  name: string;
  affiliate: Affiliate | null;
}
