# Starting the Claude Code session

## Setup (manual, 2 minutes)
1. Unzip this folder somewhere permanent, for example ~/program-builder.
2. In Terminal: cd ~/program-builder, then git init, then git add . and git commit -m "Handoff from prototype".
3. Open Claude Code in that folder (run claude, or select the folder in the desktop app).
No API keys are needed for this project.

## Prompt 1: scaffold the app from the prototype
Read CLAUDE.md, SPEC.md, the data files, and reference/prototype.html. Scaffold the v1 app as specified, porting the prototype's behavior but driving everything from data/*.json and the region-level muscle model. Keep the prototype's simple figure as a temporary placeholder for now. Add unit tests for the volume math (including the once-per-group rule), ladder stepping, and equipment remapping. Plan first, then build, then run the tests and show me the app running locally.

## Prompt 2: the detailed anatomy illustration
Now build the original front and back anatomy illustration described in SPEC.md as data/body-front.svg and data/body-back.svg, one element per region id in data/muscles.json. Work iteratively: draft, render both views in a headless browser, screenshot, critique proportions, muscle shapes, and head separation, and revise at least three times before showing me. Show me the screenshots at each round you think is meaningfully better. Do not trace or imitate any existing app's artwork.

Checkpoint: review the screenshots yourself and push back until it looks right.

## Prompt 3: form explainer links
For every variation in data/exercises.json, find one or two form explainers from the allowlist in SPEC.md. Fetch each candidate to confirm it is live and demonstrates that exact variation, then write the candidates to data/link-candidates.json with title, url, source, type, and verified_on. Do not add them to exercises.json yet. Give me a review table grouped by family, and flag variations where nothing good exists.

Checkpoint: approve or reject links, then tell Claude to merge the approved ones and wire up the "How to do it" links and detail drawer.

## Prompt 4: citations and placement questions
Search PubMed Central's open-access subset for muscle activation and EMG evidence for each family's mapping. Propose citations and any mapping corrections in a review table, without editing exercises.json until I approve. Then add the per-pattern placement questions from SPEC.md.

## Prompt 5: ship
Add the "How this works" evidence page, the shareable link, the not-medical-advice note, and a light and dark theme pass. Build, run the tests, and give me the steps to deploy to Cloudflare Pages.
