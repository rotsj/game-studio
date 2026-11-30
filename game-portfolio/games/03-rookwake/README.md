# Rookwake

Rescue lanterns one at a time, activate numbered relays in order and reach a specified exit, or open a lock and carry heavy cargo at one square per move. Every action advances visible storm threats.

**Content:** 30 operations across three districts, six terrain templates and three distinct objective families; two playable loadouts.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/03-rookwake
npm ci
npm run dev -- --port 4312
```

Open `http://localhost:4312`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4312
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Cobalt Quay teaches targeted strikes; Signal Heights adds sweeping rows; Redwater Works adds pulsing floods. Thirty unique combinations of terrain, objectives, routes and exit placement are verified. Guard carries two shields with two-square movement; Scout trades a shield for three-square reach. Replay for fewer actions, better survival and three-star citations.

Tap a legal straight-line destination. Wait or spend a shield when a telegraphed strike blocks the route. Select a loadout before deployment.

v4 profile; v2/v3 settings, medals and unlocks retained while incompatible active operations reset.

## Implementation

Phaser owns interactive board rendering and scene lifecycle. A standalone deterministic module owns moves, threats, evacuation and scoring, enabling exhaustive search verification.

Small board with 30 Hz presentation. Paused/result scenes sleep after the first render; asynchronous Phaser destruction wakes only to complete cleanup. Low triangle storm chant and short rescue signals. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-rookwake**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-rookwake --production-branch main
npm run deploy -- --project-name ten-worlds-rookwake --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
