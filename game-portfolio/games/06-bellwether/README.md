# Bellwether

Rhythm and memory. Watch and hear a phrase, then return it on three bells. Timing determines resonant/in-time grades and combos. The phrase shifts bell pitch each round; six misses end a normal performance.

**Content:** 30 original phrases across six rhythm families; three transposed rounds each; practice and daily phrase. Holds require duration and chords require two concurrent pads. **Typical session:** 45–90 seconds per phrase (design estimate, not a measured player study).

## Run independently

Requires Node 22.18+ and npm. Build from a repository checkout so the vendored timing kernel and scoped service-worker template are available.

```sh
cd game-portfolio/games/06-bellwether
npm ci
npm run dev -- --port 4315
```

Open `http://localhost:4315`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4315
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See the [remaster report](../../../docs/remaster/results/06-bellwether.md) for measured results and device-specific limits.

## Play and progress

Play the three bottom pads by touch or mouse, or use A/S/D, 1/2/3 and focused Enter/Space. Contact during the count-in previews each bell. Read the strike line, note shapes and written grades with the sound off. A latency-offset slider supports personal calibration.

Three accuracy medals per phrase and best scores unlock the next movement. Practice slows tempo and removes failure. Daily wind generates a seeded phrase.

Current v4 profile migrates v3 records/preferences while resetting its incompatible active run. Pending hold/chord state is validated. Storage failures leave the current session playable and display a notice. Clearing browser/app storage removes local progress; there is no account or cloud save.

## Implementation

Canvas 2D renders the kinetic score from the calibrated simulation clock. Web Audio plays a locally rendered instrument bank and streams the active family’s room performance.

DPR capped at two. Delta clamping and paused RAF prevent suspended-tab time jumps. Audio requires a user gesture. Sine-bell triad with three distinct pitches; phrase playback is separate from the low-volume music layer. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence and PWA helper, not a shared runtime import. `public/` contains the instrument, fonts, license notices, manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-bellwether**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-bellwether --production-branch main
npm run deploy -- --project-name ten-worlds-bellwether --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
