# Exercise catalog, equipment and how-to guidance

Design document. Written 7 Nov 2026. Approved by Zack before implementation.

## Intent

Three things came up together and turn out to share one data file, so they are
designed together and built in order.

Someone looking at an exercise row today has no way to find out how to perform
the movement. Zack wants that fixed, for two different moments: planning the
week the night before, and standing in the gym with a phone. He has said
explicitly that he does not want to author any content himself, which rules out
hand-written form cues and leaves outbound links to other people's material.

Separately, the catalog cannot reproduce an ordinary real routine. Zack's own
three day program was used as the test case, and five of its twenty one
exercises have no home in the catalog. His wife trains on a Speediance Gym
Monster 2, which no equipment setting reaches.

Finally, two pieces of the interface are doing a poor job. The weekly target
control asks for a number in units most people do not think in, and the muscle
bars show how many sets a muscle gets but not how often it is trained.

## Goals

- The builder can reproduce a normal three day program without gaps in the catalog.
- Every exercise row offers a route to finding out how to perform the movement.
- A Speediance or comparable cable gym is a first class equipment choice.
- Well evidenced compound lifts are visibly marked as the defaults to build around.
- The volume target stops asking for a number cold.
- The map panel shows training frequency alongside training volume.

## Non-goals

- Per variation links. SPEC.md asks for these and v1 now does links per family instead. See "Changes to SPEC.md".
- A goal preset shaped like Zack's routine. He asked for the exercises to exist, not for his split to ship as a preset.
- A suspension trainer equipment code. The cable face pull stands in for a TRX face pull.
- Hosting, embedding or rehosting any third party video or image.
- Workout logging, or anything tracking change over time.

## Anti-goals

Things that would make this a failure even if it worked.

- Any copy that reads as a medical, injury, rehab or posture claim. The frequency grid in particular must report counts, not prescribe them.
- Any claim that a core lift is proven superior to its alternatives. The evidence supports these as well studied, high return compound movements. It does not support "optimal".
- A link that was never fetched, or whose `verified_on` date was invented.
- Exercise or muscle content hard coded into a component instead of living in `data/*.json`.
- A badge, grid or chart that conveys status by colour alone.

## Constraints

These come from `CLAUDE.md` and apply to every piece below.

- Data drives the app. All exercise, muscle and equipment content lives in `data/*.json`.
- Never invent URLs. Every link is fetched and confirmed live, recorded with a `verified_on` date, and approved by Zack before it ships. Link out only. Do not embed, download or rehost.
- Every muscle mapping and programming rule traces to a citation in the family's `citations` array. Anything uncited is marked draft.
- Volume math is unchanged: a family counts 1 set toward a group if any primary region belongs to it, 0.5 if only secondary regions do, counted once per entry per group.
- No paywall, Pro gate, trial, price or ads anywhere in this work.
- Copy style: plain verbs, sentence case, no em dashes in UI copy, docs or commit messages.
- Accessibility floor: keyboard operable, visible focus, status never by colour alone, light and dark themes, works on a phone.
- No logins. State stays in `localStorage` wrapped in try/catch, plus the shareable URL.
- Commit after each completed step.

## Build order

The pieces are listed in the order they should be built. The how-to links come
last on purpose: every variation added by pieces 1 and 2 needs a link, and the
fetching and verifying should happen once over a settled catalog.

---

## 1. Exercise catalog additions

### Three new variations

Inserted into existing families, keeping each ladder ordered easiest to hardest.

Positions are exact and chosen deliberately. See "Why the positions are exact"
under piece 2.

| Family | New variation | Equipment | Insert at index |
|---|---|---|---|
| `lunge` | Walking lunge | `db` | 1, after split squat |
| `curl` | Hammer curl | `db` | 2, after dumbbell curl |
| `curl` | Preacher curl | `bb` | 4, after incline dumbbell curl |

Resulting `curl` ladder: band curl, dumbbell curl, hammer curl, incline dumbbell
curl, preacher curl, barbell curl, cable curl.

Resulting `lunge` ladder: split squat, walking lunge, dumbbell reverse lunge,
Bulgarian split squat.

### One new family: trunk flexion

