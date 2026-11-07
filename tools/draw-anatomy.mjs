// Generator for the original anatomy illustration.
// Emits data/body-front.svg and data/body-back.svg.
//
// Original work. Every curve here was authored by hand against anatomical
// landmarks on this 200x384 canvas. Nothing is traced, copied or pulled from
// any other project's artwork; open source muscle maps were looked at only to
// learn what a readable chart does, which is a matter of composition and of
// anatomy, not of anyone's drawing.
//
// What that study changed, in round 3:
//   - the arms are abducted about 25 degrees, which opens the armpit and lets
//     the taper from shoulder to waist read as a V
//   - the muscles tile the body instead of floating on it. Each shape is drawn
//     to within about a unit of its neighbours and of the body outline, so the
//     silhouette shows through only as the thin dark seams between them
//   - hands, feet and head are deliberate shapes rather than blobs
//
// The figure is bilaterally symmetric about x = 100, so every shape is drawn on
// the LEFT half and mirrored. The midline seam that leaves is wanted: it is the
// linea alba in front and the spine behind.
//
// Frame:
//   crown 13 | chin 52 | neck base 66 | deltoid widest x=53 at y=97
//   armpit y=122 x=64 | waist y=161 x=70 | hip widest y=191 x=65 | crotch 196
//   elbow y=156 | wrist y=212 | knee y=274 | ankle y=346 | sole 372
import { writeFileSync } from "node:fs";

const MIRROR = 'transform="translate(200,0) scale(-1,1)"';

// ---------------------------------------------------------------- silhouette

const SIL_HEAD =
  '<path d="M100,13 C90,13 83,20 82,30 C81,38 84,46 89,50 C92,52 96,53 100,53 C104,53 108,52 111,50 C116,46 119,38 118,30 C117,20 110,13 100,13 Z"/>';

const SIL_NECK = '<path d="M93,47 C92,55 90,61 86,66 L114,66 C110,61 108,55 107,47 Z"/>';

// Torso: clavicle, over the deltoid cap, into the armpit, down the ribs, in at
// the waist, out over the hip, to the crotch.
const SIL_TORSO =
  '<path d="M100,58 L84,61 C71,64 58,70 51,80 C45,89 43,100 44,111 C46,122 51,129 59,131 C62,142 66,152 67,163 C68,174 67,182 64,190 C61,197 61,203 66,207 C74,211 87,213 100,213 Z"/>';

// Arm: leaves the shoulder below the deltoid and swings out to a closed fist.
const SIL_ARM =
  '<path d="M62,118 C52,121 45,130 41,143 C37,157 32,171 27,185 C22,199 17,211 14,221 C11,230 12,239 17,245 C21,250 28,251 32,247 C36,243 36,236 35,228 C34,220 36,212 39,202 C45,185 50,167 54,151 C58,137 61,127 62,118 Z"/>';

// Leg: hip, thigh, knee, calf, ankle, and a foot that splays outward.
const SIL_LEG =
  '<path d="M68,194 C60,206 56,224 56,243 C56,259 60,271 65,281 C69,291 71,301 71,313 C71,326 73,337 76,347 C77,354 74,361 69,366 C64,371 65,375 72,375 C82,375 91,373 94,367 C96,362 95,350 94,338 C93,324 92,312 93,300 C94,286 96,272 97,257 C98,239 100,219 100,201 L100,194 Z"/>';

// ---------------------------------------------------------------- front view

