# Mapping review, 9 November 2026

**Question 1 approved by Zack on 9 November 2026 and applied.** A wrist
extension family and a tibialis raise family are now in `data/exercises.json`,
so every drawn region can be trained and the catalog holds 28 families.
`data/muscles.json` is untouched and no figure was edited.

**Question 2 approved by Zack on 9 November 2026 and applied.** The overhead
press carries three citations now and the plank family two. The plank family no
longer claims the serratus, which stays reachable through the overhead press.

This takes up the two mapping questions left open by the 8 November citation
review. The first is a product decision and needs you. The second turned out to
be three quarters answerable by searching, so most of it is now a proposal
rather than a question.

## Question 1: regions nothing can train

### What the data actually says

Two of the 30 regions are named by no family at all, as primary or secondary, so
they can never leave "Not trained" however someone builds their week:

| Region | Group | Group is | Siblings in that group |
|---|---|---|---|
| `forearm_extensors` | `forearms` | minor | `forearm_flexors`, trained by `carry` and five families as secondary |
| `tibialis` | `shins` | minor | none, so the whole group is dead, not just the region |

Three more are never any family's primary but are reachable as secondary, which
is a different thing and not a problem: `serratus` (`vpush`, `antiext`),
`lower_traps` (`vpull`) and `teres_infraspinatus` (`vpull`, `hpull`,
`reardelt`).

### What it costs today

Nothing numerically. Gap warnings, the frequency grid and the "N of 13 major
muscle groups" headline all filter on `group.major` (`src/model/program.ts:132`,
`src/ui/frequency.ts`, `src/ui/panel.ts:36`), and both groups are minor. No set
count, no warning and no headline changes either way.

**Correction, after driving the built app on 9 November.** The paragraph below
overstated half of this. A region's aria label reports its *group's* weekly
sets, not the region's (`src/ui/map.ts`, which reads `volumes.byGroup`). So
`forearm_extensors` never read "not trained" in a week that trained the
forearms at all: it shaded and announced the forearm flexors' volume while
nothing in the catalog trained the extensors. That is a quieter fault than a
dead stop and arguably a worse one, because it reads as trained. Only
`tibialis`, alone in the `shins` group, behaved the way the paragraph below
describes. Both are fixed by the same change.

The cost is on the map, and it is an accessibility cost rather than a cosmetic
one. Every drawn region gets `tabindex="0"`, `role="button"` and an aria label
(`src/ui/map.ts:111`). So a keyboard user tabbing the figure reaches two stops
that read "Shin: 0 weekly sets, not trained" and "Forearm extensors: 0 weekly
sets, not trained" in every program the builder can produce. They are not
broken, they are dead ends, and the accessibility floor in CLAUDE.md is the
reason I would not leave that as it is.

### The two options are not the same size

**Adding two families is a data-only change.** A wrist extension family and a
tibialis raise family, three rungs each, in `data/exercises.json`. The one real
cost is links: SPEC.md requires one form guide per family, fetched and confirmed
live, recorded with `verified_on`, and approved by you. Strength Level has a
wrist curl page; a tibialis raise page is less certain, and a family with no
approved link shows nothing rather than a guess, which the spec already allows
for hip abduction.

**Removing two regions is an illustration change.** `tibialis` is a `<g>` in both
front figures and `forearm_extensors` is a `<g>` in both back figures. The map
iterates the regions in `muscles.json` and styles what it finds, so dropping a
region there does not remove the shape: it leaves a group drawn with its
authored fill and no status, which will read as a patch of the wrong colour in
both themes. Doing it properly means editing all four SVGs, which is the
original anatomy work, and it is a one-way door.

### What I recommend, and what was done

**Add the two families.** This is what Zack approved. What shipped:

| Family | Group | Rungs | Primary | Citation |
|---|---|---|---|---|
| `wristext` | Arms | band, dumbbell, cable, barbell reverse wrist curl | `forearm_extensors` | PMC11740565 |
| `tibraise` | Leg accessories | bodyweight, band, weighted, cable | `tibialis` | PMC4481534 |

Each ladder carries a band or bodyweight rung, so both families are reachable
under every equipment choice including bodyweight and Speediance. Neither is in
any starter template or goal program, so no default week changed: the regions
became reachable, not automatic.

Both citations were found for this change rather than carried over.
PMC11740565 measures extensor carpi radialis brevis and extensor carpi ulnaris
during resisted wrist extension at 75% of maximum strength in 40 healthy upper
limbs, which is the movement these rungs perform, though it reports activity at
a fixed torque rather than a training effect, and its framing is tendon load
rather than training. Partial. PMC4481534 trained 22 healthy recreationally
active men for ten weeks and found tibialis anterior **muscle volume
increased**, which is hypertrophy evidence for loaded dorsiflexion, on a
custom apparatus rather than our exact rung. Good.

