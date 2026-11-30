# Foldgarden

Turn directional bridges, route through portal arches, collect runes before numbered gates, raise marked terraces, and coordinate linked hinges. A seed can climb one height step and must awaken every tree before reaching home.

**Content:** 48 gardens across six spatial chapters; three to five trees per garden, daily constellations and seeded chapter remixes.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/10-foldgarden
npm ci
npm run dev -- --port 4319
```

Open `http://localhost:4319`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4319
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Eight gardens introduce each chapter: plain routes, portal travel, ordered gates, adjustable heights, twin hinges, and the full combination. Worlds grow from 4×4 to 5×5 and change palette. Complete gardens for up to three seals, revisit for fewer moves, and generate new arrangements through remix.

Tap the 3D terrace or its numbered selector, then turn or raise it. Inspect four camera views. Portal IN/OUT, rune K, gate G, hinge letters and lift markers identify mechanics without relying only on color. A 2D plan is available if 3D initialization fails.

v3 profile; v1/v2 preferences and seals retained while incompatible active gardens retire with notice. Saved height adjustments and paired rotations are validated against regenerated terrain.

## Implementation

Babylon.js orthographic depth makes terrace heights meaningful. A separate seeded graph model validates routes and known-solution construction. Specific module imports avoid the full engine barrel.

Render on action after shaders are ready, then stop the engine loop. Capped hardware scaling and optional lower resolution; explicit scene and engine disposal. Quiet triangle stone tones with a longer restored-garden chord. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-foldgarden**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-foldgarden --production-branch main
npm run deploy -- --project-name ten-worlds-foldgarden --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
