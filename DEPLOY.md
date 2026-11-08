# Deploying to Cloudflare Pages

Written 8 November 2026 against the repo as it stands. These are steps for you
to run: deploying publishes the site under your own Cloudflare account, so it
is yours to do, not mine.

The site is a static build. There is no server, no database, no API key and no
environment variable to set, and nothing in the app talks to a backend. That
makes this about as simple as a deploy gets.

## Before you start

```bash
npm run verify && npm run build
```

`verify` runs the typecheck and the full test suite. `build` runs the typecheck
again and writes `dist/`. If either fails, fix that first: a red suite is not a
deploy problem, and Cloudflare will happily publish a broken build.

Check `dist/` holds four pages: `index.html`, `how-it-works.html`,
`privacy.html`, `terms.html`.

## Option 1: connect the GitHub repo, which I would pick

This gives you a deploy on every push and a preview URL on every pull request,
and means you never have to remember a command.

1. Go to the Cloudflare dashboard, then **Workers & Pages**, then **Create**,
   then the **Pages** tab, then **Connect to Git**.
2. Authorise Cloudflare for GitHub and pick `ZackGibbs/exercise-program-builder`.
3. Set the build settings:
   - **Framework preset:** None. Vite presets sometimes assume a different
     output directory; setting it yourself is one less thing to be surprised by.
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** leave blank
4. Under **Environment variables**, set `NODE_VERSION` to `26`. Cloudflare's
   default Node is older than this repo's toolchain, and this is the one setting
   people most often get bitten by.
5. Save and deploy. The first build takes a couple of minutes.

After that, every push to `main` deploys, and every pull request gets its own
preview URL.

## Option 2: push the built folder by hand

Useful for a one-off, or to see it live before wiring up Git.

```bash
npx wrangler pages deploy dist --project-name=program-builder
```

The first run opens a browser to log in to Cloudflare and creates the project.
Later runs just upload. Add `--branch=main` to publish to production rather
than to a preview.

## Checks once it is live

Open the deployed URL and confirm:

1. The builder loads and shows a three day program.
2. **Copy shareable link**, then open that link in a private window. It should
   load that exact program, and the hash should disappear from the address bar.
3. `/how-it-works.html` loads, and the three source links open.
4. `/privacy.html` and `/terms.html` load, and every footer links back.
5. Switch your OS to dark mode and reload. Everything should stay readable.
6. Open it on a phone.

## Worth knowing

**No redirects or headers file is needed.** Every page is a real `.html` file in
`dist`, so Cloudflare serves it directly. The app has no client-side router, so
there is nothing to rewrite. If you ever add one, that changes.

**The two typefaces still come from Google Fonts.** They load before anyone is
asked anything, which `privacy.html` says plainly and which it also says we
intend to fix. Self-hosting the two Barlow files would remove the only
third-party request the site makes. It is the one change I would make before
sending the link anywhere.

**A custom domain** is added under the project's **Custom domains** tab.
Cloudflare handles the certificate.

**Analytics.** The app counts anonymous events in memory behind a feature flag
and sends them nowhere. Cloudflare Web Analytics is cookie-free and would fit
what `privacy.html` already describes, but it is a change to the privacy page
as well as a toggle, so decide it deliberately rather than by clicking it on.