The core section currently holds `antiext` (anti extension) and `antirot` (anti
rotation) only. There is no family for trunk flexion, which is what a hanging
leg raise and a weighted sit-up actually are. The muscle model already covers it
and needs no change.

```
id:                 trunkflex
group:              Core and carries
reps:               8–15
primary_regions:    [rectus_abdominis]
secondary_regions:  [obliques, rectus_femoris]
citations:          []
mapping_status:     draft
```

`rectus_femoris` sits in the quads group and carries the hip flexion. Variations,
easiest to hardest:

1. Crunch (`bw`)
2. Hanging knee raise (`bw`)
3. Hanging leg raise (`bw`)
4. Weighted sit-up (`db`)
5. Cable crunch (`cable`)

`mapping_status` is `draft` until the mapping traces to a citation, per the
standing rule. Finding that citation is piece 4 of HANDOFF.md and is not in scope
here.

### Consequences the builder must handle

`trunkflex` appears in the add exercise dropdown and becomes a candidate in
`suggestFor` for the abs group. It is in no template and no goal, so no starter
program changes and no goal volume recalibration is needed from this piece
alone. Piece 2 is a different story.

---

## 2. Speediance and the missing cable rungs

### What the Speediance is

A Speediance Gym Monster 2 is a freestanding all in one home gym using
electromagnetic resistance through cables rather than a weight stack, with a
bench and a bar attachment. Functionally it reaches what a cable machine reaches,
plus barbell-pattern pressing and hinging on its bench. It has no fixed dumbbells
and no barbell.

Note on sourcing: the specifications above come from vendor marketing and
affiliate reviews, not primary documentation. They are good enough to decide
which equipment codes the choice maps to, which is all this design needs. Nothing
in the shipped app states a specification of the machine.

### The design

Equipment works in two layers. `EquipmentCode` is an abstract capability a
variation needs (`bw`, `band`, `db`, `bb`, `machine`, `cable`). `EquipmentChoice`
is what the user says they own, and `EQUIPMENT_SETS` in `src/model/ladder.ts`
maps one to the other.

Add a fourth choice:

```ts
speediance: ["bw", "band", "cable"]
```

Label: "Cable gym or Speediance". No new equipment code, and no vendor name in
the data model. `data/equipment.json` describes codes, not choices, so it is
untouched.

Bodyweight and bands are included deliberately, which means this choice can
offer a pull-up, a parallel bar dip, a Nordic curl and a Copenhagen plank, none
of which the Gym Monster itself provides. That is accepted: the label names a
class of setup rather than one product, a commercial cable gym has a pull-up bar,
and the bodyweight movements are all doable beside the machine. Dropping `bw`
would cost the choice six families outright, which is a worse trade. A Speediance
owner who cannot do a given rung steps the ladder with the existing Easier
button.

### Why this is not a one line change

With only the mapping added, a Speediance owner would get a push-up from the
`hpush` family, because its only pressing rungs are dumbbell and barbell. Same
for `hinge`, which would offer a single-leg bodyweight hinge and no Romanian
deadlift. The Gym Monster does both of those well. Seven families need a cable
rung before the choice is honest:

| Family | New cable variation | Insert at index |
|---|---|---|
| `squat` | Cable squat | 2, after goblet squat |
| `hinge` | Cable Romanian deadlift | 1, after single-leg hip hinge |
| `hipthrust` | Cable hip thrust | 3, after dumbbell hip thrust |
| `hpush` | Cable chest press | 3, after dumbbell bench press |
| `incline` | Cable incline press | 1, after decline push-up |
| `vpush` | Cable overhead press | 1, after pike push-up |
| `vpull` | Cable lat pulldown | 2, after lat pulldown |

The remaining families fall back acceptably on this setting: `lunge`, `dip`,
`backext`, `adductor`, `antiext`, `calf` and `legcurl` all reach a bodyweight or
band rung. Exactly two stay out of reach and that is accepted: `legext` is
machine only and `carry` is dumbbell only. Programs drop what the equipment
cannot reach, which is existing behaviour, and both of those appear alongside
three to six other entries in every template and goal that uses them, so no day
empties.

