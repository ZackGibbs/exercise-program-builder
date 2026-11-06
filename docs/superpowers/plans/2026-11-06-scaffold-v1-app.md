# Program builder scaffold implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the approved prototype into a tested, data-driven Vite and TypeScript app whose muscle model works at the region level, with a placeholder anatomy figure that the real artwork later drops into without touching app code.

**Architecture:** A pure model layer (catalog loading, equipment and ladder, volume math, program operations) with no DOM access, a thin state store over localStorage, and render functions that return markup for a single top-level mount. The two anatomy views live in `data/body-front.svg` and `data/body-back.svg` and are loaded as raw text; the map code finds each region by its element id, so task 2 of the project (the real illustration) replaces only those two files.

**Tech stack:** Vite, TypeScript, vanilla DOM (no framework), Vitest with jsdom for tests, plain CSS with custom properties.

**Spec:** `SPEC.md` (read `CLAUDE.md` too, its standing rules bind every task)

**Scope:** This plan covers prompt 1 of `HANDOFF.md` only: the scaffold. The detailed anatomy illustration, form explainer links, citations, placement questions, the evidence page, and the shareable link each get their own plan later.

## Global constraints

- Data drives the app. Exercises, muscles, and templates come from `data/*.json` at runtime. No exercise or muscle content is hard-coded in a component.
- Volume math: a family counts 1 set toward a muscle group if any of its primary regions belong to that group, 0.5 if only secondary regions do. Each program entry counts once per group, never once per region.
- Minor groups shade on the map but never trigger gap warnings.
- Default weekly target per muscle is 10 to 20 sets. Days per week is 1 to 4.
- No logins. State lives in localStorage, every read and write wrapped in try/catch, and the app must render correctly when storage is empty or throws.
- Never invent URLs. No link is added to `data/exercises.json` in this plan. Every `links` array stays empty.
- Copy style: plain verbs, sentence case, no em dashes anywhere in UI copy, docs, or commit messages. En dashes inside rep ranges such as `6–10` come from the data and stay as they are.
- Accessibility floor: keyboard-operable muscle map, visible focus, status never conveyed by color alone, light and dark themes, works on a phone.
- Keep the note "General education, not medical advice" visible, and keep copy away from injury, rehab, or medical claims.
- Commit after each completed task with a clear message.

## Review focus

Five things the spec implies that no task's happy path exercises. Each has a test pinned to the task that owns the code.

1. **A program entry whose regions land twice in one group.** Squat lists three quad heads as primary; back extension lists erectors primary and glute max secondary while hip thrust lists glute max primary. A group must be counted once at the primary rate, never 1.5 times, and never at both rates. Covered in task 4.
2. **Equipment narrowed to bodyweight while machine-only and cable-only families are in the program.** Leg extension and the adductor machine have no bodyweight rung. Those entries must leave the program, the add list, and the suggestion list, instead of rendering as blank or undefined. Covered in tasks 3 and 5.
3. **Stored state from an older version of the app.** The prototype wrote `pb-state-v1` holding variation indices and group ids. A family or variation id may also disappear from the data between releases. Loading must fall back to defaults rather than throw. Covered in task 5.
4. **An empty program.** Cleared, or every day empty. Summary, gaps, muscle detail, and the copy text must all read sensibly, all volumes are 0, and nothing renders `NaN` or `undefined`. Covered in tasks 4, 5, and 9.
5. **A weekly target the user inverts or pushes out of range.** Minimum above maximum, zero, blank, or above 60. The prototype clamps to 1 through 60 and drags the other end along. Status thresholds must stay coherent afterward. Covered in task 8.

---

## File structure

Created at the repo root, beside the existing `data/`, `reference/`, `SPEC.md`, `CLAUDE.md`, `HANDOFF.md`.

