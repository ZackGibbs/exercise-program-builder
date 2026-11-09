# Per-rung form guides, 9 November 2026

**Approved by Zack on 9 November 2026 and applied.** The 11 below are in
`data/exercises.json` as `Variation.links`; the 7 duplicates were not added. The
how-to prefers a rung's own guide and falls back to the family's, and the
pattern note now appears only where the guide really is about something else.

This came out of your report that the dumbbell bench press showed a barbell
bench press guide. That is `SPEC.md`'s family-level convention working as
designed, and the how-to now says so in a line, but you also found the real gap:
Strength Level does have a page for that exact rung, and we were not using it.

## What exists

Of the 118 rungs in the catalog, **18 have their own Strength Level how to
page**. All 18 were fetched on 9 November 2026, none redirected, and every one
is titled "<Exercise> How To", which is the distinction that caught out the
first link pass.

**Seven of those 18 are already the family's guide**, because four families were
repointed this morning onto exactly those pages. Adding them as per-rung links
would store the same url twice and change nothing a reader sees: `fly` /
dumbbell fly, `shrug` / dumbbell shrug, `latraise` / dumbbell lateral raise,
`curl` / barbell curl, `legcurl` / seated leg curl, `legext` / leg extension,
`calf` / machine calf raise. **I would not add these.**

So the proposal is the other **11**, each of which points somewhere the family
guide does not.

## The 11 to approve or reject

Every row: fetched 9 November 2026, status 200, no redirect, title confirmed.
`verified_how` would read "fetched by script: live, final url matched, title
read and confirmed to be a how to page rather than a strength standards page".

| Family | Rung | Proposed url | Confirmed title | What the family guide points at instead |
|---|---|---|---|---|
| `squat` | Bodyweight squat | `/exercises/bodyweight-squat` | Bodyweight Squat How To | `/exercises/squat`, the barbell back squat |
| `squat` | Hack squat | `/exercises/hack-squat` | Hack Squat How To | same |
| `hinge` | Hex bar deadlift | `/exercises/hex-bar-deadlift` | Hex Bar Deadlift How To | `/exercises/deadlift`, the conventional pull |
| `hinge` | Sumo deadlift | `/exercises/sumo-deadlift` | Sumo Deadlift How To | same |
| `hpush` | Dumbbell bench press | `/exercises/dumbbell-bench-press` | Dumbbell Bench Press How To | `/exercises/bench-press`, the barbell press. **This is the one you found.** |
| `vpull` | Lat pulldown | `/exercises/lat-pulldown` | Lat Pulldown How To | `/exercises/pull-ups`, a different movement with the same pattern |
| `shrug` | Barbell shrug | `/exercises/barbell-shrug` | Barbell Shrug How To | `/exercises/dumbbell-shrug` |
| `curl` | Dumbbell curl | `/exercises/dumbbell-curl` | Dumbbell Curl How To | `/exercises/barbell-curl` |
| `triext` | Close grip bench press | `/exercises/close-grip-bench-press` | Close Grip Bench Press How To | `/exercises/tricep-extension` |
| `legcurl` | Lying leg curl | `/exercises/lying-leg-curl` | Lying Leg Curl How To | `/exercises/seated-leg-curl` |
| `calf` | Seated calf raise | `/exercises/seated-calf-raise` | Seated Calf Raise How To | `/exercises/machine-calf-raise` |

The strongest three are `vpull` / lat pulldown, `hpush` / dumbbell bench press
and `triext` / close grip bench press, because in each the family guide is a
genuinely different movement rather than the same lift with different
implements. Someone reading "How to do it: Lat pulldown" and being handed a
pull-up guide is the worst case in the table.

## What this does not fix

**100 of the 118 rungs still have no page of their own**, so they keep the
family guide and the pattern note. This is not a step toward per-rung links
everywhere: the pages do not exist to link to. The note earns its place either
way, which is why it shipped first.

## What it costs

`Variation.links` already exists in the data model and `SPEC.md` kept it for
exactly this, so no code changes: the how-to would prefer a rung's own link when
there is one and fall back to the family's. One test asserting that preference,
and one asserting the pattern note goes quiet for the 11.

`tests/link-shipping.test.ts` currently asserts that every variation ships zero
links, as the deferral. That assertion becomes "only these 11 carry one", listed
by name, so a twelfth cannot appear without being added deliberately.

## One caution about how this was found

Finding the 18 meant fetching 118 urls from strengthlevel.com in one pass.
Their terms say "we do not permit automated or programmatic access to our
services without explicit written authorization", while their `robots.txt` is
`User-agent: * / Allow: /`. Checking your own outbound links is not collecting
their data, and 118 requests once is not scraping in any practical sense, but
the literal conflict is real and worth knowing. I would not repeat the full
sweep casually; `npm run check:links` only touches the links we actually ship.

## What happened when it was applied

Done, and the dumbbell bench press row now shows a dumbbell bench press guide
with no pattern note, while keeping the family's video.

One thing this turned up. `npm run check:links` walked only family links, so the
moment the 11 rung links landed it reported "all 30 links still do what the data
says" while silently ignoring eleven of them. A checker that does not check
everything is worse than none, since it reports confidence it has not earned. It
walks both levels now and reports 41.