const FRONT = [
  [
    "upper_traps",
    // The slope from the base of the skull out to the point of the shoulder.
    [
      '<path d="M98,55 C91,58 84,62 77,68 C69,75 61,81 55,89 C64,88 74,85 82,79 C90,74 96,64 98,58 Z"/>',
    ],
  ],
  [
    "side_delts",
    // The lateral third of the cap: outer edge runs with the body outline.
    [
      '<path d="M56,81 C49,87 45,97 45,108 C45,118 48,126 53,130 C56,125 56,115 57,104 C58,93 58,85 58,80 Z"/>',
    ],
  ],
  [
    "front_delts",
    // The anterior cap, fuller and sitting medial to the lateral one.
    [
      '<path d="M60,78 C57,86 57,97 58,108 C59,119 62,127 66,130 C70,125 72,114 72,102 C72,90 70,81 67,74 C64,74 62,75 60,78 Z"/>',
    ],
  ],
  [
    "chest_upper",
    // Clavicular head: the band under the collarbone.
    [
      '<path d="M98,69 C89,70 79,73 72,78 C69,81 68,86 69,90 C77,93 88,95 98,95 Z"/>',
    ],
  ],
  [
    "chest_mid",
    // Sternocostal head: the larger mass, lower border lifting to the armpit.
    [
      '<path d="M98,97 C88,97 78,95 69,92 C65,101 64,114 67,125 C71,137 81,144 93,144 C96,144 98,142 98,139 Z"/>',
    ],
  ],
  [
    "serratus",
    // Slips interdigitating under the pec, stepping down the rib cage.
    [
      '<path d="M64,128 L77,134 L76,140 L64,135 Z"/>',
      '<path d="M64,138 L78,144 L77,150 L64,145 Z"/>',
      '<path d="M65,148 L79,154 L78,160 L65,155 Z"/>',
    ],
  ],
  [
    "biceps",
    // Two heads filling the upper arm: short head medial, long head lateral.
    [
      '<path d="M62,122 C58,129 54,141 52,154 C51,163 51,170 52,174 C55,173 58,165 60,155 C62,142 62,131 62,122 Z"/>',
      '<path d="M53,127 C48,135 44,147 43,159 C42,167 42,174 44,177 C46,172 48,164 50,154 C52,141 53,132 53,127 Z"/>',
    ],
  ],
  [
    "brachialis",
    // The sliver that shows lateral to the biceps as the arm nears the elbow.
    [
      '<path d="M44,152 C40,159 38,167 38,175 C38,180 39,184 41,185 C42,179 43,171 45,163 Z"/>',
    ],
  ],
  [
    "forearm_flexors",
    // Thickest below the elbow, tapering to the wrist. Two bellies.
    [
      '<path d="M51,174 C45,182 39,194 34,208 C29,221 24,232 21,241 C24,243 29,237 34,226 C40,212 47,192 51,179 Z"/>',
      '<path d="M41,187 C35,198 30,211 26,223 C23,232 21,238 21,241 C25,235 29,224 34,211 C38,199 41,192 41,187 Z"/>',
    ],
  ],
  [
    "rectus_abdominis",
    // Three paired segments and the lower belly, split by the linea alba.
    [
      '<path d="M88,132 C86,137 86,142 88,147 C92,148 95,148 98,147 L98,132 C94,131 91,131 88,132 Z"/>',
      '<path d="M88,150 C86,155 86,160 88,165 C92,166 95,166 98,165 L98,150 C94,149 91,149 88,150 Z"/>',
      '<path d="M89,168 C87,173 87,178 89,183 C92,184 95,184 98,183 L98,168 C94,167 92,167 89,168 Z"/>',
      '<path d="M90,186 C88,192 89,199 92,204 C94,205 96,205 98,204 L98,186 C95,185 92,185 90,186 Z"/>',
    ],
  ],
  [
    "obliques",
    // A long slab from the lower ribs to the crest of the hip.
    [
      '<path d="M67,139 C64,152 64,167 67,181 C70,192 76,200 83,204 C85,196 84,184 82,172 C79,157 73,147 69,139 Z"/>',
    ],
  ],
  [
    "adductors",
    // Inner thigh, widest where it leaves the pelvis.
    [
      '<path d="M98,202 C92,210 87,222 85,237 C83,251 84,263 88,271 C93,263 97,249 98,233 Z"/>',
    ],
  ],
  [
    "rectus_femoris",
    // The central head, a long spindle down the front of the thigh.
    [
      '<path d="M80,201 C74,211 71,226 71,243 C71,259 75,272 80,281 C86,272 89,256 89,239 C89,221 86,209 80,201 Z"/>',
    ],
  ],
  [
    "vastus_lateralis",
    // The outer head, bulging high and wide, tapering into the knee.
    [
      '<path d="M70,200 C62,209 57,224 57,243 C57,258 61,271 67,278 C70,268 71,251 71,235 C72,219 71,206 70,200 Z"/>',
    ],
  ],
  [
    "vastus_medialis",
    // The teardrop above the inside of the knee.
    [
      '<path d="M94,248 C88,254 83,263 82,274 C81,284 84,291 88,292 C93,290 95,281 95,270 C95,260 95,253 94,248 Z"/>',
    ],
  ],
  [
    "gastrocnemius",
    // From the front only the lateral head shows, along the outer calf.
    [
      '<path d="M73,290 C68,298 66,311 66,324 C66,333 68,340 71,342 C74,334 75,321 76,308 C76,297 75,292 73,290 Z"/>',
    ],
  ],
  [
    "tibialis",
    // The shin strap, angling inward as it descends.
    [
      '<path d="M87,289 C82,297 80,310 79,323 C79,334 80,343 83,346 C86,340 88,327 89,312 C89,299 88,292 87,289 Z"/>',
    ],
  ],
];

// ----------------------------------------------------------------- back view