| Path | Responsibility |
| --- | --- |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore` | Toolchain |
| `index.html` | Single page, mount point, font links |
| `src/styles.css` | Theme tokens, layout, component styles, light and dark |
| `src/types.ts` | Shared types for every layer |
| `src/data/catalog.ts` | Load and validate the three JSON files into one indexed `Catalog` |
| `src/model/ladder.ts` | Equipment sets, available variations, level pick, step, remap |
| `src/model/volume.ts` | Group volumes, contributions, status, number formatting |
| `src/model/program.ts` | Template build, day operations, suggestions, plain-text export |
| `src/state/store.ts` | State shape, defaults, localStorage load and save, sanitizing |
| `src/ui/html.ts` | `escapeHtml`, the one helper every markup function interpolates through |
| `src/ui/map.ts` | Inject status, hover, and selection into the two SVGs |
| `src/ui/controls.ts` | Settings bar markup and change handling |
| `src/ui/days.ts` | Day columns, exercise rows, add control |
| `src/ui/panel.ts` | Legend, summary, muscle detail, gaps, copy button |
| `src/main.ts` | Bootstrap, event delegation, render orchestration |
| `data/body-front.svg`, `data/body-back.svg` | Placeholder anatomy, one element per region id |
| `tests/*.test.ts` | Vitest suites, one per model or UI unit |

---

### Task 1: Toolchain, repository, and types

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `src/types.ts`, `index.html`, `src/main.ts`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: every type in `src/types.ts`, listed in step 3. All later tasks import from it.

- [ ] **Step 1: Initialize the repository**

```bash
cd program-builder-handoff
git init
printf 'node_modules\ndist\n.DS_Store\n' > .gitignore
git add . && git commit -m "Handoff from prototype"
```

- [ ] **Step 2: Scaffold the toolchain**

Create `package.json` with dependencies `vite`, `typescript`, `vitest`, `jsdom`, and scripts `dev`, `build`, `preview`, `test`, `test:watch`, `typecheck`. Run `npm install`.

`tsconfig.json`: `strict: true`, `resolveJsonModule: true`, `target: ES2022`, `moduleResolution: bundler`, `noUncheckedIndexedAccess: true`, `types: ["vite/client"]`.

`vite.config.ts`: root is the repo root, build outDir `dist`, and a `test` block with `environment: "jsdom"`.

- [ ] **Step 3: Write `src/types.ts`**

```ts
export type EquipmentCode = "bw" | "band" | "db" | "bb" | "machine" | "cable";
export type EquipmentChoice = "full" | "db" | "bw";
export type Level = 1 | 2 | 3;
export type DayCount = 1 | 2 | 3 | 4;
export type View = "front" | "back";
export type Status = "none" | "low" | "good" | "high";

export interface Group { id: string; name: string; major: boolean }
export interface Region { id: string; name: string; group: string; views: View[] }
export interface Link { title: string; url: string; source: string; type: "video" | "article"; verified_on: string }
export interface Variation { id: string; name: string; equipment: EquipmentCode; links: Link[] }
export interface Family {
  id: string; group: string; reps: string;
  primary_regions: string[]; secondary_regions: string[];
  citations: string[]; mapping_status: string;
  variations: Variation[];
}
export interface ProgramItem { family: string; variation: string; sets: number }
export type Program = ProgramItem[][];
export interface Settings { days: DayCount; equipment: EquipmentChoice; level: Level; min: number; max: number }
export interface AppState extends Settings { version: number; program: Program }
```

Note for the implementer: `ProgramItem.variation` holds a variation **id**, not the prototype's array index. Ids survive data edits and will carry into the shareable link.

- [ ] **Step 4: Create the page shell**

`index.html` with the prototype's `<head>` (charset, viewport with `viewport-fit=cover`, the two Barlow font links), a `<div id="app"></div>`, and `<script type="module" src="/src/main.ts">`. `src/main.ts` writes a single placeholder heading into `#app` for now.

- [ ] **Step 5: Write the smoke test**

```ts
// tests/smoke.test.ts
test("types module and page shell load", async () => {
  const html = await readFile("index.html", "utf8");
  expect(html).toContain('id="app"');
});
```

- [ ] **Step 6: Run the checks**

Run: `npm run typecheck && npm test`
Expected: typecheck clean, 1 test passing.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Scaffold vite, typescript, and vitest with shared types"
```

---

### Task 2: Catalog loading and validation

**Files:**
- Create: `src/data/catalog.ts`
- Test: `tests/catalog.test.ts`

**Interfaces:**
- Consumes: `src/types.ts`.
- Produces:

```ts
export class CatalogError extends Error {}
export interface Catalog {
  groups: Group[];
  groupById: Map<string, Group>;
  regions: Region[];
  regionById: Map<string, Region>;
  families: Family[];
  familyById: Map<string, Family>;
  patternGroups: string[];                       // distinct Family.group, in data order
  templates: Record<string, Array<Array<[string, number]>>>;
  groupOfRegion(regionId: string): Group;        // throws CatalogError on unknown id
  regionsOfGroup(groupId: string): Region[];
  variationById(familyId: string, variationId: string): Variation | undefined;
}
export function buildCatalog(raw: { muscles: unknown; exercises: unknown; templates: unknown }): Catalog;
export function loadCatalog(): Catalog;          // imports the three data/*.json files and calls buildCatalog
```

- [ ] **Step 1: Write the failing tests**

```ts
// tests/catalog.test.ts
test("loads the shipped data", () => {
  const c = loadCatalog();
  expect(c.groups).toHaveLength(19);
  expect(c.regions).toHaveLength(30);
  expect(c.families).toHaveLength(23);
  expect(c.patternGroups).toEqual([
    "Squat and lunge", "Hinge", "Push", "Pull", "Shoulders",
    "Arms", "Leg accessories", "Core and carries",
  ]);
});

test("every region maps to a real group", () => {
  const c = loadCatalog();
  for (const r of c.regions) expect(c.groupById.has(r.group)).toBe(true);
});

test("every family region id is a real region", () => {
  const c = loadCatalog();
  for (const f of c.families)
    for (const id of [...f.primary_regions, ...f.secondary_regions])
      expect(c.regionById.has(id)).toBe(true);
});

test("every template family id is a real family", () => {
  const c = loadCatalog();
  for (const days of Object.values(c.templates))
    for (const day of days)
      for (const [id] of day) expect(c.familyById.has(id)).toBe(true);
});

test("rejects a family pointing at an unknown region", () => {
  expect(() => buildCatalog({ muscles: validMuscles, exercises: exercisesWithBadRegion, templates: validTemplates }))
    .toThrow(CatalogError);
});

test("rejects duplicate region ids", () => { /* expect CatalogError */ });
test("rejects a variation id duplicated inside one family", () => { /* expect CatalogError */ });
```

The three `valid*` fixtures are small literals defined at the top of the test file, not copies of the shipped data.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/catalog.test.ts`
Expected: FAIL, cannot resolve `src/data/catalog`.

- [ ] **Step 3: Implement `src/data/catalog.ts`**

