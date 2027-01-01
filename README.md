# Strength program builder with a weekly muscle map

[![Tests](https://github.com/ZackGibbs/exercise-program-builder/actions/workflows/verify.yml/badge.svg)](https://github.com/ZackGibbs/exercise-program-builder/actions/workflows/verify.yml)

A free strength program builder with a muscle map that shows what a whole week
of training covers, before you lift any of it.

Live at **https://exercise-program-builder.pages.dev**. No account, no install.

[![The builder, showing a three day week with 12 of 13 major muscle groups in range and the front and back muscle map shaded by weekly sets](docs/screenshot.png)](https://exercise-program-builder.pages.dev)

## Why this exists

My wife and I wanted one thing from a training app: pick the days we can
train, pick the equipment we have, and see which muscles the week actually
reaches and which it leaves out. She trains on a cable machine at home and I
train in a gym, so it had to work for both.

The tools that showed this well kept it behind a subscription, or only showed
it after weeks of logged workouts. So I built the one we wanted. It turned out
useful enough for the two of us that I am sharing it.

## What it does

- Builds a week of 1 to 5 training days from a library of 28 movement patterns
  and 118 exercises.
- Shades a front and back muscle map by weekly sets, against a target range
  you can change.
- Lists the muscle groups that fall short, each with a one-click fix.
- Swaps every exercise to match your equipment: full gym, cable gym, dumbbells
  and bands, or bodyweight and bands.
- Steps any exercise to an easier or harder version of the same pattern.
- Links each movement to a form guide.
- Copies the week as plain text, or as a link that carries the whole program.

Your program stays in your own browser. Nothing is sent to a server, and the
pages load nothing from any other site.

## How the counting works

An exercise adds one set to each muscle group it trains directly and half a
set to each group it trains indirectly. An exercise counts once per group,
however many parts of that group it works.

Most muscle mappings trace to an open-access study, listed with each exercise
in `data/exercises.json`. The few that do not are marked draft there. The
[How this works](https://exercise-program-builder.pages.dev/how-it-works.html)
page says what each source does and does not show.

The starter weeks are arranged to cover as many muscle groups as the counting
rule allows. They have not been tested for results on real lifters.

This is general education, not medical advice.

## How it was built

I owned the product: the spec, the scope, the rules and every call on what
shipped. I wrote those down first, then built the app by directing an AI
coding agent against them, one reviewed step at a time.

- `docs/SPEC.md` says what the first version builds, and was written before any
  code.
- `.claude/CLAUDE.md` holds the standing rules the agent works under: data drives the
  app, no invented links, every muscle mapping traces to a source, no paywall.
- Each change started with a failing test. The suite now has more than 800
  tests and runs on every pull request.
- Content was reviewed by hand before it shipped. The notes for citations,
  form guide links and muscle mappings are in `docs/`.
- `docs/HANDOFF.md` is the original brief the build started from.

## Running it

It needs Node 26.

```bash
npm install
```

```bash
npm run dev
```

Other commands:

| Command | What it does |
|---|---|
| `npm run verify` | Typecheck and the full test suite |
| `npm run build` | Write the static site to `dist/` |
| `npm run check:links` | Refetch every form guide and video the data links to |

## How it is put together

A static site: Vite, TypeScript and plain DOM code, with no framework and no
backend.

| Where | What |
|---|---|
| `data/` | Exercises, muscles, starter weeks, goals and the muscle figures. The app reads everything from here, so content changes are data changes. |
| `src/model/` | The volume math, progression ladders and program edits |
| `src/ui/` | The markup for each part of the page |
| `src/*.html` | The five pages the site serves |
| `src/state/` | Saving to the browser and the shareable link |
| `tests/` | The test suite |
| `docs/` | The spec, hosting notes, credits, review notes for citations, links and muscle mappings, the design documents, and the original brief |

`docs/SPEC.md` describes what the first version builds. `docs/DEPLOY.md` covers
hosting.

## Credits and licence

The muscle figures are built from
[Open Muscle Map](https://github.com/PerspicaciousGuy/Open-Muscle-Map) by
PerspicaciousGuy, under the MIT licence. The typefaces are Barlow and Barlow
Condensed by Jeremy Tribby, under the SIL Open Font License. `docs/ATTRIBUTIONS.md`
has the details and says what was changed.

This project's own code and data are under the MIT licence, in `LICENSE`. The
third-party files above keep their own licences, which sit beside them in
`vendor/`.
