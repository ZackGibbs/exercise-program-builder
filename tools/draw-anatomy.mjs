// Generator for the original anatomy illustration.
// Emits data/body-front.svg and data/body-back.svg.
//
// Original work. Every curve here was authored from anatomical landmarks on a
// 200x384 canvas. Nothing is traced from or modelled on any existing app.
//
// The figure is bilaterally symmetric about x = 100, so paired shapes are drawn
// on the LEFT half only and mirrored. Centred shapes are drawn once and mirrored
// too, which leaves the midline seam (the linea alba, the spine) visible.
//
// Frame, in canvas units:
//   crown 12 | chin 54 | neck base 70 | shoulders widest x=46 at y=96
//   armpit y=114 x=63 | waist y=162 x=72 | hip widest y=197 x=63 | crotch y=208
//   thigh y=240 spans 60..97 | knee y=284 spans 70..94 | ankle y=352 spans 79..91
//   arm leaves the shoulder at y=106 | elbow y=166 | wrist y=220 | hand ends 246
import { writeFileSync } from "node:fs";

const MIRROR = 'transform="translate(200,0) scale(-1,1)"';

// ---------------------------------------------------------------- silhouette

// Cranium and jaw: wide at the temples, tapering to the chin.
const SIL_HEAD =
  '<path d="M100,12 C89,12 81,19 79,30 C78,38 80,46 85,51 C89,56 94,58 100,58 C106,58 111,56 115,51 C120,46 122,38 121,30 C119,19 111,12 100,12 Z"/>';

// Neck: narrow under the jaw, flaring into the shoulders. Overlaps the skull so
// the head reads as joined to the body rather than floating above it.
const SIL_NECK =
  '<path d="M92,50 C91,59 89,65 85,71 L115,71 C111,65 109,59 108,50 Z"/>';

// Torso, left half: centre of the clavicle line, out over the shoulder cap, into
// the armpit, down the ribs, in at the waist, out at the hip, to the crotch.
const SIL_TORSO =
  '<path d="M100,64 L84,66 C72,69 60,76 53,86 C47,95 45,105 47,115 C50,123 56,126 63,123 C65,133 67,144 69,155 C71,166 70,175 67,184 C64,193 62,201 66,208 C72,214 86,217 100,217 Z"/>';

// Arm, left: leaves the shoulder below the deltoid cap and ends in a closed fist
// level with the upper thigh.
const SIL_ARM =
  '<path d="M66,106 C56,108 49,117 47,130 C45,145 42,162 39,178 C36,194 33,206 32,216 C31,226 33,236 38,243 C42,248 47,248 50,243 C52,239 53,231 51,221 C49,211 50,201 53,189 C57,171 61,149 64,131 C66,118 67,113 66,106 Z"/>';

// Leg, left: hip, thigh, knee, calf, ankle and foot in one outline.
const SIL_LEG =
  '<path d="M69,200 C62,212 59,230 59,248 C59,264 63,276 68,286 C71,295 72,305 72,317 C72,330 74,342 78,352 C80,360 80,367 84,371 C89,375 95,373 96,367 C97,360 96,352 95,343 C94,331 93,320 94,308 C95,294 97,280 98,266 C99,246 100,226 100,206 L100,200 Z"/>';

// ---------------------------------------------------------------- front view