`loadCatalog` imports the JSON with `import muscles from "../../data/muscles.json"` and friends (`resolveJsonModule` is on) and hands them to `buildCatalog`. `buildCatalog` validates in this order and throws `CatalogError` with the offending id in the message: duplicate group ids, duplicate region ids, region pointing at an unknown group, duplicate family ids, duplicate variation ids within a family, family region id not in `regionById`, template family id not in `familyById`. The `_note` keys in the JSON are ignored.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/catalog.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Load and validate muscles, exercises, and templates into a catalog"
```

---

### Task 3: Equipment sets and the progression ladder

**Files:**
- Create: `src/model/ladder.ts`
- Test: `tests/ladder.test.ts`

**Interfaces:**
- Consumes: `Catalog` from task 2.
- Produces:

```ts
export const EQUIPMENT_SETS: Record<EquipmentChoice, EquipmentCode[]>;
export const EQUIPMENT_NAMES: Record<EquipmentChoice, string>;
export function availableVariations(family: Family, equipment: EquipmentChoice): Variation[];
export function pickVariation(family: Family, equipment: EquipmentChoice, level: Level): Variation | null;
export function stepVariation(family: Family, equipment: EquipmentChoice, variationId: string, dir: -1 | 1): string;
export function canStep(family: Family, equipment: EquipmentChoice, variationId: string, dir: -1 | 1): boolean;
export function remapVariation(family: Family, equipment: EquipmentChoice, variationId: string): string | null;
export function remapProgram(program: Program, catalog: Catalog, equipment: EquipmentChoice): Program;
```

Values, carried over from the approved prototype:

```ts
EQUIPMENT_SETS = { full: ["bw","band","db","bb","machine","cable"], db: ["bw","band","db"], bw: ["bw","band"] };
EQUIPMENT_NAMES = { full: "full gym", db: "dumbbells and bands", bw: "bodyweight and bands" };
```

- [ ] **Step 1: Write the failing tests**

```ts
// tests/ladder.test.ts
const squat = catalog.familyById.get("squat")!;      // bw, db, machine, bb, bb
const legext = catalog.familyById.get("legext")!;    // machine only

test("availableVariations keeps ladder order and drops unavailable rungs", () => {
  expect(availableVariations(squat, "bw").map(v => v.id)).toEqual(["bodyweight-squat"]);
  expect(availableVariations(squat, "db").map(v => v.id)).toEqual(["bodyweight-squat", "goblet-squat"]);
  expect(availableVariations(legext, "bw")).toEqual([]);
});

test("pickVariation spreads level over the available rungs", () => {
  expect(pickVariation(squat, "full", 1)!.id).toBe("bodyweight-squat");
  expect(pickVariation(squat, "full", 2)!.id).toBe("leg-press");
  expect(pickVariation(squat, "full", 3)!.id).toBe("barbell-front-squat");
  expect(pickVariation(squat, "bw", 3)!.id).toBe("bodyweight-squat");
  expect(pickVariation(legext, "bw")).toBeNull();
});

test("stepVariation walks the available rungs only", () => {
  expect(stepVariation(squat, "db", "bodyweight-squat", 1)).toBe("goblet-squat");
  expect(stepVariation(squat, "full", "goblet-squat", 1)).toBe("leg-press");
});

test("stepVariation stops at both ends and canStep agrees", () => {
  expect(stepVariation(squat, "db", "bodyweight-squat", -1)).toBe("bodyweight-squat");
  expect(canStep(squat, "db", "bodyweight-squat", -1)).toBe(false);
  expect(canStep(squat, "db", "goblet-squat", 1)).toBe(false);
});

test("remapVariation moves to the nearest rung by ladder position", () => {
  expect(remapVariation(squat, "db", "barbell-back-squat")).toBe("goblet-squat");
  expect(remapVariation(squat, "bw", "goblet-squat")).toBe("bodyweight-squat");
});

test("remapVariation breaks a tie toward the easier rung", () => {
  // leg-press sits at index 2; under "bw" only index 0 is available, so no tie there.
  // squat under "db" leaves indices 0 and 1; "leg-press" (index 2) is nearer index 1.
  expect(remapVariation(squat, "db", "leg-press")).toBe("goblet-squat");
  // triext under "db": bench-dip(0,bw), band-pushdown(1,band), overhead-dumbbell-extension(2,db)
  // remain; cable-pushdown(3) maps to index 2, skull-crusher(4) also to index 2.
  const triext = catalog.familyById.get("triext")!;
  expect(remapVariation(triext, "db", "skull-crusher")).toBe("overhead-dumbbell-extension");
});

test("remapVariation returns null when the family has no available rung", () => {
  expect(remapVariation(legext, "bw", "leg-extension")).toBeNull();
});

test("remapProgram drops entries that have no available rung", () => {
  const program = [[{ family: "legext", variation: "leg-extension", sets: 3 },
                    { family: "squat", variation: "barbell-back-squat", sets: 3 }]];
  expect(remapProgram(program, catalog, "bw")).toEqual([[
    { family: "squat", variation: "bodyweight-squat", sets: 3 },
  ]]);
});

