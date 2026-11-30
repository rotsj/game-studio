# Kilnkeeper

Choose finite market contracts, manage clay, fuel, glaze and heat, and fire before the market closes. Smoke recipes save glaze; bright recipes earn more. Cracked or finished contracts cannot be repeated.

**Content:** 24 authored commissions in four craft families; four ten-day markets offer four finite contracts each; two mutually exclusive workshop specialties.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/02-kilnkeeper
npm ci
npm run dev -- --port 4311
```

Open `http://localhost:4311`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4311
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Earn at least 34 renown, deliver eight successful commissions and work in three families during a forty-day year. Choose a Goldwood flue for stronger stoking or a Clay press for richer clay gathering. New years change the seeded contract order; timing and resource decisions must account for expiring markets and weather.

Select an unsealed commission and tap work actions. Recipe, stock, target heat, cracking threshold, market deadline and specialty are visible. A practice wheel introduces the workshop.

v4 profile retains earlier preferences and aggregate records while retiring incompatible active economies.

## Implementation

Svelte binds a compact turn-based economy to native controls without an animation loop. A pure rules module owns transactions, weather, heat quality and seasonal resolution.

Event-driven rendering; CSS flame feedback respects reduced motion. Low triangular kiln pulses and higher fired-pot chimes. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-kilnkeeper**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-kilnkeeper --production-branch main
npm run deploy -- --project-name ten-worlds-kilnkeeper --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
