# Deploying

Updated 13 November 2026 to match the live setup.

The site is live at **https://exercise-program-builder.pages.dev**, served by
Cloudflare Pages from the private GitHub repo `ZackGibbs/exercise-program-builder`,
under Zack's personal Cloudflare account.

It is a static build. There is no server, no database, no API key and no
secret, and nothing in the app talks to a backend.

## How a change goes live

Push to `main`. Cloudflare builds and publishes it within a couple of minutes.
There is no other step.

That cuts both ways: anything unfinished that lands on `main` is public a couple
of minutes later. To try something without publishing it, push a branch
instead. Cloudflare builds every branch to its own preview address and leaves
the live site alone.

Before pushing to `main`:

```bash
npm run verify && npm run build
```

`verify` runs the typecheck and the full test suite. `build` writes `dist/`. A
red suite is not a deploy problem, and Cloudflare will publish a broken build
without complaint.

## The settings Cloudflare is using

Under **Workers & Pages**, project `exercise-program-builder`, **Settings**:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | blank |
| Environment variable | `NODE_VERSION` = `26` |

`NODE_VERSION` is the one that matters. Cloudflare's default Node is older than
this repo's toolchain, and without it the build fails.

## Setting it up again from scratch

Only needed if the project is ever deleted or moved to another account.

1. Log in at dash.cloudflare.com on the account that should own it.
2. **Workers & Pages**, then **Create application**.
3. On the "Make something new" screen, do not use the large **Connect GitHub**
   button: that creates a Worker, which wants a deploy command and a config file
   this project does not have. Use the small **Continue to Pages** link under
   the box, where it says "Need to use the legacy Pages workflow?".
4. Pick the GitHub account and the `exercise-program-builder` repo, then
   **Begin setup**.
5. Enter the settings from the table above, then **Save and Deploy**.

To push a build by hand instead, without Git:

```bash
npx wrangler pages deploy dist --project-name=exercise-program-builder --branch=main
```

## Checks after a deploy

The first five can be done from a terminal; the rest need a person.

1. All five pages return 200: `/`, `/how-it-works.html`, `/privacy.html`,
   `/terms.html`, `/attributions.html`.
2. The Deployments tab shows the commit you expect.
3. The builder opens on the three day week scoring 12 of 13.
4. The page requests nothing from any other host.
5. `npm run check:links` passes. It refetches every form guide and video the
   data links to, and it is the only check that notices when someone else's
   page has moved or gone.
6. **Copy shareable link**, opened in a private window, loads the same program.
7. It reads properly in dark mode.
8. It works on a phone: the day switcher, the chips, and the map.

## Worth knowing

**No redirects or headers file is needed.** Every page is a real `.html` file in
`dist`, and the app has no client-side router, so there is nothing to rewrite.

**The pages load nothing from anywhere else.** The two typefaces are served from
this repo, and `privacy.html` says so. Adding any third-party script, font or
embed makes that page untrue, so change the two together.

**A saved program beats a new default.** The builder keeps each visitor's
program in their own browser. If the starter weeks change, people who already
have a saved program keep seeing theirs. Moving the save slot, as was done once
before launch, resets everyone, so after launch that is a decision and not a
tidy-up.

**A custom domain** is added under the project's **Custom domains** tab.
Cloudflare handles the certificate. The domain itself is bought separately.

**Cloudflare's GitHub access covers more than this repo.** At setup it could
also see other repositories. It deploys only what a project points at, so this is
harmless, and it can be narrowed to selected repositories from the Cloudflare
Pages app page on GitHub.

**Analytics.** The app counts anonymous events in memory behind a feature flag
and sends them nowhere. Cloudflare Web Analytics is cookie-free and would fit
what `privacy.html` describes, but turning it on is a change to the privacy page
as well as a toggle, so decide it deliberately.
