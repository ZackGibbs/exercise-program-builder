# Program builder: project rules

This is a personal project by Zack Gibbs: a science-backed strength program builder with a detailed muscle map that shows what a whole week of training works. Read docs/SPEC.md and docs/MONETIZATION.md before any task. docs/reference/prototype.html is the approved interaction prototype; match its behavior unless docs/SPEC.md says otherwise. docs/SPEC.md defines what v1 builds, docs/MONETIZATION.md defines what v1 must not build and which hooks to leave in place.

## Standing rules
- Data drives the app. Exercises, muscles, and templates live in data/*.json. Never hard-code exercise or muscle content in components.
- The anatomy illustration must be original work. Do not trace, copy, or closely imitate any existing app's body diagrams (Strength Level, MuscleWiki, etc.). If using an open-source body map instead, confirm its license allows commercial use and modification, and record the license in docs/ATTRIBUTIONS.md.
- Never invent URLs. Every form video or explainer link must be fetched and confirmed live before it is saved, recorded with a verified_on date, and approved by Zack before shipping. Link out to sources; do not embed, download, or rehost third-party video.
- Every muscle mapping and programming rule should trace to a citation in the family's citations array. Prefer open-access sources (PubMed Central OA subset). Mark anything uncited as draft.
- Volume math: a family counts 1 set toward a muscle group if any of its primary regions belong to that group, 0.5 if only secondary regions do. Each family counts once per group, never once per region.
- Money: No paywall, no Pro gate, no trial, and no price anywhere in v1, and no ads in the builder. docs/MONETIZATION.md is an exploration, not a plan, and nothing in it is scheduled. Monetization exists only as the seven hooks listed at the end of it: reserved ad slots on content pages, a feature-flag layer, privacy-friendly analytics, optional email capture, an optional affiliate field on equipment data, one serializable state object, and the privacy and terms pages. Never paywall the builder, the map, or the exercise pages.
- Keep the "General education, not medical advice" note visible, and keep copy away from injury, rehab, or medical claims.
- No logins. State lives in the browser (localStorage, wrapped in try/catch) plus a shareable URL.
- Copy style: plain verbs, sentence case, no em dashes anywhere in UI copy, docs, or commit messages.
- Accessibility floor: keyboard-operable muscle map, visible focus, status never conveyed by color alone, light and dark themes, works on a phone.
- Commit after each completed step with a clear message.
- Commits and pull requests carry no co-author or "generated with" lines. Zack is the only author listed.