### Why the positions are exact

`pickVariation` spreads the starting level across whatever rungs the equipment
reaches:

```ts
Math.min(rungs.length - 1, Math.round(((rungs.length - 1) * (level - 1)) / 2))
```

The index is derived from the ladder's length, so inserting a rung anywhere can
change which variation an existing user gets, on every equipment choice, not just
the new one. `DEFAULT_SETTINGS` is full gym at level 2, so this lands squarely on
the out of the box program.

The positions in both tables above were chosen by simulating the real formula
against the real data. With them, across all three existing equipment choices and
all three levels, exactly two picks change:

| Equipment | Family | Before | After |
|---|---|---|---|
| full | `hinge` | Barbell Romanian deadlift | Dumbbell Romanian deadlift |
| db | `curl` | Dumbbell curl | Hammer curl |

Both are benign, and both are arguably better defaults for someone who has
described themselves as having some experience. Levels 1 and 3 are untouched
everywhere. Any builder who moves a rung from the stated index must re-run that
comparison, because a different position reopens the drift.

### What this piece does not change

Volume. `computeVolumes` works from the family's primary and secondary regions
and the entry's set count. The variation is not an input to it, so changing which
rung is picked cannot move any group's weekly sets. No goal recalibration is
needed, and `data/goals.json` should not need editing in this piece.

`tests/goals.test.ts` remains the safety net for the properties that do matter:
no group above the weekly maximum, no major group untrained from two days up,
every goal filling every day. Note that it hardcodes
`const EQUIPMENT = ["full", "db", "bw"]`, so `speediance` gets no coverage until
it is added to that list. Add it.

A new equipment choice widens the `EquipmentChoice` union, which `sanitizeState`
in `src/state/store.ts` validates against. Widening a valid enum does not
invalidate stored state, so `STATE_VERSION` does not need a bump.

---

## 3. The core lift badge

### What it is

Seven families are marked as the well evidenced compound movements a program is
built around. The badge reads "Core lift". The row is tinted. This is Option A
from the mockups.

The seven: `squat`, `hpush`, `incline`, `hpull`, `vpull`, `dip`, `hinge`.

Deliberately excluded, and considered: `hipthrust` (strong recent evidence, but
reads as a glute specialist rather than a staple), `vpush` (the vertical press,
left out to keep the set to Zack's six plus the hinge), `lunge` (well studied but
serves as an accessory).

### Why the flag is on the family, not the variation

The ladder picks a variation from level and equipment. A level 1 lifter's push
row says "Push-up". Flagging the family means the badge says *this movement
pattern is the thing to build around*, and whatever rung currently fits the
person sits underneath it. Flagging a variation would mean the badge vanishes for
beginners, which inverts the message.

### The data

A boolean `core_lift` on `Family`, defaulting to false when absent. Parsed in
`src/data/catalog.ts` alongside the other family fields.

### The claim problem

A core lift designation is a programming rule, so the standing rule requires a
citation. Until each of the seven traces to one, the badge is draft: the
`_note` in `data/exercises.json` records that the designation is hand-curated and
not yet cited, in the same style as `data/goals.json`.

The copy must survive scrutiny. "Core lift" and "build around these" are
defensible. "Proven best", "scientifically optimal" and anything comparative are
not.

The explanatory paragraph goes in the "How the map counts sets" disclosure that
already exists in the panel in `src/main.ts`, not on a How this works page. That
page is SPEC.md's evidence layer and HANDOFF.md prompt 5, and it does not exist
yet. Nothing in this work should depend on building it. The paragraph says what
the badge means and what it does not: that these are the most studied, highest
return compound patterns, not that they beat the alternatives for any given
person. It moves to the evidence page when that page is built.

### What it does not do

The badge does not change what the builder picks, what any template or goal
contains, or any volume arithmetic. Those seven families are already in most
templates. This is labelling only.

---

## 4. Training intensity, replacing the weekly target boxes

### The problem

The current control is two number inputs reading "Weekly target per muscle: 10 to
20 sets", sitting at the same visual weight as days per week and equipment. It
asks for a decision in units most people do not think in, and most people should
not change it.

### The design

