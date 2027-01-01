# Program builder: v1 spec

## What it is
A free, no-login web app where someone builds a 1 to 5 day per week strength program from a curated library of movements, sees a detailed front and back muscle map shade by weekly training volume, gets one-click fixes for gaps, follows links to vetted form explainers for every movement, and copies the finished program as plain text.

## Who it is for
People who lift or want to start, who want a sensible program without paying a coach, and who want to understand why it is built the way it is.

## Core experience (approved in docs/reference/prototype.html)
- Settings: days per week (1 to 5), goal preset, equipment (full gym, cable gym or Speediance, dumbbells and bands, bodyweight and bands), starting level, training intensity (build muscle, keep what I have, push hard, or custom; the default targets 10 to 20 weekly sets per muscle).
- Starter templates per day count (data/templates.json); changing equipment remaps each exercise to the nearest available rung.
- Goal presets (data/goals.json): named weeks that load in one click, each with its own program per day count. Goals are chosen by what someone wants to train, never by sex.
- Each exercise row: sets stepper, rep range, Easier and Harder buttons that walk the progression ladder, remove.
- Hovering or focusing an exercise outlines its primary regions solid and secondary regions dashed on the map.
- Clicking a muscle shows weekly sets, status, every contributing exercise, and suggestions.
- Gap list for major groups below target, each with a one-click add to the lightest day.
- Copy program as plain text.

## New in v1 (beyond the prototype)

### Detailed anatomy illustration
Replace the prototype's blocky figure with an original, anatomically shaped front and back illustration at roughly the detail of a good strength-training app's muscle chart: organic muscle shapes, visible separation between heads (three quad heads, two hamstring regions, upper and mid chest, three delt heads), neutral silhouette, flat fills, thin separating lines. Draw every region listed in data/muscles.json for its listed views, with each region's SVG element id equal to its region id. Deliver as data/body-front.svg and data/body-back.svg. Each region shades by its parent group's weekly status, and gets the hover and selection states from the prototype. Build it iteratively: draft, render with a headless browser, screenshot, critique proportions and shapes, revise, then show Zack.

### Form explainer links
Each family gets one or two links to a reputable form video or written explainer, reached from a How control on every exercise row and shown in a how-to panel alongside the muscles the movement trains. Per variation links are deferred, not dropped: Variation.links stays in the data model and is where they would go. Family level keeps the approval queue at one or two links per family rather than roughly 105, and the squat links serve the goblet squat and the front squat alike. Allowlist: Strength Level, NSCA exercise technique videos, ExRx.net, Stronger By Science, Squat University, Alan Thrall, Jeff Nippard. Shipped in v1: one Strength Level form guide per family, and the approved Alan Thrall and Jeff Nippard videos on the lifts they demonstrate. The panel heads the two kinds separately, Form guide and Watch it, because reading a guide and watching a video are different jobs in the gym. Ten families carry no form guide, because Strength Level has no how to page for them, only a strength standards page or nothing at all: hip abduction, wrist extension, tibialis raise, lunge, back extension, rear delt fly, adductor, anti-extension, anti-rotation and carries. Seven of those were found on 9 November 2026 by refetching every link, which is what npm run check:links now does: the urls resolved, but by redirecting onto a standards page. Process: search, fetch to confirm the page is live and actually demonstrates that exact variation, record title, source, type, and verified_on, then present the full list to Zack for approval. Rows without an approved link show nothing rather than a guess.

### Catalog, equipment and how-to (docs/superpowers/specs/2026-11-07-exercise-catalog-and-how-to-design.md)
- A trunk flexion family (hanging leg raises, weighted sit-ups), plus walking lunge, hammer curl and preacher curl.
- A "Cable gym or Speediance" equipment choice, backed by cable rungs across the seven families that had none.
- A "Core lift" badge on seven well evidenced compound families. A label only: it changes no program and no volume, and it claims no superiority over the alternatives.
- Training intensity presets in place of the weekly target number boxes, with the numbers stated underneath and Custom revealing them.
- A frequency grid in the map panel: how many days a week each major group is trained. Reports counts, sets no target.

### Placement questions
Replace the single level dropdown with one question per major pattern (for example, "How many strict pull-ups can you do?"), mapping answers to a rung on that family's ladder. Keep the dropdown as a quick default.

### Shareable link
Encode the program in the URL hash (plain #name fragments only, no secrets) so a program can be sent to someone.

## Data model
- data/muscles.json: groups (carry volume targets, major or minor) and regions (what the SVG draws, each mapped to one group).
- data/exercises.json: families (movement pattern, rep range, primary and secondary regions, citations, mapping status) with variations ordered easiest to hardest, each with equipment and links.
- data/templates.json: starter programs per day count.
- data/goals.json: goal presets, each with its own programs per day count. The balanced goal has none of its own and uses templates.json.
Minor groups shade on the map but never trigger gap warnings.

## Evidence layer
A "How this works" page explaining fractional set counting, the default weekly target range and its sources (Schoenfeld, Ogborn and Krieger 2017 on weekly volume; Schoenfeld, Ogborn and Krieger 2016 on frequency; newer fractional-counting work), how mappings were curated, and their limits. Each family's citations render in its detail drawer.

## Out of scope for v1
Logins and accounts, workout logging, more than 5 days per week, cardio, mobility, injury or rehab guidance, embedded video, monetization.

## Tech
Static site. Vite with TypeScript and vanilla components (or Preact if state gets unwieldy). Unit tests for the volume math, ladder stepping, and equipment remapping. Deploy to Cloudflare Pages.
