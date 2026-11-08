# Exercise catalog, equipment and how-to guidance implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the builder reproduce an ordinary real routine, reach a cable home gym, mark the compound lifts worth building around, and give every exercise row a route to finding out how to perform it.

**Architecture:** Six tasks, each landing data in `data/*.json` first and the interface that reads it second. No change to the volume math, the state version, or the program model. New rendering lives in its own `src/ui/*.ts` module rather than growing `panel.ts`.

**Tech Stack:** Vite, TypeScript, vanilla DOM, Vitest with jsdom. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-07-exercise-catalog-and-how-to-design.md`

**Branch:** cut a feature branch before Task 1. The repository is currently on `main` with unpushed commits; do not implement on `main`.

## Global Constraints

- Data drives the app. Exercise, muscle and equipment content lives in `data/*.json`. Never hard-code exercise or muscle content in components.
- Never invent URLs. Every link is fetched and confirmed live, recorded with a `verified_on` date, and approved by Zack before it ships. Link out only; never embed, download or rehost.
- Every muscle mapping and programming rule traces to a citation in the family's `citations` array. Anything uncited is marked draft.
- Volume math is unchanged: 1 set to a group if any primary region belongs to it, 0.5 if only secondary regions do, counted once per entry per group.
- No paywall, Pro gate, trial, price or ads anywhere in this work.
- Copy style: plain verbs, sentence case, no em dashes in UI copy, docs or commit messages.
- Accessibility: keyboard operable, visible focus, status never conveyed by colour alone, light and dark themes, works on a phone.
- No medical, injury, rehab or posture claims. No claim that a core lift beats its alternatives.
- `STATE_VERSION` stays at 4. No task may bump it.
- Commit after each completed task.
- Verify with `npm run verify` (typecheck plus full suite). Single file: `npx vitest run tests/<file>`.

## Review Focus

Input classes the spec implies that no task's happy path exercises. Each has a test assigned to the task that owns the code.

1. Switching equipment to `speediance` from a full gym program: `remapProgram` drops `legext` and `carry`, and the removal notice count must match what actually went. Test in Task 2.
2. The frequency grid on an empty program, and on a program whose entries all name families the catalog no longer has. Test in Task 5.
3. A family object with no `core_lift` key at all, which is every family in the file today. The parser must default rather than throw. Test in Task 3.
4. State saved before this work: version 4, no `intensity` key. It must load and default, not be rejected, or every existing user loses their program. Test in Task 4.
5. A link whose `verified_on` is an empty string. The panel must not render a dangling "verified on" with nothing after it. Test in Task 6.

---

### Task 1: Catalog additions

**Files:**
- Modify: `data/exercises.json`
- Modify: `SPEC.md` (the "What it is" paragraph still says "1 to 4 day per week"; it is 1 to 5)
- Test: `tests/catalog-additions.test.ts` (create)

**Interfaces:**
- Consumes: nothing.
- Produces: family id `trunkflex`; variation ids `walking-lunge`, `hammer-curl`, `preacher-curl`, `crunch`, `hanging-knee-raise`, `hanging-leg-raise`, `weighted-sit-up`, `cable-crunch`.

- [ ] **Step 1: Write the failing tests**

```ts
test("the lunge ladder puts the walking lunge between split squat and reverse lunge", () => {
  expect(catalog.familyById.get("lunge")?.variations.map((v) => v.id)).toEqual([
    "split-squat", "walking-lunge", "dumbbell-reverse-lunge", "bulgarian-split-squat",
  ]);
});

test("the curl ladder gains hammer and preacher in order", () => {
  expect(catalog.familyById.get("curl")?.variations.map((v) => v.id)).toEqual([
    "band-curl", "dumbbell-curl", "hammer-curl", "incline-dumbbell-curl",
    "preacher-curl", "barbell-curl", "cable-curl",
  ]);
});

test("trunk flexion maps to the abs, with the obliques and hip flexors helping", () => {
  const family = catalog.familyById.get("trunkflex");
  expect(family?.primary_regions).toEqual(["rectus_abdominis"]);
  expect(family?.secondary_regions).toEqual(["obliques", "rectus_femoris"]);
  expect(family?.mapping_status.startsWith("draft")).toBe(true);
});

test("trunk flexion ladder runs easiest to hardest", () => {
  expect(catalog.familyById.get("trunkflex")?.variations.map((v) => v.id)).toEqual([
    "crunch", "hanging-knee-raise", "hanging-leg-raise", "weighted-sit-up", "cable-crunch",
  ]);
});

test("the abs gap can be fixed with trunk flexion", () => {
  const ids = suggestFor("abs", emptyProgram(3), catalog, settings).map((f) => f.id);
  expect(ids).toContain("trunkflex");
});
```

Every existing variation id quoted above was checked against `data/exercises.json` on 7 Nov 2026 and is exact.

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/catalog-additions.test.ts`
Expected: FAIL, ladders not matching and `trunkflex` undefined.

- [ ] **Step 3: Add the three variations to `data/exercises.json`**

| Family | Variation | id | equipment | insert at index |
|---|---|---|---|---|
| `lunge` | Walking lunge | `walking-lunge` | `db` | 1 |
| `curl` | Hammer curl | `hammer-curl` | `db` | 2 |
| `curl` | Preacher curl | `preacher-curl` | `bb` | 4 |

Each new variation carries `"links": []`.

- [ ] **Step 4: Add the `trunkflex` family to `data/exercises.json`**

```
id: trunkflex, group: "Core and carries", reps: "8–15"
primary_regions: ["rectus_abdominis"]
secondary_regions: ["obliques", "rectus_femoris"]
citations: [], mapping_status: "draft: hand-curated, needs citations"
```

Variations in order, each with `"links": []`: Crunch (`bw`), Hanging knee raise (`bw`), Hanging leg raise (`bw`), Weighted sit-up (`db`), Cable crunch (`cable`). Place the family after `antirot` so the core families sit together.

- [ ] **Step 5: Run the tests and the suite**

Run: `npm run verify`
Expected: new tests PASS, existing suite still green.

- [ ] **Step 6: Fix the stale line in `SPEC.md`**

"builds a 1 to 4 day per week strength program" becomes "1 to 5".

- [ ] **Step 7: Commit**

```bash
git add data/exercises.json tests/catalog-additions.test.ts SPEC.md
git commit -m "Add walking lunge, hammer and preacher curls, and a trunk flexion family"
```

---

### Task 2: Cable rungs and the Speediance equipment choice

**Files:**
- Modify: `data/exercises.json`
- Modify: `src/types.ts` (`EquipmentChoice`)
- Modify: `src/model/ladder.ts` (`EQUIPMENT_SETS`, `EQUIPMENT_NAMES`)
- Modify: `src/state/store.ts` (whatever validates `equipment`)
- Modify: `src/ui/controls.ts` (`EQUIPMENT_OPTIONS`)
- Modify: `tests/goals.test.ts:10` (`const EQUIPMENT`)
- Test: `tests/speediance.test.ts` (create)

**Interfaces:**
- Consumes: Task 1's ladders.
- Produces: `EquipmentChoice` gains `"speediance"`; `EQUIPMENT_SETS.speediance = ["bw", "band", "cable"]`; `EQUIPMENT_NAMES.speediance = "cable gym or Speediance"`.

- [ ] **Step 1: Write the failing tests**

The first one is the important one: it pins the only two picks allowed to change.

```ts
test("adding cable rungs moves only two picks on the existing equipment choices", () => {
  const moved: string[] = [];
  for (const equipment of ["full", "db", "bw"] as EquipmentChoice[]) {
    for (const level of [1, 2, 3] as Level[]) {
      for (const family of catalog.families) {
        const got = pickVariation(family, equipment, level)?.id ?? null;
        const was = BEFORE[`${equipment}:${level}:${family.id}`] ?? null;
        if (was !== null && got !== was) moved.push(`${equipment}:${level}:${family.id}`);
      }
    }
  }
  expect(moved.sort()).toEqual(["db:2:curl", "full:2:hinge"]);
});

test("the two picks that moved land where we expect", () => {
  expect(pickVariation(catalog.familyById.get("hinge")!, "full", 2)?.id)
    .toBe("dumbbell-romanian-deadlift");
  expect(pickVariation(catalog.familyById.get("curl")!, "db", 2)?.id).toBe("hammer-curl");
});

test("a cable gym reaches every family but the leg extension and the carry", () => {
  const out = catalog.families
    .filter((f) => pickVariation(f, "speediance", 2) === null)
    .map((f) => f.id);
  expect(out.sort()).toEqual(["carry", "legext"]);
});

test("switching to a cable gym drops only what it cannot reach", () => {
  const full = buildFromGoal(catalog, { ...settings, equipment: "full", days: 5 });
  const before = full.flat().length;
  const after = remapProgram(full, catalog, "speediance");
  const dropped = full.flat().filter((e) => ["legext", "carry"].includes(e.family)).length;
  expect(after.flat().length).toBe(before - dropped);
  expect(after).toHaveLength(5);
  for (const day of after) expect(day.length).toBeGreaterThan(0);
});

test("stored state naming a cable gym survives a round trip", () => {
  const stored = { ...DEFAULT_SETTINGS, equipment: "speediance", version: STATE_VERSION, program: [[], [], []] };
  expect(sanitizeState(stored, catalog)?.equipment).toBe("speediance");
});
```

`BEFORE` is a fixture the implementer generates once from the current `data/exercises.json`, before Step 3, by walking the same three loops and writing the result to the top of the test file as a literal. It is the regression baseline and must be captured before the data changes.

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/speediance.test.ts`
Expected: FAIL, `"speediance"` not assignable to `EquipmentChoice`.

- [ ] **Step 3: Add the seven cable variations to `data/exercises.json`**

Each carries `"links": []`. Indices are exact; moving one reopens the pick drift the first test pins.

| Family | Variation | id | insert at index |
|---|---|---|---|
| `squat` | Cable squat | `cable-squat` | 2 |
| `hinge` | Cable Romanian deadlift | `cable-romanian-deadlift` | 1 |
| `hipthrust` | Cable hip thrust | `cable-hip-thrust` | 3 |
| `hpush` | Cable chest press | `cable-chest-press` | 3 |
| `incline` | Cable incline press | `cable-incline-press` | 1 |
| `vpush` | Cable overhead press | `cable-overhead-press` | 1 |
| `vpull` | Cable lat pulldown | `cable-lat-pulldown` | 2 |

- [ ] **Step 4: Widen `EquipmentChoice` and add the equipment set**

`src/types.ts`: `EquipmentChoice` gains `"speediance"`.
`src/model/ladder.ts`: `EQUIPMENT_SETS.speediance = ["bw", "band", "cable"]`, `EQUIPMENT_NAMES.speediance = "cable gym or Speediance"`.
`src/ui/controls.ts`: add `["speediance", "Cable gym or Speediance"]` to `EQUIPMENT_OPTIONS`, after "Full gym".
`src/state/store.ts`: extend whatever list validates `equipment` so the new choice is accepted.

- [ ] **Step 5: Add `"speediance"` to the equipment list in `tests/goals.test.ts:10`**

This is what gives the new choice goal coverage: no group over the weekly maximum, no major group untrained from two days up, every day filled.

- [ ] **Step 6: Run the full suite**

Run: `npm run verify`
Expected: PASS. If a goal test fails, the cause is a day emptying on the new choice, not volume. Volume cannot move here, because `computeVolumes` reads the family's regions and never the variation. Do not edit `data/goals.json` to chase a volume failure; find the real cause first.

- [ ] **Step 7: Commit**

```bash
git add data/exercises.json src tests
git commit -m "Add cable rungs and a cable gym equipment choice"
```

---

### Task 3: The core lift badge

**Files:**
- Modify: `data/exercises.json` (seven families, plus the `_note`)
- Modify: `src/types.ts` (`Family`)
- Modify: `src/data/catalog.ts` (`parseFamily`)
- Modify: `src/ui/days.ts` (`rowMarkup`)
- Modify: `src/styles.css`
- Modify: `src/main.ts` (the "How the map counts sets" disclosure)
- Test: `tests/core-lift.test.ts` (create)

**Interfaces:**
- Consumes: nothing from Tasks 1 and 2.
- Produces: `Family.core_lift: boolean`, false when the key is absent.

- [ ] **Step 1: Write the failing tests**

```ts
test("marks exactly the seven core lift families", () => {
  const flagged = catalog.families.filter((f) => f.core_lift).map((f) => f.id).sort();
  expect(flagged).toEqual(["dip", "hinge", "hpull", "hpush", "incline", "squat", "vpull"]);
});

test("a family with no core_lift key is not a core lift", () => {
  const raw = { muscles: musclesJson, exercises: oneFamilyWithoutTheKey, templates: templatesJson };
  expect(buildCatalog(raw).families[0]?.core_lift).toBe(false);
});

test("a core lift row carries the badge in words, not only in colour", () => {
  const markup = parse(dayColumnsMarkup([[{ family: "squat", variation: "leg-press", sets: 3 }]], catalog, settings));
  expect(markup.querySelector(".item .badge")?.textContent).toBe("Core lift");
});

test("an accessory row carries no badge", () => {
  const markup = parse(dayColumnsMarkup([[{ family: "latraise", variation: "dumbbell-lateral-raise", sets: 3 }]], catalog, settings));
  expect(markup.querySelector(".item .badge")).toBeNull();
});

test("the badge changes no program the builder produces", () => {
  const plain = buildCatalog({ muscles: musclesJson, exercises: withoutAnyFlags, templates: templatesJson, goals: goalsJson });
  for (const days of [1, 2, 3, 4, 5] as DayCount[]) {
    expect(buildFromGoal(catalog, { ...settings, days }))
      .toEqual(buildFromGoal(plain, { ...settings, days }));
  }
});
```

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/core-lift.test.ts`
Expected: FAIL, `core_lift` not a property of `Family`.

- [ ] **Step 3: Add `core_lift: boolean` to `Family` and parse it**

In `parseFamily`, read `o.core_lift` as a boolean, defaulting to `false` when the key is absent. Do not throw on absence; every family in the file lacks it today.

- [ ] **Step 4: Set `"core_lift": true` on the seven families**

`squat`, `hpush`, `incline`, `hpull`, `vpull`, `dip`, `hinge`. Extend the `_note` in `data/exercises.json` to record that the designation is hand-curated and not yet traced to a citation, in the same style as the note in `data/goals.json`.

- [ ] **Step 5: Render the badge in `rowMarkup`**

A `<span class="badge">Core lift</span>` beside the exercise name when `family.core_lift`. Add `.badge` and a `.item.core` row tint to `src/styles.css`, both readable in light and dark themes. The text is the status; the tint is decoration.

- [ ] **Step 6: Add the explanatory paragraph to `src/main.ts`**

Inside the existing "How the map counts sets" `<details>` block. It says these are the most studied, highest return compound patterns, and that the badge does not claim they beat the alternatives for any given person. No comparative language.

- [ ] **Step 7: Run the full suite**

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add data/exercises.json src tests
git commit -m "Mark seven families as core lifts and badge them in the day columns"
```

---

### Task 4: Training intensity, replacing the weekly target boxes

**Files:**
- Modify: `src/types.ts` (`Settings`)
- Modify: `src/state/store.ts` (`DEFAULT_SETTINGS`, `sanitizeState`)
- Modify: `src/ui/controls.ts`
- Modify: `src/main.ts` (change handler)
- Modify: `src/styles.css`
- Modify: `tests/serializable-state.test.ts:22`, `tests/store.test.ts:37`
- Test: `tests/intensity.test.ts` (create)

**Interfaces:**
- Consumes: nothing.
- Produces: `Settings.intensity: Intensity` where `type Intensity = "build" | "maintain" | "push" | "custom"`; `INTENSITY_PRESETS: Record<Exclude<Intensity, "custom">, { min: number; max: number }>` exported from `src/state/store.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test("the presets carry the ranges the design fixes", () => {
  expect(INTENSITY_PRESETS).toEqual({
    build: { min: 10, max: 20 },
    maintain: { min: 6, max: 10 },
    push: { min: 15, max: 25 },
  });
});

test("defaults to building muscle", () => {
  expect(DEFAULT_SETTINGS.intensity).toBe("build");
  expect(DEFAULT_SETTINGS.min).toBe(10);
  expect(DEFAULT_SETTINGS.max).toBe(20);
});

test("state saved before this change still loads", () => {
  const { intensity, ...old } = { ...DEFAULT_SETTINGS, version: STATE_VERSION, program: [[], [], []] };
  expect(sanitizeState(old, catalog)?.intensity).toBe("build");
});

test("an intensity we do not ship falls back rather than rejecting the program", () => {
  const stored = { ...DEFAULT_SETTINGS, intensity: "beast", version: STATE_VERSION, program: [[], [], []] };
  expect(sanitizeState(stored, catalog)?.intensity).toBe("build");
});

test("the state version does not move", () => {
  expect(STATE_VERSION).toBe(4);
});

test("custom keeps the numbers and shows the boxes", () => {
  const markup = parse(controlsMarkup({ ...settings, intensity: "custom", min: 12, max: 18 }));
  expect(markup.querySelector<HTMLInputElement>("#min")?.getAttribute("value")).toBe("12");
  expect(markup.querySelector("#max")).not.toBeNull();
});

test("a preset hides the boxes", () => {
  const markup = parse(controlsMarkup({ ...settings, intensity: "build" }));
  expect(markup.querySelector("#min")).toBeNull();
});

test("the research line never takes the user's numbers", () => {
  const markup = parse(controlsMarkup({ ...settings, intensity: "maintain", min: 6, max: 10 }));
  expect(markup.textContent).toContain("Shading each muscle against 6 to 10 sets a week.");
  expect(markup.textContent).toContain("Most research on muscle growth lands in the 10 to 20 range.");
});
```

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/intensity.test.ts`
Expected: FAIL, `INTENSITY_PRESETS` not exported.

- [ ] **Step 3: Add the type, the presets and the default**

`Intensity` in `src/types.ts`, `Settings.intensity: Intensity`, `INTENSITY_PRESETS` and `intensity: "build"` in `src/state/store.ts`.

- [ ] **Step 4: Make `sanitizeState` tolerant**

An absent or unrecognised `intensity` becomes `"build"`. It must not reject the state. Leave `STATE_VERSION` at 4.

- [ ] **Step 5: Replace the control in `src/ui/controls.ts`**

A `<select id="intensity">` labelled "Training intensity" with options "Build muscle", "Keep what I have", "Push hard", "Custom". Below it two hint lines: the first takes the live `min` and `max`, the second is the fixed sentence above. The existing `#min` and `#max` inputs render only when `intensity === "custom"`, unchanged otherwise.

- [ ] **Step 6: Handle the change in `src/main.ts`**

A branch for `target.id === "intensity"`: set `state.intensity`, and for a named preset also set `state.min` and `state.max` from `INTENSITY_PRESETS`. Custom leaves the numbers alone. The existing `#min` and `#max` branch keeps using `clampTarget`.

- [ ] **Step 7: Update the two shape-pinning tests**

`tests/serializable-state.test.ts:22` gains `"intensity"` in its sorted field list. `tests/store.test.ts:37` gains `intensity: "build"` in the defaults assertion.

- [ ] **Step 8: Run the full suite**

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src tests
git commit -m "Replace the weekly target boxes with a training intensity preset"
```

---

### Task 5: Frequency grid

**Files:**
- Create: `src/model/frequency.ts`
- Create: `src/ui/frequency.ts`
- Modify: `src/main.ts` (a `#frequency` block in the panel, rendered from `renderPanel`)
- Modify: `src/styles.css`
- Test: `tests/frequency.test.ts` (create)

**Interfaces:**
- Consumes: `Catalog`, `Program`.
- Produces: `trainingDays(program: Program, catalog: Catalog): Record<string, number[]>` from `src/model/frequency.ts`, group id to sorted day indices, major groups only; `frequencyMarkup(program: Program, catalog: Catalog): string` from `src/ui/frequency.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test("a day counts once however many exercises hit the group", () => {
  const program = [[
    { family: "squat", variation: "leg-press", sets: 3 },
    { family: "lunge", variation: "walking-lunge", sets: 3 },
  ]];
  expect(trainingDays(program, catalog).quads).toEqual([0]);
});

test("a group trained only indirectly still counts the day", () => {
  const program = [[{ family: "hpush", variation: "push-up", sets: 3 }]];
  expect(trainingDays(program, catalog).triceps).toEqual([0]);
});

test("reports only major groups", () => {
  const program = [[{ family: "carry", variation: "farmer-carry", sets: 2 }]];
  expect(Object.keys(trainingDays(program, catalog))).not.toContain("forearms");
});

test("an empty program renders a message, not an empty table", () => {
  const markup = parse(frequencyMarkup([[], [], []], catalog));
  expect(markup.querySelector("table")).toBeNull();
  expect(markup.textContent).toContain("Add exercises");
});

test("entries naming families the catalog lost are ignored", () => {
  const program = [[{ family: "no-such-family", variation: "x", sets: 3 }]];
  expect(() => frequencyMarkup(program, catalog)).not.toThrow();
  expect(parse(frequencyMarkup(program, catalog)).querySelector("table")).toBeNull();
});

test("each row states its day count in words", () => {
  const program = [[{ family: "squat", variation: "leg-press", sets: 3 }], []];
  expect(parse(frequencyMarkup(program, catalog)).textContent).toContain("1 day");
});

test("the grid is a table with headers both ways", () => {
  const markup = parse(frequencyMarkup([[{ family: "squat", variation: "leg-press", sets: 3 }]], catalog));
  expect(markup.querySelector("th[scope='col']")).not.toBeNull();
  expect(markup.querySelector("th[scope='row']")).not.toBeNull();
});
```

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/frequency.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `trainingDays` in `src/model/frequency.ts`**

For each day, for each entry whose family the catalog knows, add that day index to every major group reached by a primary or secondary region. Same reachability rule as `computeVolumes`, but counting days rather than sets, so a day appears at most once per group.

- [ ] **Step 4: Implement `frequencyMarkup` in `src/ui/frequency.ts`**

A `<table>` with a column per day and a row per major group that the program trains, each cell marked trained or not with a text equivalent for assistive technology, and the day count rendered as text at the end of the row. No status colour, no threshold, no warning state. A program with no recognised entries returns the "Add exercises" message instead of a table.

- [ ] **Step 5: Render it in the panel**

Add a `#frequency` block to the shell in `src/main.ts`, below the volume summary, filled from `renderPanel`. Add a short paragraph on frequency, citing Schoenfeld, Ogborn and Krieger 2016, to the existing "How the map counts sets" disclosure.

- [ ] **Step 6: Run the full suite**

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src tests
git commit -m "Show how often each muscle is trained, not just how much"
```

---

### Task 6: How-to panel and link staging

**Files:**
- Create: `src/ui/howto.ts`
- Create: `data/link-candidates.json` (staging only, never imported by the app)
- Modify: `src/types.ts` (`Family.links`)
- Modify: `src/data/catalog.ts` (`parseFamily`)
- Modify: `src/ui/days.ts` (`rowMarkup`)
- Modify: `src/main.ts` (click handler, `#howto` block, figure outlining)
- Modify: `src/styles.css`
- Modify: `SPEC.md` ("Form explainer links")
- Test: `tests/howto.test.ts` (create)

**Interfaces:**
- Consumes: `Family.core_lift` from Task 3 shares `rowMarkup`; keep both in the row.
- Produces: `Family.links: Link[]`, empty when absent; `muscleSentence(family: Family, catalog: Catalog): string` and `howToMarkup(familyId: string | null, catalog: Catalog): string` from `src/ui/howto.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
test("every row offers a how-to, even with no links approved yet", () => {
  const markup = parse(dayColumnsMarkup([[{ family: "squat", variation: "leg-press", sets: 3 }]], catalog, settings));
  expect(markup.querySelector('[data-action="howto"][data-f="squat"]')).not.toBeNull();
});

test("the sentence names the muscles the family trains", () => {
  const sentence = muscleSentence(catalog.familyById.get("squat")!, catalog);
  expect(sentence).toContain("Quads");
  expect(sentence).toContain("Glutes");
  expect(sentence).toContain("Adductors");
});

test("a family with no approved link still opens a useful panel", () => {
  const markup = parse(howToMarkup("squat", catalog));
  expect(markup.textContent).toContain("Quads");
  expect(markup.querySelector(".links")).toBeNull();
});

test("an approved link renders its title, source and date", () => {
  const markup = parse(howToMarkup("squat", withLinks));
  const link = markup.querySelector<HTMLAnchorElement>(".links a");
  expect(link?.getAttribute("target")).toBe("_blank");
  expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
  expect(markup.textContent).toContain("Verified 7 Nov 2026");
});

test("a link with no verified date says nothing rather than a dangling label", () => {
  const markup = parse(howToMarkup("squat", withUndatedLink));
  expect(markup.textContent).not.toContain("Verified");
  expect(markup.querySelector(".links a")).not.toBeNull();
});

test("opening a how-to reports an outbound click when the link is followed", () => {
  // follows the pattern in tests/analytics-wiring.test.ts
  expect(events).toContainEqual(["outbound_link_clicked", { family: "squat" }]);
});
```

`withLinks` and `withUndatedLink` are catalogs built with `buildCatalog` from a copy of the exercises data with links added to `squat`, in the style of the fixtures already in `tests/catalog.test.ts`.

- [ ] **Step 2: Run the tests and watch them fail**

Run: `npx vitest run tests/howto.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Add `links` to `Family` and parse it**

`parseFamily` reads `o.links` with the existing `parseLink`, defaulting to `[]` when absent. `Variation.links` stays on the type and stays empty; per variation links are deferred, not deleted.

- [ ] **Step 4: Implement `muscleSentence` and `howToMarkup` in `src/ui/howto.ts`**

`muscleSentence` builds one plain sentence from the family's primary and secondary region groups, naming the primaries first and the secondaries as helping. It is generated, never authored per exercise.

`howToMarkup` returns the panel: the sentence, then a `.links` list of the family's links with title, source and "Verified <date>". A family with no links renders no `.links` element at all. A link with an empty `verified_on` renders without the verified line. A null `familyId` returns the resting state.

- [ ] **Step 5: Add the How control to `rowMarkup` and wire it in `src/main.ts`**

A `<button class="mini" data-action="howto" data-f="...">How</button>` in the row's control strip, beside Easier and Harder. In `main.ts` hold a `howToFamily: string | null`, set it on the `howto` action, render `howToMarkup` into a `#howto` block in the panel, and pass it to `renderFigures` in place of `hoveredFamily` while it is set, so the figure outlines that family's regions. The panel sits in the aside and never covers the day columns.

- [ ] **Step 6: Fire the analytics event**

Follow the existing `track` pattern in `src/main.ts`. `outbound_link_clicked` fires when a link in the how-to panel is followed, not when the panel opens. The event is already named in MONETIZATION.md hook 3.

- [ ] **Step 7: Create `data/link-candidates.json`**

A staging file with a `_note` saying it is not loaded by the app and that nothing moves into `data/exercises.json` without Zack approving it. One entry per family, each an empty candidate list to be filled during sourcing. Add no URLs in this task.

- [ ] **Step 8: Update `SPEC.md`**

Under "Form explainer links", replace "Each variation (not just each family)" with one or two links per family, and name per variation links as deferred. Keep the allowlist and the verification process as they are. Add the Speediance equipment choice, the trunk flexion family, the core lift badge, the training intensity control and the frequency grid to the "New in v1" list.

- [ ] **Step 9: Run the full suite**

Run: `npm run verify`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add data src tests SPEC.md
git commit -m "Add a how-to panel to every exercise row"
```

---

## After the plan

Link sourcing is a separate piece of work and not a task here. It runs after Task 6: fetch candidates from the SPEC.md allowlist, confirm each is live and demonstrates that movement, record them in `data/link-candidates.json` with `verified_on`, present the full list to Zack, and move only approved links into `data/exercises.json`. The panel ships useful before any of that lands.

Finish with superpowers:finishing-a-development-branch.