Replace the two boxes with a single select labelled "Training intensity", and put
the numbers underneath as a sentence rather than a question. This is Option A
with Option B's sentence as the hint.

| Preset | min | max |
|---|---|---|
| Build muscle (default) | 10 | 20 |
| Keep what I have | 6 | 10 |
| Push hard | 15 | 25 |
| Custom | reveals the two existing number inputs |

Hint text underneath, in two parts, because only the first may carry the user's
numbers:

> Shading each muscle against 10 to 20 sets a week.
> Most research on muscle growth lands in the 10 to 20 range.

The first line takes the live `min` and `max`. The second is fixed copy and
always says 10 to 20, whatever the user has chosen. Attaching "the range most
research lands on" to whatever numbers happen to be selected would make the app
assert that research supports 6 to 10, or 15 to 25, which it does not and which
the anti-goals rule out. Keep the two clauses apart.

All preset values sit inside the existing `MIN_TARGET` of 1 and `MAX_TARGET` of
60, so `clampTarget` needs no change.

### Making Custom reachable

Deriving the preset purely from `min` and `max` does not work: selecting Custom
at the default 10 and 20 would re-derive "Build muscle" on the next render and
the number inputs would vanish before anything could be typed.

So `Settings` gains one field:

```ts
intensity: "build" | "maintain" | "push" | "custom"
```

Selecting a preset sets both `intensity` and the matching `min` and `max`.
Selecting Custom sets `intensity` only and reveals the two existing inputs, which
continue to write `min` and `max` through `clampTarget` exactly as they do now.

`sanitizeState` must treat the field as optional: absent or unrecognised means
`"build"`. That tolerance is what keeps `STATE_VERSION` at 4, so programs saved
before this change still load. Do not bump the version, and do not reject old
state for lacking the field.

`tests/serializable-state.test.ts` pins the state shape and will need
`"intensity"` added to its field list, as it did for `figure` and `goal`.

### What it must keep doing

`min` and `max` still draw the target band on the bars and decide which major
groups `gapsFor` reports as under target. None of that behaviour changes.

---

## 5. Frequency grid

### What it is

A small table in the map panel, under the volume bars: major muscle groups down
the side, days across the top, a filled cell where that day trains that group,
and the day count at the end of each row.

Volume says how many sets a muscle gets. This says how many days. They are
different training variables and the second one is invisible today. On Zack's
routine it shows hamstrings trained on one day of three, which the bars report as
5.0 sets without making the cause obvious.

### Rules

- A day counts as training a group if that day gives it any sets at all, primary or secondary. This matches how the volume math counts.
- Major groups only, matching the rule that minor groups shade the map but never trigger gap warnings.
- The count is rendered as text. No status colour, no threshold, no warning state. Reporting a count is description; colouring it amber is a prescription, and prescribing a frequency needs a citation we do not yet have.
- Proper table semantics with row and column headers, and a text equivalent for each cell so the grid is not conveying its content by fill alone.

### Where the claim goes

A short paragraph on frequency goes in the same existing "How the map counts
sets" disclosure in `src/main.ts`, citing Schoenfeld, Ogborn and Krieger 2016,
which SPEC.md already names as a source. The grid itself makes no claim.

---

## 6. How-to guidance

Built last, over a settled catalog.

### Granularity: per family

One or two links per family, 23 families, not per variation. Zack chose this over
roughly 105 per variation links, because he approves every one personally and
family level keeps that tractable. The squat links cover goblet squat, leg press
and front squat alike.

This reverses a line in SPEC.md. See "Changes to SPEC.md".

### The data

Add `links: Link[]` to `Family`. The `Link` type already exists and needs no
change:

```ts
interface Link { title: string; url: string; source: string; type: "video" | "article"; verified_on: string; }
```

`Variation.links` stays on the type and stays empty. Per variation links are
deferred, not deleted, and the field is where they will go.

### The interface

Option A from the mockups. Every exercise row carries a "How" link. Clicking it
opens a panel containing three things:

1. The figure with that family's primary regions outlined solid and secondary regions dashed. This reuses the hover state that already exists in `src/ui/map.ts`.
2. One plain sentence naming the muscles the movement trains, generated from the family's regions. Not authored per exercise.
3. The one or two links, each showing its title, its source and the date it was verified.

