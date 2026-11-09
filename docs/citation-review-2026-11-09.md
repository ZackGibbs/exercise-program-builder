# Citation review, second pass, 9 November 2026

**Approved by Zack on 9 November 2026 and applied.** The three citations below
and the `squat` addition are now in `data/exercises.json`. `legext`, `antirot`
and `backext` carry `mapping_status: "cited: primary regions traced to the
sources listed"`. The four remaining families stay draft, and their status now
says why rather than claiming the work is pending.

This pass covers the seven families still carrying `"citations": []`, including
`antirot`, which the first pass missed entirely.

## How this pass differed

The first pass searched one muscle-plus-EMG query per family and kept returning
clinical and surgical papers. This pass searched by exercise name instead
(Roman chair, side bridge, pec deck, shrug, pushdown), then by training outcome
rather than activation, and for three families it also searched PubMed as a
whole rather than only the open-access subset, to find out whether a good source
exists at all and is simply paywalled. That last step is what turned up the
strongest candidate in this pass.

## Proposed citations

| Family | Citation | What it actually supports | Confidence |
|---|---|---|---|
| `legext` | PMC13215645, Hypertrophic effects of single versus multi-joint exercise, a direct comparison between knee extension and leg press | MRI muscle volume of 17 lower-limb muscles after 12 weeks, knee extension on one leg against leg press on the other, 17 untrained adults. Knee extension grew all four quadriceps heads; the rectus femoris grew 13.2% with knee extension against 1.1% with leg press. Covers all three primary regions directly, by hypertrophy rather than activation. | Strong |
| `antirot` | PMC4922527, Muscle activation among supine, prone and side position exercises with and without a Swiss ball | Surface EMG of upper and lower rectus abdominis, external and internal obliques and lumbar paraspinals across 10 exercises in 18 adults. The side bridge on toes is the side plank in our ladder, and external oblique activity in it was significantly greater than in the crunch or the sit-up. Covers the `obliques` primary and the `rectus_abdominis` secondary. **Does not cover the Pallof press rungs and does not measure the `glute_med` secondary.** | Good |
| `backext` | PMC4339128, Comparison of the isolated contraction ratios of the hip extensors and erector spinae muscles during different back extension exercises | T7 erectors, L3 erectors and gluteus maximus measured across three back extension exercises in 12 males. The full text names exercise 3 as the Roman chair trunk extension, which is the 45 degree back extension in our ladder. Covers the `erectors` primary and the `glute_max` secondary. **Measures no hamstrings**, so two of the three secondaries are uncovered, and it reports contribution ratios rather than normalised amplitudes. | Partial |

## The one that needed your decision: left draft

**Zack's decision, 9 November 2026: leave `triext` draft.** The paper below is
not open access, so it is not cited and the triceps family keeps an empty
`citations` array. Recorded here so the next search does not go looking for a
source that was already found and deliberately not used.

`triext` has an excellent source that is **not open access**:

**PMID 35819335**, Maeo et al. 2023, "Triceps brachii hypertrophy is
substantially greater after elbow extension training performed in the overhead
versus neutral arm position", European Journal of Sport Science 23(7),
doi 10.1080/17461391.2022.2100279.

Cable elbow extensions, one arm overhead and one neutral, 70% of 1RM, twice a
week for 12 weeks, 21 adults, with MRI muscle volume of the long head, the
lateral and medial heads, and the whole triceps. Every head grew in both
positions. It covers `triext`'s only primary region directly, by hypertrophy,
using the exact movement our ladder rungs perform, and it is also the evidence
for the overhead dumbbell extension rung existing at all.

CLAUDE.md says to prefer open-access sources, not to require them. The abstract
is free to read on PubMed; the full text is behind the journal's paywall. Asked
and answered: leave it draft. So `triext` joins `fly`, `shrug` and `reardelt` as
a family whose mapping is informed judgment, and the reason is on record.

## Also worth adding to a family that is already cited

`squat` was recorded on 8 November as Partial, because PMC6714362 measures
quadriceps and hamstrings and **does not measure the glutes at all**, leaving the
`glute_max` primary uncovered. PMC13215645 above partly fills that gap: the leg
press grew the gluteus maximus 15.4% and the adductor magnus 6.2%, while knee
extension grew neither. That is direct evidence for the `glute_max` primary and
the `adductors` secondary, for the leg press and hack squat rungs specifically
rather than for the barbell squat.

Proposed: add it as a second citation on `squat` and move that family's note
from Partial to Good.

## Still nothing, and now with a reason

**`fly`.** The only paper that measures anything during a dumbbell fly in a
healthy trained population is PMC7706677, which measures the three deltoid
portions and **never measures the pectoralis major**. It would cover the
`front_delts` secondary while leaving both primaries uncovered, which is
backwards for a citation. The other hit measures the fly in people with scapular
dyskinesis, a clinical population. Recommend permanent draft.

**`shrug`.** The shrug literature is almost entirely scapular kinematics in
rehabilitation, plus one paper on the shrug phase of the power clean. Nothing
measures the loaded shrug as upper trapezius training. Recommend permanent
draft.

**`reardelt`.** PMC7706677 does measure the posterior deltoid, and found the
lateral raise activates it more than the bench press, fly or shoulder press. But
not one of those four is a rear delt exercise, and none of our rungs (band pull
apart, reverse dumbbell fly, cable face pull) appears in it. Citing it would
imply the mapping was checked when it was not. Rejected; stays draft.

## One thing this pass nearly got wrong

A search for elbow extensor hypertrophy returned PMC12621570, "Partial range,
full gains? ... on elbow flexor hypertrophy". It matched on range-of-motion
language and is about preacher curls, the opposite muscle. It was read and
discarded. Title matching is not reading, and two of the seven families here
were only ruled out by reading the abstract.

## What I would do next

Done. `legext`, `antirot` and `backext` moved off draft, `squat` carries its
second citation, and `tests/citations.test.ts` now lists 22 cited families and 4
draft ones, which still accounts for all 26.

The copy change went with it. The four draft families no longer read
`"draft: hand-curated, needs citations"`, which claimed work that is finished.
Each now says its own reason, and `triext`'s names the paper and the paywall, so
a later search does not rediscover it and assume it was missed.

What is left on the citation layer: the two mapping questions from the 8
November review. Whether to add wrist extension and tibialis families or stop
drawing regions nothing trains, and whether `vpush`'s `serratus` and `triceps`
secondaries and `antiext`'s `obliques` and `serratus` need sources of their own.
Both are mapping decisions rather than searches.
