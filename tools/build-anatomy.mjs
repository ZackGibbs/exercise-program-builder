// Builds data/body-<sex>-<view>.svg from the vendored Open-Muscle-Map artwork.
//
// The artwork is third party: vendor/open-muscle-map, MIT, see ATTRIBUTIONS.md.
// This script is ours. Run it with `npm run build:anatomy` after touching the
// vendored files or the mapping below; the generated SVGs are committed so the
// app never depends on the build step at runtime.
//
// What it has to reconcile:
//   * Their canvas is one 1254x1254 square holding both views side by side.
//     Ours is one file per view on a 200x384 canvas.
//   * Their panels nest two transforms, a translate+scale on the <g> and a
//     second translate on the <path>. A point maps as gt + gs * (pt + point).
//     Dropping either one shifts the panel without any error.
//   * Their muscle set is not ours. Twenty-six regions map one to one; two of
//     their panels carry three of our regions between them and get cut.
//   * Anything of theirs we do not track (sartorius, the iliotibial tract, the
//     patella, and so on) is folded into the silhouette, so the body stays
//     whole and only the regions we count are selectable.
import { readFileSync, writeFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const SEXES = ["male", "female"];
/** Their view name on the left, ours on the right. */
const VIEWS = { front: "front", rear: "back" };

/** Their muscle id -> our region id. Anything absent becomes silhouette. */
const DIRECT = {
  front: {
    trapezius: "upper_traps",
    anterior_deltoid: "front_delts",
    lateral_deltoid: "side_delts",
    serratus_anterior: "serratus",
    biceps_brachii: "biceps",
    brachialis: "brachialis",
    forearm_flexors: "forearm_flexors",
    rectus_abdominis: "rectus_abdominis",
    external_oblique: "obliques",
    hip_adductors: "adductors",
    rectus_femoris: "rectus_femoris",
    vastus_lateralis: "vastus_lateralis",
    vastus_medialis: "vastus_medialis",
    gastrocnemius: "gastrocnemius",
    tibialis_anterior: "tibialis",
  },
  rear: {
    lateral_deltoid: "side_delts",
    posterior_deltoid: "rear_delts",
    posterior_rotator_cuff: "teres_infraspinatus",
    latissimus_dorsi: "lats",
    triceps_brachii: "triceps",
    forearm_extensors: "forearm_extensors",
    erector_spinae: "erectors",
    external_oblique: "obliques",
    gluteus_maximus: "glute_max",
    gluteus_medius: "glute_med",
    biceps_femoris: "hams_lateral",
    medial_hamstrings: "hams_medial",
    gastrocnemius: "gastrocnemius",
    soleus: "soleus",
  },
};

/**
 * Panels that hold more than one of our regions and have to be cut.
 * `at` is a fraction of the panel's own height, so the cut lands in the same
 * anatomical place on the male and female figures even though they differ.
 */
const SPLITS = {
  // The clavicular head is the upper third of the pec; the sternocostal head
  // is the rest. One panel, two regions.
  "front/pectoralis_major": { at: 0.34, above: "chest_upper", below: "chest_mid" },
  // Their trapezius panel 02 runs from the scapular spine to the mid back,
  // which is our mid traps and our lower traps in one shape.
  "rear/trapezius/02": { at: 0.5, above: "mid_traps_rhomboids", below: "lower_traps" },
};
/** Their trapezius panels on the back that are wholly upper traps. */
const REAR_TRAP_UPPER = new Set(["01", "03"]);

// ------------------------------------------------------------------ geometry

const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;

/** Absolute M/C/Z only, which is all this artwork uses. */
function parsePath(d) {
  const out = [];
  for (const m of d.matchAll(/([MCZmcz])([^MCZmcz]*)/g)) {
    const cmd = m[1];
    const args = (m[2].match(NUM) || []).map(Number);
    if (cmd === "Z" || cmd === "z") out.push(["Z", []]);
    else if (cmd === "M" || cmd === "m") {
      out.push(["M", args.slice(0, 2)]);
      for (let i = 2; i < args.length; i += 2) out.push(["L", args.slice(i, i + 2)]);
    } else for (let i = 0; i < args.length; i += 6) out.push(["C", args.slice(i, i + 6)]);
  }
  return out;
}

function xform(el) {
  const t = el.getAttribute("transform") || "";
  const tr = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)\s*\)/.exec(t);
  const sc = /scale\(\s*(-?[\d.]+)\s*\)/.exec(t);
  return { tx: tr ? +tr[1] : 0, ty: tr ? +tr[2] : 0, s: sc ? +sc[1] : 1 };
}

/** The group places and scales the panel; the path carries an offset inside it. */
function compose(g, p) {
  const a = xform(g);
  const b = xform(p);
  return { tx: a.tx + a.s * b.tx, ty: a.ty + a.s * b.ty, s: a.s * b.s };
}

const apply = (segs, { tx, ty, s }) =>
  segs.map(([c, a]) => [c, a.map((v, i) => v * s + (i % 2 === 0 ? tx : ty))]);

