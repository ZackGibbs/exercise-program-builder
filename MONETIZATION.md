# Monetization notes

Status: an exploration, not a plan. There is no decision to monetize this project and nothing here is scheduled. The builder is free and stays free. These notes record what I looked at when I asked whether the project could ever pay for its own hosting, and why a few inexpensive hooks were left in the code in case the answer is ever yes.

## What the project is
A fully customizable strength program builder with curated, science-backed programs you can take off the shelf or customize, and a live muscle map that shows how the whole program trains each muscle group, before you ever lift.

## How similar tools make money
Tools in this category earn money in three ways: free web tools and exercise pages supported by display ads (Strength Level); freemium apps that give away the library and tracker and charge for analytics, premium programs, and no ads (Boostcamp, StrengthLog, MuscleWiki, Hevy); and paid-first apps built on an algorithm (Fitbod, Alpha Progression). A few also sell data or tools to businesses (MuscleWiki's exercise API).

## Reference points (checked November 2026; they will go stale)

| Product | Model | Price | What is paid |
|---|---|---|---|
| Strength Level | Free web tools plus training log app; search-led, ad supported | Not public | Estimated 2.3M to 3.8M visits a month (Semrush), about half from Google organic, led by 1RM and strength calculators |
| MuscleWiki | Freemium web and app, ads on free tier, plus B2B API | Premium about $49.99/yr with 7-day trial; API $10 to $199.99/mo | Unlimited plans (free capped at 3), AI program generator, full interactive muscle maps, analytics, ad-free |
| Boostcamp | Freemium app, credentialed coach programs | Pro $59.99/yr or $14.99/mo | Per-muscle volume heatmap, Strength Score, personalized programs, 20+ exclusive coach programs, unlimited custom programs |
| StrengthLog | Freemium app, no ads | Premium about $78/yr or $11.49/mo (US list prices vary by region) | Full program catalog, advanced stats, muscles-worked anatomy map |
| Hevy | Freemium tracker plus social | Pro $2.99/mo, $23.99/yr, $74.99 lifetime | Removes caps, advanced analytics |
| Strong | Freemium tracker | PRO about $29.99/yr | Removes caps, analytics |
| Fitbod | Paid-first, algorithmic | $12.99 to $15.99/mo or $79.99 to $95.99/yr, no free tier | Everything after a few free workouts |
| Alpha Progression | Freemium, algorithmic | $12.99/mo or $79.99/yr | Progression engine, analytics |

## What stood out
A per-muscle volume map is a paid feature at Boostcamp, StrengthLog, and MuscleWiki. That is the reason this project exists: the thing we wanted was behind a subscription, or only appeared after weeks of logged workouts. What this project does that those do not do together:
1. The map at planning time, free, on the web, with no account.
2. Visible evidence: mappings and programming rules cite research, and the ones that do not are marked draft.
3. Progression ladders with equipment remapping, so one program fits a beginner at home and an experienced lifter in a full gym.

It follows that the builder and the map should never sit behind a paywall, whatever else happens. Putting them there would recreate the problem the project was built to get around.

## Options looked at
None of these is planned. They are listed roughly from least to most involved.

### Leave it free and do nothing
The default, and where the project is now. Hosting a static site costs little or nothing, so there is no pressure to change this.

### Ads on content pages, and equipment links
- Display ads on content pages only (exercise, muscle, progression pages), never inside the builder. Ad networks set minimum traffic thresholds that this project is nowhere near.
- Equipment affiliate links where they would help a reader: the bodyweight-and-bands and dumbbell paths lead naturally to "what bands or adjustable dumbbells to buy." They would need a clear disclosure.
- Illustrative math, not a forecast: 500K visits a month at 2 pages per visit is 1M pageviews; at $8 to $15 earned per thousand, that is roughly $8K to $15K a month before affiliate income. Strength Level's traffic shows the ceiling for a site like this; it says nothing about what this one would reach.

### A paid tier for extras
Comparable products charge between about $24 and $96 a year. A tier here would have to be additive, with none of it the core builder:
- Multi-week periodized blocks with automatic progression and deloads.
- Accounts with sync across devices (free stays local to the browser, which costs nothing to serve).
- Logging, plus a planned-versus-actual muscle map comparing what you programmed with what you did.
- Print-ready and PDF exports, calendar export.

This would mean accounts, a backend and payments, which is a different and much larger project than a static site.

### Tools for coaches or other sites
- A coach version: personal trainers build programs for clients, share them by link, and see each client's muscle map.
- An embeddable builder or muscle-map widget, or an exercise and mapping data API. MuscleWiki's paid API shows that some businesses pay for curated exercise data.

## Lines not to cross, whatever is decided
- No paywall on the builder, the map, or the exercise pages.
- No dark-pattern trials or hard-to-cancel subscriptions.
- No ads inside the builder.
- No medical, injury, or rehab claims in any paid feature or marketing.
- Do not sell user data.

## Build these hooks in v1 (no paywall yet)
These are in the code so that trying any option above later would be a small change and not a rewrite. Each is off or empty by default.
1. Fixed, empty ad slot containers in content page templates (not the builder), sized to standard units, hidden until a flag enables them.
2. Feature-flag layer (a simple config) so Pro features can be gated later without refactoring.
3. Privacy-friendly analytics events: program_created, template_loaded, exercise_swapped, gap_fixed, program_copied, program_shared, email_captured, outbound_link_clicked.
4. Optional email capture on "email me this program," storing nothing else.
5. An optional affiliate field on equipment data, rendered only when populated, with a disclosure line.
6. Program state in a single serializable object, so adding accounts and sync later is a storage change, not a rewrite.
7. Privacy policy and terms pages, plus a cookie approach that works once ads arrive.

## Sources
- Strength Level traffic: Semrush overview for strengthlevel.com
- MuscleWiki Premium and API pricing: musclewiki.com/gopremium, api.musclewiki.com/pricing
- Boostcamp, Hevy, Strong, Fitbod, Alpha Progression pricing: Boostcamp comparison pages (boostcamp.app/is-boostcamp-free, /vs/hevy, /vs/fitbod, /alternatives/fitbod); note these are a competitor's own pages, so verify against app store listings
- StrengthLog pricing and features: Apple App Store listings
