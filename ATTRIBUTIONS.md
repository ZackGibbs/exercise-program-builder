# Attributions

## Anatomy artwork: Open Muscle Map

The front and back figures in `data/body-*.svg` are built from **Open Muscle Map**
by PerspicaciousGuy.

- Source: https://github.com/PerspicaciousGuy/Open-Muscle-Map
- Vendored at: `vendor/open-muscle-map/` (the unmodified `male-muscle-map.svg`
  and `female-muscle-map.svg`, plus the project's `LICENSE`)
- Licence: MIT, Copyright (c) 2026 PerspicaciousGuy. The full text is in
  `vendor/open-muscle-map/LICENSE` and must travel with any copy of this project.
- Retrieved and licence confirmed: 2026-11-06

The MIT licence permits commercial use and modification, which is what
`CLAUDE.md` requires before an open source body map may be used here.

### What we changed

`tools/build-anatomy.mjs` rebuilds our four figures from the two vendored files.
It does not redraw anything. It:

- splits their single square canvas, which holds both views side by side, into
  one file per view on our 200x384 canvas
- renames their muscle ids to our region ids from `data/muscles.json`
- cuts two of their panels, because each carries more than one of our regions:
  `pectoralis_major` becomes our upper and mid chest, and the second of their
  three back `trapezius` panels becomes our mid traps and our lower traps
- folds the tissue we do not count (sartorius, iliotibial tract, iliopsoas,
  tensor fasciae latae, patella, patellar tendon, popliteal region, achilles
  tendon, fibularis group, sternocleidomastoid) into the silhouette, so the body
  stays whole and only the regions we count are selectable
- strips their fills and tone gradients, so our own status colours and textures
  apply

Run `npm run build:anatomy` to regenerate. The output is committed, so the app
never depends on the build step at runtime.

### What the upstream project says about its own artwork

Recorded here because it is relevant to anyone reusing this repository, and
because it was weighed before adopting the artwork:

> It started from an AI-generated reference image, which was traced into clean
> vector paths, smoothed, split into individually named panels

and

> there is no guarantee that the artwork is free of third-party material, so it
> is provided as is, without warranty.

The project also states that for the male map "14 of 37 catalog entries are
source-backed, 6 partly verified, 16 likely and 1 uncertain (brachialis)", that
the female map's anatomy "was not checked against [the sources] separately", and
that the shapes are "a stylized fitness-app diagram, not a dissection-grade
atlas". Our own mapping work in `data/muscles.json` and `data/exercises.json`
carries its own citations and does not rest on theirs.

## Typefaces

Barlow and Barlow Condensed are served from Google Fonts, which discloses the
visitor's IP address and browser to Google. See `privacy.html`. Self-hosting
them is a known outstanding task.