// Each entry: [regionId, [shapes drawn on the left half...]].
const FRONT = [
  [
    "upper_traps",
    // A sloping wedge from the base of the skull out to the point of the shoulder.
    ['<path d="M97,57 C91,60 85,65 79,71 C72,77 66,82 62,89 C70,88 78,85 85,80 C92,75 96,67 97,60 Z"/>'],
  ],
  [
    "side_delts",
    // The lateral cap: outer border follows the shoulder, inner meets the front delt.
    ['<path d="M62,78 C54,81 48,90 46,102 C44,114 46,125 51,131 C54,127 55,117 56,105 C57,92 59,83 62,78 Z"/>'],
  ],
  [
    "front_delts",
    // The anterior cap, fuller than the lateral one, flat along its clavicular origin.
    ['<path d="M62,78 C58,85 56,95 56,107 C56,118 58,126 61,131 C67,129 71,119 72,106 C73,93 72,82 71,75 C68,74 65,75 62,78 Z"/>'],
  ],
  [
    "chest_upper",
    // Clavicular head: a band running up and out from the sternum.
    ['<path d="M97,72 C88,73 79,76 72,81 C68,84 66,88 67,92 C75,95 86,97 95,97 C96,97 97,96 97,94 Z"/>'],
  ],
  [
    "chest_mid",
    // Sternocostal head: the larger mass, lower border sweeping up into the armpit.
    ['<path d="M97,100 C87,100 76,98 68,94 C66,103 66,116 69,126 C73,135 81,140 91,140 C95,140 97,138 97,134 Z"/>'],
  ],
  [
    "serratus",
    // Three slips interdigitating under the pec, stepping down the rib cage.
    [
      '<path d="M70,124 L83,129 L82,134 L70,130 Z"/>',
      '<path d="M70,133 L84,138 L83,143 L70,139 Z"/>',
      '<path d="M71,142 L84,147 L83,152 L71,148 Z"/>',
    ],
  ],
  [
    "biceps",
    // Two heads: the long head lateral and slightly lower than the short head.
    [
      '<path d="M65,118 C60,124 56,135 54,148 C53,157 53,164 55,169 C58,168 60,161 61,152 C63,139 64,127 65,118 Z"/>',
      '<path d="M58,121 C53,128 49,139 48,151 C47,159 48,165 50,169 C52,165 53,157 54,147 C56,134 57,126 58,121 Z"/>',
    ],
  ],
  [
    "brachialis",
    // The sliver that shows lateral to the biceps as the arm nears the elbow.
    ['<path d="M49,145 C46,151 44,159 44,167 C44,172 45,175 47,176 C48,171 49,163 50,155 Z"/>'],
  ],
  [
    "forearm_flexors",
    // Thickest just below the elbow, tapering to the wrist. Two bellies.
    [
      '<path d="M57,170 C51,177 46,189 42,203 C38,215 35,224 33,232 C36,233 40,228 44,218 C49,205 54,186 57,174 Z"/>',
      '<path d="M48,180 C43,190 39,202 36,214 C34,222 33,228 33,231 C36,225 40,215 44,203 C47,192 48,185 48,180 Z"/>',
    ],
  ],
  [
    "rectus_abdominis",
    // Three paired segments and the lower belly, split by the linea alba.
    [
      '<path d="M88,137 C86,142 86,147 88,152 C92,153 95,153 97,152 L97,137 C94,136 91,136 88,137 Z"/>',
      '<path d="M88,155 C86,160 86,165 88,170 C92,171 95,171 97,170 L97,155 C94,154 91,154 88,155 Z"/>',
      '<path d="M89,173 C87,178 87,183 89,188 C92,189 95,189 97,188 L97,173 C94,172 92,172 89,173 Z"/>',
      '<path d="M90,191 C88,198 89,205 92,210 C94,211 96,211 97,210 L97,191 C95,190 92,190 90,191 Z"/>',
    ],
  ],
  [
    "obliques",
    // A long slab from the lower ribs to the crest of the hip, thicker low.
    ['<path d="M71,138 C69,150 69,164 72,177 C75,188 80,195 86,199 C88,192 87,181 85,170 C82,156 77,145 73,138 Z"/>'],
  ],
  [
    "adductors",
    // Inner thigh: a long wedge, widest where it leaves the pelvis.
    ['<path d="M98,212 C93,218 89,229 87,243 C85,256 86,268 90,276 C94,269 97,256 98,241 Z"/>'],
  ],
  [
    "rectus_femoris",
    // The central head: a spindle down the front of the thigh.
    ['<path d="M82,212 C77,220 74,234 74,250 C74,264 77,277 82,285 C87,277 89,262 89,246 C89,230 87,219 82,212 Z"/>'],
  ],
  [
    "vastus_lateralis",
    // The outer head: bulging high and wide, tapering into the knee.
    ['<path d="M74,210 C67,217 63,231 62,248 C61,262 64,274 69,281 C72,272 73,257 74,242 C75,227 75,216 74,210 Z"/>'],
  ],
  [
    "vastus_medialis",
    // The teardrop above the inside of the knee: short, low and round.
    ['<path d="M93,254 C88,259 84,267 83,277 C82,286 84,292 88,293 C92,291 94,283 94,273 C94,264 94,258 93,254 Z"/>'],
  ],
  [
    "gastrocnemius",
    // From the front only the lateral head shows, along the outer calf.
    ['<path d="M76,296 C72,303 70,315 70,327 C70,336 71,342 74,344 C76,337 77,325 78,313 C78,303 77,298 76,296 Z"/>'],
  ],
  [
    "tibialis",
    // The shin strap, angling slightly inward as it descends.
    ['<path d="M87,295 C83,302 81,314 80,326 C80,337 81,345 83,348 C86,343 88,331 89,317 C89,305 88,298 87,295 Z"/>'],
  ],
];