const BACK = [
  [
    "upper_traps",
    // The upper half of the trapezius diamond: skull, shoulder, spine.
    [
      '<path d="M98,54 C90,57 82,62 74,69 C66,76 59,83 55,90 C65,90 76,95 85,103 C92,108 98,107 98,101 Z"/>',
    ],
  ],
  [
    "side_delts",
    [
      '<path d="M56,81 C49,87 45,97 45,108 C45,118 48,126 53,130 C56,125 56,115 57,104 C58,93 58,85 58,80 Z"/>',
    ],
  ],
  [
    "rear_delts",
    // Flatter and set a little lower than the anterior cap.
    [
      '<path d="M60,78 C57,87 57,98 58,109 C59,119 62,127 66,130 C70,125 72,114 72,102 C72,90 70,81 67,74 C64,74 62,75 60,78 Z"/>',
    ],
  ],
  [
    "teres_infraspinatus",
    // The rounded mass over the shoulder blade.
    [
      '<path d="M70,104 C64,111 62,122 63,133 C64,142 68,148 73,149 C78,142 80,130 80,118 C80,109 76,104 70,104 Z"/>',
    ],
  ],
  [
    "mid_traps_rhomboids",
    // The angled band between the shoulder blades.
    [
      '<path d="M98,106 C90,107 83,113 80,121 C78,129 79,139 82,146 C88,144 93,144 98,145 Z"/>',
    ],
  ],
  [
    "lower_traps",
    // The long lower point of the diamond.
    [
      '<path d="M98,148 C93,148 88,149 85,152 C86,163 90,174 95,183 C97,185 98,184 98,181 Z"/>',
    ],
  ],
  [
    "lats",
    // The sweep that makes the V: wide at the armpit, narrow at the waist.
    [
      '<path d="M64,116 C59,131 59,149 62,165 C66,181 73,192 82,197 C89,201 95,198 98,193 C96,180 90,165 83,151 C76,136 70,124 64,116 Z"/>',
    ],
  ],
  [
    "triceps",
    // Long head medial, lateral head outside it, the tendon showing as the gap.
    [
      '<path d="M63,120 C59,128 55,140 53,153 C52,162 52,169 53,174 C56,173 59,165 61,155 C63,141 63,129 63,120 Z"/>',
      '<path d="M53,131 C49,139 45,151 44,163 C43,171 43,177 45,180 C47,175 49,166 51,156 C53,143 53,136 53,131 Z"/>',
    ],
  ],
  [
    "forearm_extensors",
    [
      '<path d="M51,174 C45,182 39,194 34,208 C29,221 24,232 21,241 C24,243 29,237 34,226 C40,212 47,192 51,179 Z"/>',
      '<path d="M41,187 C35,198 30,211 26,223 C23,232 21,238 21,241 C25,235 29,224 34,211 C38,199 41,192 41,187 Z"/>',
    ],
  ],
  [
    "erectors",
    // The column beside the spine, widening onto the sacrum.
    [
      '<path d="M98,152 C93,155 91,164 90,175 C89,187 91,197 94,204 C97,205 98,204 98,201 Z"/>',
    ],
  ],
  [
    "obliques",
    [
      '<path d="M68,162 C66,173 66,185 69,195 C72,203 77,208 83,209 C84,199 82,188 79,177 C76,168 72,164 68,162 Z"/>',
    ],
  ],
  [
    "glute_med",
    // The fan on the upper outer hip, above and lateral to the buttock.
    [
      '<path d="M69,178 C64,183 62,191 62,200 C62,206 65,211 68,212 C73,209 77,202 78,193 C78,185 75,178 69,178 Z"/>',
    ],
  ],
  [
    "glute_max",
    // The buttock, its lower border cut square by the gluteal fold.
    [
      '<path d="M98,189 C88,189 78,193 71,200 C66,207 65,217 68,226 C73,233 82,238 91,237 C96,236 98,232 98,226 Z"/>',
    ],
  ],
  [
    "hams_lateral",
    // Biceps femoris: convex high on the outside, tapering behind the knee.
    [
      '<path d="M73,230 C66,239 62,253 61,268 C60,280 64,290 68,296 C73,288 75,273 76,258 C77,243 76,234 73,230 Z"/>',
    ],
  ],
  [
    "hams_medial",
    // Semitendinosus and semimembranosus, running to the inner knee.
    [
      '<path d="M96,228 C89,236 84,250 83,264 C82,277 85,287 90,293 C94,286 96,272 97,257 C98,242 98,233 96,228 Z"/>',
    ],
  ],
  [
    "gastrocnemius",
    // Two heads, the medial fuller and reaching lower than the lateral.
    [
      '<path d="M93,290 C88,298 85,311 85,324 C85,334 87,342 91,344 C94,338 96,324 96,310 C96,298 95,292 93,290 Z"/>',
      '<path d="M76,291 C72,299 70,311 70,323 C70,332 72,340 76,342 C78,335 79,322 79,309 C79,298 78,293 76,291 Z"/>',
    ],
  ],
  [
    "soleus",
    // The strips showing either side of the gastrocnemius, down to the Achilles.
    [
      '<path d="M71,330 C70,341 71,352 73,360 C77,358 78,347 78,336 Z"/>',
      '<path d="M97,330 C98,341 97,352 95,360 C91,358 90,347 90,336 Z"/>',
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

  Original work. Every curve was authored by hand against anatomical landmarks
  on this 200x384 canvas. Nothing here is traced, copied or derived from any
  other project's artwork.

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