/** Sample a segment list into a closed point list. */
function flatten(segs, n = 14) {
  const pts = [];
  let cur = [0, 0];
  let start = [0, 0];
  for (const [c, a] of segs) {
    if (c === "M") { cur = start = [a[0], a[1]]; pts.push(cur); }
    else if (c === "L") { cur = [a[0], a[1]]; pts.push(cur); }
    else if (c === "C") {
      const [x0, y0] = cur;
      for (let k = 1; k <= n; k++) {
        const t = k / n, u = 1 - t;
        pts.push([
          u ** 3 * x0 + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t ** 3 * a[4],
          u ** 3 * y0 + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t ** 3 * a[5],
        ]);
      }
      cur = [a[4], a[5]];
    } else cur = start;
  }
  return pts;
}

const bboxOf = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])),
  x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])),
});

/** Sutherland-Hodgman against one horizontal half plane. */
function clipHalf(poly, yCut, keepAbove) {
  const inside = (p) => (keepAbove ? p[1] <= yCut : p[1] >= yCut);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (yCut - a[1]) / (b[1] - a[1]);
      out.push([a[0] + t * (b[0] - a[0]), yCut]);
    }
  }
  return out;
}

const r1 = (v) => Math.round(v * 10) / 10;
const toPathData = (segs) =>
  segs.map(([c, a]) => (c === "Z" ? "Z" : c + a.map(r1).join(" "))).join("");
const polyToPath = (pts) =>
  pts.length < 3 ? "" : `M${pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join("L")}Z`;

// --------------------------------------------------------------------- build

function build(sex, theirView, ourView) {
  const src = readFileSync(`vendor/open-muscle-map/${sex}-muscle-map.svg`, "utf8");
  const doc = new JSDOM(src, { contentType: "image/svg+xml" }).window.document;
  const root = doc.getElementById(`${sex}-${theirView}`);
  if (!root) throw new Error(`no group ${sex}-${theirView}`);

  // Collect every panel once, in their coordinate space.
  const panels = [];
  for (const g of root.children) {
    const muscle = g.getAttribute("data-muscle-id");
    const suffix = (g.getAttribute("id") || "").split("-").pop();
    for (const p of g.children) {
      if (p.tagName !== "path") continue;
      panels.push({ muscle, suffix, segs: apply(parsePath(p.getAttribute("d") || ""), compose(g, p)) });
    }
  }

  // Fit the whole figure into our canvas, preserving aspect, centred, with a
  // four unit margin top and bottom.
  const all = panels.flatMap((p) => flatten(p.segs, 8));
  const b = bboxOf(all);
  const s = 376 / (b.y1 - b.y0);
  const fit = { s, tx: (200 - (b.x1 - b.x0) * s) / 2 - b.x0 * s, ty: 4 - b.y0 * s };

  const regions = new Map();
  const silhouette = [];
  const add = (id, d) => {
    if (!d) return;
    if (!regions.has(id)) regions.set(id, []);
    regions.get(id).push(d);
  };

  for (const panel of panels) {
    const segs = apply(panel.segs, fit);
    const { muscle, suffix } = panel;

    if (!muscle) { silhouette.push(toPathData(segs)); continue; }

    // Back trapezius is three panels carrying three different regions.
    if (theirView === "rear" && muscle === "trapezius" && REAR_TRAP_UPPER.has(suffix)) {
      add("upper_traps", toPathData(segs));
      continue;
    }

    const split = SPLITS[`${theirView}/${muscle}/${suffix}`] ?? SPLITS[`${theirView}/${muscle}`];
    if (split) {
      const poly = flatten(segs, 20);
      const pb = bboxOf(poly);
      const yCut = pb.y0 + (pb.y1 - pb.y0) * split.at;
      add(split.above, polyToPath(clipHalf(poly, yCut, true)));
      add(split.below, polyToPath(clipHalf(poly, yCut, false)));
      continue;
    }

    const ours = DIRECT[theirView][muscle];
    if (ours) add(ours, toPathData(segs));
    else silhouette.push(toPathData(segs)); // tissue we do not count
  }
  return { regions, silhouette };
}

function render(sex, ourView, { regions, silhouette }) {
  const title = ourView === "front" ? "Front" : "Back";
  const sil = silhouette.map((d) => `<path d="${d}"/>`).join("");
  const body = [...regions]
    .map(([id, ds]) => `  <g id="${id}">${ds.map((d) => `<path d="${d}"/>`).join("")}</g>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!--
  ${title} view of the ${sex} figure.

  GENERATED. Do not edit by hand: run \`npm run build:anatomy\`, which rebuilds
  this from vendor/open-muscle-map via tools/build-anatomy.mjs.

  The artwork is Open Muscle Map by PerspicaciousGuy, MIT licensed, reshaped
  here to our region model. Copyright and licence: ATTRIBUTIONS.md.

  Contract: exactly one element whose id is a region id from data/muscles.json,
  for every region listing "${ourView}" in its views, and no other ids. Fill,
  stroke and class are supplied by src/ui/map.ts and must never be set here.
-->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 384" aria-label="${title} view of the body">
  <g class="sil">${sil}</g>
${body}
</svg>
`;
}

let wrote = 0;
for (const sex of SEXES) {
  for (const [theirView, ourView] of Object.entries(VIEWS)) {
    const built = build(sex, theirView, ourView);
    const file = `data/body-${sex}-${ourView}.svg`;
    writeFileSync(file, render(sex, ourView, built));
    console.log(
      `${file}: ${built.regions.size} regions, ${built.silhouette.length} silhouette paths`,
    );
    wrote++;
  }
}
console.log(`wrote ${wrote} files`);