Items 1 and 2 need no approval and are useful on their own, so every row carries
a How link from the moment the panel exists. Only the third item is conditional:
a family with no approved link opens a panel showing the figure and the sentence,
with no links section at all. A row never shows a guess, and the panel never
appears empty.

This also means the piece can be built and shipped before any link is approved,
and the links fill in behind it as Zack works through them.

Links open in a new tab with `rel="noopener noreferrer"` and fire the
`outbound_link_clicked` analytics event, which is already one of the seven
monetization hooks in MONETIZATION.md.

### The sourcing process

This is the part that takes Zack's time, and it cannot be delegated.

1. Candidate sources, from SPEC.md's allowlist: NSCA exercise technique videos, ExRx.net, Stronger By Science, Squat University, Alan Thrall, Jeff Nippard.
2. Search, then fetch each candidate and confirm it is live and actually demonstrates that movement pattern.
3. Record title, url, source, type and `verified_on` into `data/link-candidates.json`, which is a staging file and not loaded by the app.
4. Present the full list to Zack for approval.
5. Only approved links move into `data/exercises.json`.

Nothing reaches `exercises.json` unapproved. Nothing is fetched once and assumed
live later.

---

## Changes to SPEC.md

Three edits, to be made as part of this work.

1. Under "Form explainer links", "Each variation (not just each family)" becomes one or two links per family, with per variation links named as deferred. The rest of that section, including the allowlist and the verification process, stands.
2. The "What it is" paragraph still says "1 to 4 day per week". It is 1 to 5 and has been since the five day change. Stale line, fix in passing.
3. Add to the v1 list: the Speediance equipment choice, the trunk flexion family, the core lift badge, the training intensity control and the frequency grid.

## Left to the builder

- Exact copy for the three preset labels, beyond the constraint that none may read as a promise.
- Exact wording of the generated muscle sentence in the how-to panel.
- Where the frequency grid sits relative to the gaps panel within the map column.
- Whether the how-to panel is a drawer, a popover or an inline expansion, provided it is keyboard operable and does not cover the week.
- Test structure, beyond the requirement that each piece is built test first and the existing goal volume assertions keep passing.
- Whether `core_lift` parsing defaults to false on absence or requires the field on every family.

## Reviewer check

A fresh engineer read the first draft of this document without seeing the
conversation behind it, and raised six places where a wrong guess would have
mattered. All six were settled in this revision rather than passed to Zack. For
the record, the calls made:

1. The first draft said piece 2 risked volume drift and named goal recalibration as the fix. That was wrong, and the reviewer caught it. Volume is computed from the family's regions, so the picked variation cannot affect it. The real risk was the default program changing, which is now pinned by exact insertion indices and reduced to two benign picks.
2. `speediance` was missing from the hardcoded equipment list in `tests/goals.test.ts`. Added.
3. The first draft said `legcurl` was unreachable on a Speediance. It is not; it has two bodyweight rungs. Corrected, and the unreachable list is now `legext` and `carry` only.
4. Pieces 3 and 5 both leaned on a How this works page that does not exist. Both paragraphs now go in the "How the map counts sets" disclosure already in `src/main.ts`, so nothing here depends on building that page.
5. The hint sentence would have claimed research support for whatever numbers the user picked. Split into a live line and a fixed line.
6. Custom was unreachable under a derived-only preset. `Settings` now gains a tolerant optional `intensity` field, which keeps `STATE_VERSION` at 4.
7. The how-to panel would have been suppressed entirely by the absence of an approved link. The figure and the muscle sentence need no approval, so only the links section is conditional and the piece can ship ahead of approvals.

## Open and explicitly deferred

- Citations for the seven core lift designations, and for the trunk flexion mapping. Both ship as draft. This is HANDOFF.md prompt 4.
- Per variation links.
- An affiliate entry for cable gym equipment. The hook exists in `data/equipment.json` and stays null.
- Letting a goal prefer machine rungs so an experienced lifter keeps the leg press. Raised earlier, still unanswered, not in scope here.