Neither family carries a form link. `/exercises/reverse-wrist-curl` and
`/exercises/wrist-curl` both redirect to a strength standards page, which
teaches nothing, and Strength Level has no tibialis raise or dorsiflexion page
at all. Checked 9 November 2026. That is the hip abduction precedent exactly,
so both joined `NO_FORM_PAGE` in `tests/link-shipping.test.ts` and their rows
show no guide rather than a guess. If you want videos for them, that is a
separate search and a separate approval.

### The reasoning, as it stood before the decision

**Add the two families.** The map's whole claim is that it shows what a week of
training works, and a region drawn but unreachable is a small lie in a picture
whose honesty is the product. Adding keeps the invariant that every drawn region
can be trained, which is testable; removing trades a data edit for an anatomy
edit and makes the figure less of a body. Neither choice moves a single set
count, so this is about what the figure promises, not about programming.

If you would rather not grow the catalog in v1, the honest fallback is **keep
drawing them and keep them out of the tab order**, which is a small change in
`map.ts` rather than in the SVGs: a region no family names gets no `tabindex`
and no `role="button"`, so it still shades the figure but stops presenting
itself as something you can inspect. That is reversible the moment a family
names it.

Either way I would add the test, because the invariant is the thing worth
pinning:

- every region in `muscles.json` is named by at least one family, or
- every region not named by any family is excluded from the tab order,

whichever you pick. Right now neither is true and nothing catches it.

## Question 2: the four uncited secondaries

`vpush` claims `serratus` and `triceps`, and `antiext` claims `obliques` and
`serratus`, which their current citations do not cover. Searching found sources
for three of the four.

| Family and region | Citation | What it actually supports | Confidence |
|---|---|---|---|
| `vpush` → `triceps` | PMC13551356, High-density surface EMG excitation in front vs back overhead press prime movers | HD-sEMG of anterior, lateral and posterior deltoid, upper trapezius, pectoralis major and **triceps brachii** in 14 resistance trained men at 8RM. Triceps excitation was substantially greater in the back press during the descending phase (ES 2.01). Directly covers the `triceps` secondary for the barbell overhead press rung. | Strong |
| `vpush` → `serratus` | PMC9781216, The effect of the weight and type of equipment on shoulder and back muscle activity during the overhead press, preliminary report | sEMG of anterior and posterior deltoid, upper and lower trapezius, **serratus anterior** and spinal erectors across kettlebell and dumbbell overhead presses at 6 kg and 70% 1RM, 20 subjects. Covers the `serratus` secondary for the dumbbell rung. **It is a preliminary report and found no significant differences between implements**, so it evidences that the serratus works in the press, not how much. | Partial |
| `antiext` → `obliques` | PMC7345922, Core muscle activity during physical fitness exercises, a systematic review | PRISMA review of EMG in six core muscles, rectus abdominis and both obliques among them, across core fitness exercises in healthy adults. Covers the **plank** and the **roll-out**, two of this family's four rungs, and reinforces the `rectus_abdominis` primary as well. The broadest source proposed for this family. | Strong |
| `antiext` → `serratus` | none | Searched the plank, the prone bridge, the roll-out and scapular activation. Everything that measures the serratus measures it during a push-up plus, a protraction drill or the gymnastics support scale, or in people with scapular dyskinesis. Nothing measures it during a plank, dead bug, hollow hold or roll-out in a healthy population. | Nothing |

### What I recommend, and what was done

Added the three. For the fourth, **dropped `serratus` from `antiext`'s secondary
regions** rather than carry it uncited. The serratus does stabilise the scapula
in a plank, which is why it was put there, but after two passes there is no
source for it, the region is in a minor group so the half set it contributes
changes no warning or headline, and `vpush` keeps the serratus reachable either
way. Carrying a claim no source covers is the thing the citation work has been
trying to stop.

Dropping it changed no set count: the serratus is its own minor group, so the
half set it contributed never reached a gap warning or the headline. Four tests
in `tests/citations.test.ts` pin the result, including one asserting the
serratus is still reachable, so a later edit cannot quietly orphan the region
that question 1 was about.

### One thing worth noticing, not a proposal

PMC9781216 also measures the **lower trapezius** during the overhead press, and
`vpush` does not claim `lower_traps`. That region is currently nobody's primary
and only `vpull`'s secondary. Adding it to `vpush` would be evidenced by the
same paper, but it is a mapping addition rather than an answer to this question,
and it does not touch question 1, since `lower_traps` is already reachable.
Mentioning it so the next pass does not treat it as an oversight.

## What is left

Both questions are settled and applied. What this did not touch:

- `lower_traps` in the overhead press, noted above. Evidenced by PMC9781216 and
  still not claimed, deliberately.
- The four permanently draft families, which stay as they are.
- Videos for `wristext` and `tibraise`, which would be a separate search and a
  separate approval. Their rows show no guide today, like hip abduction.