test("remapProgram keeps days, including empty ones", () => {
  expect(remapProgram([[], []], catalog, "bw")).toEqual([[], []]);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/ladder.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/model/ladder.ts`**

`pickVariation` indexes the available list at `Math.min(len - 1, Math.round((len - 1) * (level - 1) / 2))`, matching the prototype. `remapVariation` measures distance on the family's **full** variation list, not the filtered one, and on a tie keeps the lower index. An unknown `variationId` is treated as the easiest available rung rather than throwing.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/ladder.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add equipment sets, level picking, and ladder stepping"
```

---

### Task 4: Volume math at the region and group level

**Files:**
- Create: `src/model/volume.ts`
- Test: `tests/volume.test.ts`

**Interfaces:**
- Consumes: `Catalog` from task 2.
- Produces:

```ts
export interface Contribution {
  familyId: string; variationName: string; sets: number; direct: boolean; day: number;
}
export interface VolumeResult {
  byGroup: Record<string, number>;               // every group id present, 0 when untrained
  contributions: Record<string, Contribution[]>; // keyed by group id, program order
}
export function computeVolumes(program: Program, catalog: Catalog): VolumeResult;
export function statusFor(sets: number, min: number, max: number): Status;
export function statusOfRegion(regionId: string, volumes: VolumeResult, catalog: Catalog, settings: Settings): Status;
export function formatSets(sets: number): string;
export const STATUS_TEXT: Record<Status, string>;
```

`STATUS_TEXT = { none: "Not trained", low: "Below target", good: "In target range", high: "Above target" }`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/volume.test.ts
test("a primary region adds a full set to its group", () => {
  const { byGroup } = computeVolumes([[{ family: "curl", variation: "dumbbell-curl", sets: 3 }]], catalog);
  expect(byGroup.biceps).toBe(3);
});

test("a secondary-only region adds half a set", () => {
  const { byGroup } = computeVolumes([[{ family: "curl", variation: "dumbbell-curl", sets: 3 }]], catalog);
  expect(byGroup.forearms).toBe(1.5);
});

test("several primary regions in one group still count once", () => {
  // squat lists rectus_femoris, vastus_lateralis and vastus_medialis, all quads.
  const { byGroup } = computeVolumes([[{ family: "squat", variation: "barbell-back-squat", sets: 3 }]], catalog);
  expect(byGroup.quads).toBe(3);
});

test("a group hit both primarily and secondarily counts once at the primary rate", () => {
  // curl: biceps and brachialis are both primary and both map to the biceps group.
  const { byGroup } = computeVolumes([[{ family: "curl", variation: "dumbbell-curl", sets: 4 }]], catalog);
  expect(byGroup.biceps).toBe(4);
  // hinge: hams_lateral and hams_medial primary, both hamstrings.
  const hinge = computeVolumes([[{ family: "hinge", variation: "conventional-deadlift", sets: 3 }]], catalog);
  expect(hinge.byGroup.hamstrings).toBe(3);
  expect(hinge.byGroup.upperback).toBe(1.5); // mid_traps_rhomboids and upper_traps, both secondary
});

test("the same family on two days counts twice", () => {
  const p = [[{ family: "curl", variation: "dumbbell-curl", sets: 3 }],
             [{ family: "curl", variation: "dumbbell-curl", sets: 2 }]];
  expect(computeVolumes(p, catalog).byGroup.biceps).toBe(5);
});

test("every group id is present and zero for an empty program", () => {
  const { byGroup } = computeVolumes([[], []], catalog);
  for (const g of catalog.groups) expect(byGroup[g.id]).toBe(0);
});

test("contributions record the day, the variation name, and whether it is direct", () => {
  const p = [[], [{ family: "squat", variation: "goblet-squat", sets: 3 }]];
  expect(computeVolumes(p, catalog).contributions.quads).toEqual([
    { familyId: "squat", variationName: "Goblet squat", sets: 3, direct: true, day: 1 },
  ]);
  expect(computeVolumes(p, catalog).contributions.adductors[0].direct).toBe(false);
});

test("statusFor uses the target range inclusively", () => {
  expect(statusFor(0, 10, 20)).toBe("none");
  expect(statusFor(9.5, 10, 20)).toBe("low");
  expect(statusFor(10, 10, 20)).toBe("good");
  expect(statusFor(20, 10, 20)).toBe("good");
  expect(statusFor(20.5, 10, 20)).toBe("high");
});

test("statusOfRegion reads the region's parent group", () => {
  const v = computeVolumes([[{ family: "squat", variation: "goblet-squat", sets: 12 }]], catalog);
  const settings = { days: 1, equipment: "full", level: 2, min: 10, max: 20 } as Settings;
  expect(statusOfRegion("vastus_medialis", v, catalog, settings)).toBe("good");
  expect(statusOfRegion("soleus", v, catalog, settings)).toBe("none");
});

test("formatSets prints integers plainly and halves to one decimal", () => {
  expect(formatSets(3)).toBe("3");
  expect(formatSets(1.5)).toBe("1.5");
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/volume.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/model/volume.ts`**

For each program entry, map `primary_regions` to the set of their group ids, map `secondary_regions` to the set of their group ids, subtract the primary set from the secondary set, then add `sets` once per primary group and `sets * 0.5` once per secondary group. An entry whose family or variation id is not in the catalog is skipped rather than throwing, so a stale program cannot take the page down. `contributions` appends one row per group per entry, with `direct` true for the primary groups.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/volume.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add group volume math with the once per group rule"
```

---

### Task 5: Program operations and the state store

**Files:**
- Create: `src/model/program.ts`, `src/state/store.ts`
- Test: `tests/program.test.ts`, `tests/store.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `ladder.ts`, `volume.ts`.
- Produces:

```ts
// src/model/program.ts
export const DEFAULT_SETS = 3;
export const MIN_SETS = 1;
export const MAX_SETS = 8;
export function buildFromTemplate(catalog: Catalog, settings: Settings): Program;
export function emptyProgram(days: DayCount): Program;
export function fewestDay(program: Program): number;
export function addExercise(program: Program, day: number, familyId: string, catalog: Catalog, settings: Settings): Program;
export function removeExercise(program: Program, day: number, index: number): Program;
export function changeSets(program: Program, day: number, index: number, delta: number): Program;
export function suggestFor(groupId: string, program: Program, catalog: Catalog, settings: Settings): Family[];
export function gapsFor(volumes: VolumeResult, catalog: Catalog, settings: Settings): string[];
export function programText(program: Program, catalog: Catalog, settings: Settings): string;

// src/state/store.ts
export const STORAGE_KEY = "pb-state-v2";
export const STATE_VERSION = 2;
export const DEFAULT_SETTINGS: Settings;         // days 3, equipment "full", level 2, min 10, max 20
export function sanitizeState(raw: unknown, catalog: Catalog): AppState | null;
export function loadState(catalog: Catalog): AppState | null;
export function saveState(state: AppState): void;
export function clampTarget(settings: Settings, edited: "min" | "max", value: number): Settings;
```

- [ ] **Step 1: Write the failing program tests**

```ts
// tests/program.test.ts
test("buildFromTemplate produces one day per setting and respects the level", () => {
  const p = buildFromTemplate(catalog, { days: 3, equipment: "full", level: 1, min: 10, max: 20 });
  expect(p).toHaveLength(3);
  expect(p[0][0]).toEqual({ family: "squat", variation: "bodyweight-squat", sets: 3 });
});

test("buildFromTemplate skips families with no available rung", () => {
  const p = buildFromTemplate(catalog, { days: 4, equipment: "bw", level: 2, min: 10, max: 20 });
  expect(p.flat().some(it => it.family === "legext")).toBe(false);
  expect(p.flat().every(it => catalog.familyById.has(it.family))).toBe(true);
});

test("fewestDay picks the day with the fewest exercises, earliest on a tie", () => {
  expect(fewestDay([[a, b], [], [c]])).toBe(1);
  expect(fewestDay([[], [], [c]])).toBe(0);
});

test("changeSets clamps to 1 through 8", () => { /* 1 at the bottom, 8 at the top */ });

test("suggestFor returns at most two families, unused ones first", () => {
  const used = [[{ family: "curl", variation: "dumbbell-curl", sets: 3 }]];
  const s = suggestFor("biceps", used, catalog, settings).map(f => f.id);
  expect(s).toHaveLength(2);
  expect(s[0]).not.toBe("curl");
  expect(s).toContain("curl");
});

test("suggestFor only offers families that have an available rung", () => {
  expect(suggestFor("quads", [], catalog, { ...settings, equipment: "bw" }).map(f => f.id))
    .not.toContain("legext");
});

test("gapsFor lists only major groups below the minimum, lowest first, capped at five", () => {
  const g = gapsFor(computeVolumes([], catalog), catalog, settings);
  expect(g).toHaveLength(5);
  expect(g).not.toContain("forearms");   // minor
  expect(g).not.toContain("obliques");   // minor
});

test("programText names the equipment and lists every day", () => {
  const text = programText(buildFromTemplate(catalog, settings), catalog, settings);
  expect(text.split("\n")[0]).toBe("3-day strength program (full gym)");
  expect(text).toContain("Day 1");
  expect(text).toContain("Barbell back squat: 3 sets of 6–10");
  expect(text).not.toMatch(/—/);         // no em dashes
});

test("programText handles an empty program without producing stray blank days", () => {
  const text = programText([[], []], catalog, { ...settings, days: 2 });
  expect(text).toContain("Day 1");
  expect(text).not.toContain("undefined");
});
```

- [ ] **Step 2: Write the failing store tests**

```ts
// tests/store.test.ts
test("loadState returns null when nothing is stored", () => {
  localStorage.clear();
  expect(loadState(catalog)).toBeNull();
});

test("a saved state round-trips", () => { /* saveState then loadState deep-equals */ });

test("prototype state from pb-state-v1 is ignored", () => {
  localStorage.setItem("pb-state-v1", JSON.stringify({ days: 3, program: [[{ f: "squat", v: 3, s: 3 }]] }));
  expect(loadState(catalog)).toBeNull();
});

test("a stored state with a wrong version is rejected", () => { /* version 1 under the v2 key */ });
test("malformed json is rejected", () => { /* "{{{" under the v2 key */ });

test("entries naming an unknown family or variation are dropped, the rest survives", () => {
  const stored = { version: 2, ...DEFAULT_SETTINGS, program: [[
    { family: "ghost", variation: "ghost", sets: 3 },
    { family: "squat", variation: "goblet-squat", sets: 3 },
  ]] };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  expect(loadState(catalog)!.program).toEqual([[{ family: "squat", variation: "goblet-squat", sets: 3 }]]);
});

test("out of range settings are rejected", () => { /* days 9, level 7, min 0 each yield null */ });

test("saveState swallows a storage failure", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  expect(() => saveState(validState)).not.toThrow();
});

test("loadState swallows a storage failure", () => { /* getItem throws, returns null */ });

test("clampTarget holds 1 to 60 and drags the other end along", () => {
  expect(clampTarget({ ...s, min: 10, max: 20 }, "min", 25)).toMatchObject({ min: 25, max: 25 });
  expect(clampTarget({ ...s, min: 10, max: 20 }, "max", 4)).toMatchObject({ min: 4, max: 4 });
  expect(clampTarget({ ...s, min: 10, max: 20 }, "min", 0)).toMatchObject({ min: 1 });
  expect(clampTarget({ ...s, min: 10, max: 20 }, "max", 99)).toMatchObject({ max: 60 });
  expect(clampTarget({ ...s, min: 10, max: 20 }, "min", NaN)).toMatchObject({ min: 1 });
});
```

- [ ] **Step 3: Run both suites to verify they fail**

Run: `npx vitest run tests/program.test.ts tests/store.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 4: Implement `src/model/program.ts` and `src/state/store.ts`**

`suggestFor(groupId)` selects families with at least one primary region in that group and an available rung, unused families before used ones, capped at two, in catalog order. `gapsFor` filters to major groups under `settings.min`, sorts ascending by volume, and caps at five. `programText` reproduces the prototype's output, including its closing progression line.

`sanitizeState` is the only path from raw storage to `AppState`: it checks the version, checks each settings field against its allowed range, drops program entries whose family or variation is unknown, clamps sets to 1 through 8, and returns `null` if anything above the entry level is wrong. Both `loadState` and `saveState` wrap all storage access in try/catch.

- [ ] **Step 5: Run both suites to verify they pass**

Run: `npx vitest run tests/program.test.ts tests/store.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add program operations, suggestions, and a guarded state store"
```

---

### Task 6: Placeholder anatomy figures

**Files:**
- Create: `data/body-front.svg`, `data/body-back.svg`
- Test: `tests/anatomy.test.ts`

**Interfaces:**
- Consumes: `data/muscles.json`.
- Produces: two standalone SVG documents. Every region whose `views` contains `front` has exactly one element with `id` equal to its region id in `body-front.svg`, and likewise for `back`. The real illustration replaces these two files later without any app change, so the test written here is the contract it will have to satisfy.

- [ ] **Step 1: Write the failing test**

```ts
// tests/anatomy.test.ts
const files = { front: readFileSync("data/body-front.svg", "utf8"), back: readFileSync("data/body-back.svg", "utf8") };

test.each(["front", "back"] as const)("%s view has exactly one element per region", view => {
  const doc = new DOMParser().parseFromString(files[view], "image/svg+xml");
  const expected = catalog.regions.filter(r => r.views.includes(view)).map(r => r.id);
  for (const id of expected) expect(doc.querySelectorAll(`#${id}`)).toHaveLength(1);
});

test.each(["front", "back"] as const)("%s view carries no id that is not a region", view => {
  const doc = new DOMParser().parseFromString(files[view], "image/svg+xml");
  const ids = [...doc.querySelectorAll("[id]")].map(el => el.id);
  for (const id of ids) expect(catalog.regionById.has(id)).toBe(true);
});

test.each(["front", "back"] as const)("%s view declares a viewBox and no inline fill on regions", view => {
  const doc = new DOMParser().parseFromString(files[view], "image/svg+xml");
  expect(doc.documentElement.getAttribute("viewBox")).toBeTruthy();
  for (const r of catalog.regions)
    expect(doc.querySelector(`#${r.id}`)?.getAttribute("fill")).toBeFalsy();
});

test("the front view has no back-only region and the back view none front-only", () => { /* both directions */ });
```

Front view owns 17 regions, back view owns 17, and four appear in both: `side_delts`, `obliques`, `upper_traps`, `gastrocnemius`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/anatomy.test.ts`
Expected: FAIL, the SVG files do not exist.

- [ ] **Step 3: Draw the placeholders**

Two SVGs on the prototype's `viewBox="0 0 200 384"` coordinate system. Each starts with a `<g class="sil">` silhouette (head, torso, arms, legs) carrying no id, then one `<g id="region_id">` per region for that view, holding crude rectangles and ellipses roughly where that muscle sits. Mirror paired regions across `x = 100` with `transform="translate(200,0) scale(-1,1)"`, keeping both halves inside the one group so a single id covers the pair. No `fill`, `stroke`, or `class` on the region groups: the map code supplies all of that. Add a comment at the top of each file marking it a placeholder for the original illustration.

Shapes only have to be distinguishable and roughly anatomically placed. They are deliberately temporary, and no shape is traced from or modeled on any existing app's artwork.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/anatomy.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add placeholder front and back figures with one element per region"
```

---

### Task 7: The muscle map

**Files:**
- Create: `src/ui/map.ts`
- Test: `tests/map.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `VolumeResult`, `statusOfRegion`, the two SVG files.
- Produces:

```ts
export interface MapView { view: View; selectedRegion: string | null; hoveredFamily: string | null }
export function figureMarkup(view: View, catalog: Catalog, volumes: VolumeResult, settings: Settings, viewState: MapView): string;
export function renderFigures(container: HTMLElement, catalog: Catalog, volumes: VolumeResult, settings: Settings, viewState: MapView): void;
```

Each region group gets `class="m st-<status>"` plus `sel` when selected, `hl-p` when a primary region of the hovered family, `hl-s` when a secondary region of it, together with `data-region`, `data-group`, `tabindex="0"`, `role="button"`, and an `aria-label` reading "<region name>: <n> weekly sets, <status text lowercased>". Status classes come from the region's parent group, per the spec.

Decoration also **rewrites each region element's `id` to `<view>-<regionId>`** and moves the region id onto `data-region`. Four regions (`side_delts`, `obliques`, `upper_traps`, `gastrocnemius`) are drawn in both views, so leaving the plain ids in place would put duplicate ids on the page. Everything downstream selects on `data-region`, never on `id`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/map.test.ts
test("every region in the view gets a status class from its parent group", () => {
  const v = computeVolumes([[{ family: "squat", variation: "goblet-squat", sets: 12 }]], catalog);
  const doc = parse(figureMarkup("front", catalog, v, settings, idle));
  expect(doc.querySelector('[data-region="vastus_medialis"]')!.classList).toContain("st-good");
  expect(doc.querySelector('[data-region="rectus_femoris"]')!.classList).toContain("st-good");
  expect(doc.querySelector('[data-region="serratus"]')!.classList).toContain("st-none");
});

test("region ids are scoped to the view so both figures can share a page", () => {
  const front = parse(figureMarkup("front", catalog, empty, settings, idle));
  const back = parse(figureMarkup("back", catalog, empty, settings, idle));
  expect(front.querySelector('[data-region="side_delts"]')!.id).toBe("front-side_delts");
  expect(back.querySelector('[data-region="side_delts"]')!.id).toBe("back-side_delts");
});

test("hovering a family outlines its primary and secondary regions differently", () => {
  const doc = parse(figureMarkup("front", catalog, empty, settings, { ...idle, hoveredFamily: "squat" }));
  expect(doc.querySelector('[data-region="vastus_lateralis"]')!.classList).toContain("hl-p");
  expect(doc.querySelector('[data-region="adductors"]')!.classList).toContain("hl-s");
  expect(doc.querySelector('[data-region="biceps"]')!.classList).not.toContain("hl-p");
});

test("a region that is both primary and secondary for a family is marked primary", () => { /* hl-p, not hl-s */ });

test("the selected region is marked", () => {
  const doc = parse(figureMarkup("back", catalog, empty, settings, { ...idle, selectedRegion: "lats" }));
  expect(doc.querySelector('[data-region="lats"]')!.classList).toContain("sel");
});

test("each region is focusable and labelled with its sets and status", () => {
  const v = computeVolumes([[{ family: "curl", variation: "dumbbell-curl", sets: 3 }]], catalog);
  const el = parse(figureMarkup("front", catalog, v, settings, idle)).querySelector('[data-region="biceps"]')!;
  expect(el.getAttribute("tabindex")).toBe("0");
  expect(el.getAttribute("role")).toBe("button");
  expect(el.getAttribute("aria-label")).toBe("Biceps: 3 weekly sets, below target");
});

test("the silhouette is not interactive", () => {
  const doc = parse(figureMarkup("front", catalog, empty, settings, idle));
  expect(doc.querySelector(".sil")!.getAttribute("tabindex")).toBeNull();
});

test("markup survives a program holding a family that is no longer in the data", () => { /* renders, no throw */ });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/map.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/ui/map.ts`**

Import both files with `?raw`, parse once per module load with `DOMParser`, then clone and decorate per render. Keep the decorated document cached by view and mutate attributes on the clone so repeated renders stay cheap. `renderFigures` writes both figures into the container with their "Front" and "Back" captions.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/map.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Render the muscle map from the region svgs"
```

---

### Task 8: Controls and day columns

**Files:**
- Create: `src/ui/controls.ts`, `src/ui/days.ts`
- Test: `tests/days.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `ladder.ts`, `program.ts`, `store.clampTarget`.
- Produces:

```ts
export function controlsMarkup(settings: Settings): string;
export function dayColumnsMarkup(program: Program, catalog: Catalog, settings: Settings): string;
export function addOptionsMarkup(catalog: Catalog, settings: Settings): string;
```

Markup follows the prototype: a `data-action` attribute on every button (`days`, `template`, `clear`, `remove`, `sets`, `step`, `add`, `suggest`, `copy`) with `data-d` and `data-i` carrying the day and row index, so `main.ts` can delegate from one listener.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/days.test.ts
test("a row shows its variation name, set count, and rep range", () => {
  const doc = parse(dayColumnsMarkup([[{ family: "squat", variation: "goblet-squat", sets: 3 }]], catalog, settings));
  expect(doc.querySelector(".item .name")!.textContent).toBe("Goblet squat");
  expect(doc.querySelector(".item .meta")!.textContent).toBe("3 sets of 6–10");
});

test("the day heading counts exercises and sets", () => {
  const doc = parse(dayColumnsMarkup([[a3, b2]], catalog, settings));
  expect(doc.querySelector(".day h2 span")!.textContent).toBe("2 exercises, 5 sets");
});

test("easier is disabled on the lowest rung and harder on the highest", () => {
  const doc = parse(dayColumnsMarkup([[{ family: "squat", variation: "bodyweight-squat", sets: 3 }]], catalog,
    { ...settings, equipment: "db" }));
  expect(doc.querySelector('[data-action="step"][data-dir="-1"]')!.hasAttribute("disabled")).toBe(true);
  expect(doc.querySelector('[data-action="step"][data-dir="1"]')!.hasAttribute("disabled")).toBe(false);
});

test("the set steppers are disabled at 1 and at 8", () => { /* both ends */ });

test("an empty day invites the user to add something", () => {
  expect(parse(dayColumnsMarkup([[]], catalog, settings)).querySelector(".empty")!.textContent)
    .toBe("Add exercises below, or load a starter template.");
});

test("the add list groups families by pattern and names the level-appropriate variation", () => {
  const doc = parse(addOptionsMarkup(catalog, settings));
  expect([...doc.querySelectorAll("optgroup")].map(g => g.label)).toEqual(catalog.patternGroups);
  expect(doc.querySelector('option[value="squat"]')!.textContent).toBe("Leg press");
});

test("the add list omits families with no available rung", () => {
  const doc = parse(addOptionsMarkup(catalog, { ...settings, equipment: "bw" }));
  expect(doc.querySelector('option[value="legext"]')).toBeNull();
  expect([...doc.querySelectorAll("optgroup")].every(g => g.children.length > 0)).toBe(true);
});

test("each row carries its family id for map hover", () => {
  expect(parse(dayColumnsMarkup([[a3]], catalog, settings)).querySelector(".item")!.getAttribute("data-f")).toBe("squat");
});

test("controlsMarkup reflects the settings and marks the active day count", () => {
  const doc = parse(controlsMarkup({ ...settings, days: 2 }));
  expect(doc.querySelector('[data-action="days"][data-n="2"]')!.getAttribute("aria-pressed")).toBe("true");
  expect(doc.querySelector<HTMLInputElement>("#min")!.value).toBe("10");
});

test("every control carries an accessible name", () => { /* remove, sets, min, max, add select */ });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/days.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/ui/controls.ts` and `src/ui/days.ts`**

Pure functions returning strings, no event wiring. Escape every value interpolated into markup through a shared `escapeHtml` helper in `src/ui/html.ts`, since names come from data.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/days.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Render the settings bar and day columns"
```

---

### Task 9: Panel, styles, and the wired app

**Files:**
- Create: `src/ui/panel.ts`, `src/styles.css`
- Modify: `index.html`, `src/main.ts`
- Test: `tests/panel.test.ts`, `tests/app.test.ts`

**Interfaces:**
- Consumes: every earlier task.
- Produces:

```ts
// src/ui/panel.ts
export function legendMarkup(): string;
export function summaryMarkup(volumes: VolumeResult, catalog: Catalog, settings: Settings): string;
export function detailMarkup(selectedRegion: string | null, volumes: VolumeResult, catalog: Catalog, settings: Settings, program: Program): string;
export function gapsMarkup(volumes: VolumeResult, catalog: Catalog, settings: Settings, program: Program): string;

// src/main.ts
export function mount(root: HTMLElement): void;
```

- [ ] **Step 1: Write the failing panel tests**

```ts
// tests/panel.test.ts
test("the summary counts major groups in range", () => {
  expect(text(summaryMarkup(computeVolumes([], catalog), catalog, settings)))
    .toBe("0 of 13 major muscle groups are in your 10 to 20 weekly set range.");
});

test("with nothing selected the detail block explains the map", () => { /* mentions selecting a muscle */ });

test("selecting a region names its group, its sets, and what trains it", () => {
  const v = computeVolumes([[{ family: "squat", variation: "goblet-squat", sets: 3 }]], catalog);
  const doc = parse(detailMarkup("vastus_medialis", v, catalog, settings, program));
  expect(doc.querySelector("h3")!.textContent).toBe("Quads");
  expect(doc.textContent).toContain("3 weekly sets, below target");
  expect(doc.textContent).toContain("Goblet squat (day 1)");
  expect(doc.textContent).toContain("3 direct sets");
});

test("a region nothing trains says so and still offers a suggestion", () => {
  const doc = parse(detailMarkup("soleus", computeVolumes([[]], catalog), catalog, settings, [[]]));
  expect(doc.textContent).toContain("Nothing in this program trains it yet.");
  expect(doc.querySelector('[data-action="suggest"]')).not.toBeNull();
});

test("gaps lists major groups only, with an add button each", () => {
  const doc = parse(gapsMarkup(computeVolumes([[]], catalog), catalog, settings, [[]]));
  expect(doc.textContent).toContain("Your program is empty.");
});

test("a full program with no gaps says every major group is covered", () => { /* the three-day full-gym template */ });

test("status is never conveyed by color alone", () => {
  // every gap row and every legend entry carries its status in text
  for (const s of ["none", "low", "good", "high"] as const)
    expect(text(legendMarkup())).toContain(STATUS_TEXT[s]);
});
```

- [ ] **Step 2: Write the failing app tests**

```ts
// tests/app.test.ts
test("a first visit mounts the three-day full-gym template", () => {
  localStorage.clear();
  mount(root);
  expect(root.querySelectorAll(".day")).toHaveLength(3);
  expect(root.querySelector(".fig svg")).not.toBeNull();
  expect(root.textContent).toContain("General education, not medical advice.");
});

test("changing the day count rebuilds the template", () => {
  mount(root);
  root.querySelector<HTMLButtonElement>('[data-action="days"][data-n="2"]')!.click();
  expect(root.querySelectorAll(".day")).toHaveLength(2);
});

test("switching to bodyweight remaps every row to an available rung", () => {
  mount(root);
  setSelect(root, "#equip", "bw");
  const names = [...root.querySelectorAll(".item .name")].map(n => n.textContent);
  expect(names).not.toContain("Leg press");
  expect(names.every(Boolean)).toBe(true);
});

test("clicking a muscle opens its detail and clicking again closes it", () => { /* toggle on #lats */ });

test("enter on a focused region toggles selection and keeps focus", () => {
  mount(root);
  const el = root.querySelector<SVGElement>('[data-region="lats"]')!;
  el.focus();
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  expect(root.querySelector('[data-region="lats"]')!.classList).toContain("sel");
  expect((document.activeElement as HTMLElement).dataset.region).toBe("lats");
});

test("no element id appears twice once both figures are on the page", () => {
  mount(root);
  const ids = [...root.querySelectorAll("[id]")].map(el => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test("adding an exercise updates the map volumes", () => { /* add curl, biceps class moves off st-none */ });

test("clear empties every day and the state survives a remount", () => {
  mount(root);
  root.querySelector<HTMLButtonElement>('[data-action="clear"]')!.click();
  root.innerHTML = "";
  mount(root);
  expect(root.querySelectorAll(".item")).toHaveLength(0);
});

test("a storage failure does not stop the app rendering", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  expect(() => mount(root)).not.toThrow();
  expect(root.querySelectorAll(".day")).toHaveLength(3);
});
```

- [ ] **Step 3: Run both suites to verify they fail**

Run: `npx vitest run tests/panel.test.ts tests/app.test.ts`
Expected: FAIL

- [ ] **Step 4: Port the stylesheet**

Copy the prototype's CSS into `src/styles.css` unchanged except for these: region styling keys off the classes task 7 emits, the `.m` rules apply to the region groups, and nothing references a group id. Keep the light and dark token blocks, the `prefers-color-scheme` block guarded by `:root:not([data-theme="light"])`, the `:focus-visible` outline, the `prefers-reduced-motion` block, and the mobile breakpoints as they are. Link it from `index.html`.

- [ ] **Step 5: Implement `src/ui/panel.ts` and `src/main.ts`**

`detailMarkup` takes a **region** id and reports on that region's parent group, so clicking any quad head opens "Quads". `main.ts` holds `{ state, selectedRegion, hoveredFamily }`, mounts the shell once, and re-renders: a full render after a state change, a panel-only render after hover or selection. One delegated `click` listener reads `data-action`, one delegated `keydown` handles Enter and Space on `.m`, `mouseover` and `mouseleave` on the days column set `hoveredFamily`, and the equipment select calls `remapProgram`. Every state change calls `saveState`.

Changing the day count rebuilds from the template, discarding edits, as the prototype does. Flag this to Zack rather than changing it here.

- [ ] **Step 6: Run both suites to verify they pass**

Run: `npx vitest run tests/panel.test.ts tests/app.test.ts`
Expected: PASS

- [ ] **Step 7: Run everything**

Run: `npm run typecheck && npm test && npm run build`
Expected: typecheck clean, all suites passing, build written to `dist`.

- [ ] **Step 8: Look at it**

Start the dev server, open the app, and check by hand: all four day counts, all three equipment settings, hover highlighting on the map, clicking a muscle, a gap suggestion, the copy button, and the page at phone width in both themes. Capture a screenshot of the default view for Zack.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "Wire the panel, styles, and app together"
```

---

## Open questions for Zack

Not blockers. The plan takes the prototype's behavior in each case.

1. **Changing days per week discards the program.** The prototype rebuilds from the template. Should an edited program carry over instead, keeping the first N days when the count drops?
2. **"Each family counts once per group"** is implemented per program entry, so squat on day 1 and day 3 contributes twice. That is what the prototype does and what the volume literature means, but the wording in `CLAUDE.md` could be read as once per family per week.
3. **Remapping ties break toward the easier rung.** Dropping from a full gym to dumbbells turns a skull crusher into an overhead dumbbell extension rather than a cable pushdown that is also unavailable. Worth confirming the direction.
