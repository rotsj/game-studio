# Cairnfall

Aim, tilt and drop actual Matter bodies. Build stable stacks, offset columns, bridges over a gap, clear doorways or tilted structures. Stones must settle for two seconds and satisfy the actual geometric objective.

**Content:** 24 authored physics trials; five objective families; four physical stone shapes; finite supplies, varied platforms and wind.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/08-cairnfall
npm ci
npm run dev -- --port 4317
```

Open `http://localhost:4317`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4317
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See the [remaster verification](../../../docs/remaster/results/08-cairnfall.md) for checks, captures and device limits.

## Play and progress

A span must bridge two separated supports; a shelter must leave its doorway clear; an offset tower must stay on its specified side; a leaning structure must actually tilt while stable. Slabs, pillars, wedges and keystones have different collision shapes. Platform layout, shape sequence and wind combine across the twenty-four trials.

Drag horizontally to aim and vertically to tilt, then release. Aim/level/drop controls provide an alternative. The ghost matches the next body’s actual geometry, and colored guides show the physical objective.

v4 trials retain valid unlocks and medals from earlier saves, resetting incompatible active geometry. Separate audio preferences are retained. Body position, angle and velocities support restoration.

## Implementation

Matter.js supplies meaningful dynamic collision and angular motion. Canvas paints body vertices at capped high DPI. Persisted original dimensions and angular velocity support honest restoration.

Fixed 60 Hz physics with capped catch-up; bounded bodies. Simulation/RAF/audio stop while paused or hidden. Matter worlds are cleared when replaced. Streamed alpine wind, water and bowed-metal ambience accompanies local, material-specific stone Foley. Music and effects have independent switches; reduced motion defaults to the system preference. All game content, fonts and sounds load from the local scope.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-cairnfall**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-cairnfall --production-branch main
npm run deploy -- --project-name ten-worlds-cairnfall --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