// ----------------------------------------------------------------- back view

const BACK = [
  [
    "upper_traps",
    // The upper half of the trapezius diamond: skull base, shoulder, spine.
    ['<path d="M98,55 C90,58 82,64 75,71 C69,77 64,83 62,90 C71,90 81,95 89,102 C94,106 97,105 98,100 Z"/>'],
  ],
  [
    "side_delts",
    ['<path d="M62,78 C54,81 48,90 46,102 C44,114 46,125 51,131 C54,127 55,117 56,105 C57,92 59,83 62,78 Z"/>'],
  ],
  [
    "rear_delts",
    // Flatter and set a little lower than the anterior cap.
    ['<path d="M70,76 C64,82 60,92 59,104 C58,115 59,124 62,129 C67,126 70,116 71,104 C72,91 71,81 70,76 Z"/>'],
  ],
  [
    "teres_infraspinatus",
    // The rounded mass over the shoulder blade, flat along its medial border.
    ['<path d="M74,100 C69,106 67,116 68,127 C69,136 72,141 77,142 C81,136 83,125 83,114 C83,105 79,100 74,100 Z"/>'],
  ],
  [
    "mid_traps_rhomboids",
    // The angled band between the shoulder blades.
    ['<path d="M98,105 C90,106 84,111 81,118 C79,125 80,134 83,141 C89,139 94,139 98,140 Z"/>'],
  ],
  [
    "lower_traps",
    // The long lower point of the diamond, running down to the mid back.
    ['<path d="M98,143 C93,143 89,144 86,146 C87,157 90,167 95,176 C97,178 98,177 98,174 Z"/>'],
  ],
  [
    "lats",
    // The sweep that makes the V: wide at the armpit, narrowing to the waist.
    ['<path d="M68,114 C64,128 64,145 67,160 C70,175 76,185 84,190 C90,193 95,191 98,186 C96,174 91,160 85,147 C79,133 73,122 68,114 Z"/>'],
  ],
  [
    "triceps",
    // Long head medial, lateral head outside it, the tendon showing as the gap.
    [
      '<path d="M66,112 C60,119 55,131 53,145 C51,156 50,165 51,172 C54,172 57,166 59,156 C62,142 64,124 66,112 Z"/>',
      '<path d="M54,126 C49,134 46,146 45,158 C44,167 45,173 47,175 C49,168 50,156 51,144 C52,133 53,129 54,126 Z"/>',
    ],
  ],
  [
    "forearm_extensors",
    [
      '<path d="M57,170 C51,177 46,189 42,203 C38,215 35,224 33,232 C36,233 40,228 44,218 C49,205 54,186 57,174 Z"/>',
      '<path d="M48,180 C43,190 39,202 36,214 C34,222 33,228 33,231 C36,225 40,215 44,203 C47,192 48,185 48,180 Z"/>',
    ],
  ],
  [
    "erectors",
    // The column beside the spine, widening onto the sacrum.
    ['<path d="M98,148 C94,151 92,159 91,169 C90,180 92,190 95,197 C97,198 98,197 98,194 Z"/>'],
  ],
  [
    "obliques",
    ['<path d="M72,158 C70,168 70,180 73,190 C76,198 80,202 85,203 C86,194 84,184 81,174 C78,165 75,160 72,158 Z"/>'],
  ],
  [
    "glute_med",
    // The fan on the upper outer hip, above and lateral to the buttock.
    ['<path d="M72,176 C68,180 66,188 66,196 C66,202 68,206 71,207 C76,204 79,198 80,190 C80,182 77,176 72,176 Z"/>'],
  ],
  [
    "glute_max",
    // The buttock, its lower border cut square by the gluteal fold.
    ['<path d="M98,190 C89,190 80,193 74,199 C69,205 68,215 71,223 C75,230 83,234 91,233 C96,232 98,229 98,223 Z"/>'],
  ],
  [
    "hams_lateral",
    // Biceps femoris: convex high on the outside, tapering behind the knee.
    ['<path d="M76,230 C70,238 66,251 65,265 C64,276 67,286 71,292 C75,285 77,271 78,257 C79,243 78,234 76,230 Z"/>'],
  ],
  [
    "hams_medial",
    // Semitendinosus and semimembranosus: straighter, running to the inner knee.
    ['<path d="M96,228 C90,235 85,248 84,262 C83,274 86,284 90,290 C94,283 96,270 97,256 C98,242 98,233 96,228 Z"/>'],
  ],
  [
    "gastrocnemius",
    // Two heads, the medial one fuller and reaching lower than the lateral.
    [
      '<path d="M93,292 C89,299 86,311 86,323 C86,333 88,341 91,343 C94,338 95,325 95,311 C95,300 94,294 93,292 Z"/>',
      '<path d="M78,293 C75,300 73,311 73,322 C73,331 75,338 78,340 C80,334 81,322 81,310 C81,300 79,295 78,293 Z"/>',
    ],
  ],
  [
    "soleus",
    // The strips that show either side of the gastrocnemius, down to the Achilles.
    [
      '<path d="M74,330 C73,340 74,350 76,358 C79,356 80,346 80,336 Z"/>',
      '<path d="M94,330 C95,340 94,350 92,358 C89,356 88,346 88,336 Z"/>',
    ],
  ],
];

function render(view, regions) {
  const title = view === "front" ? "Front" : "Back";
  const sil = [
    SIL_HEAD,
    SIL_NECK,
    SIL_TORSO,
    `<g ${MIRROR}>${SIL_TORSO}</g>`,
    SIL_ARM,
    `<g ${MIRROR}>${SIL_ARM}</g>`,
    SIL_LEG,
    `<g ${MIRROR}>${SIL_LEG}</g>`,
  ].join("");

  const body = regions
    .map(([id, shapes]) => {
      const drawn = shapes.join("");
      return `  <g id="${id}">${drawn}<g ${MIRROR}>${drawn}</g></g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<!--
  ${title} view of the anatomy map.

  Original work. Every curve was authored from anatomical landmarks on this
  200x384 canvas. Nothing here is traced from or modelled on any existing app.

  Contract: exactly one element whose id is a region id from data/muscles.json,
  for every region listing "${view}" in its views, and no other ids. Fill, stroke
  and class are supplied by src/ui/map.ts and must never be set here.
-->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 384" aria-label="${title} view of the body">
  <g class="sil">${sil}</g>
${body}
</svg>
`;
}

writeFileSync("data/body-front.svg", render("front", FRONT));
writeFileSync("data/body-back.svg", render("back", BACK));
console.log("wrote data/body-front.svg and data/body-back.svg");
