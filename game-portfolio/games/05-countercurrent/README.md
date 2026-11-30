# Countercurrent

3D precision river racing. Steer a hydrofoil through gates and away from banks and rocks. Following the pale current seam builds speed. Slalom and fork heats require 70% of gates; fork heats also require 50% fast-lane commitments; rapids require 55% while preserving two hull bars.

**Content:** Eighteen courses across slalom, fork and rapids grammars, with 8–16 gates, moving hazards and deterministic daily variation. **Typical session:** 25–100 seconds per race (design estimate, not a measured player study).

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/05-countercurrent
npm ci
npm run dev -- --port 4314
```

Open `http://localhost:4314`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4314
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Drag in the rudder zone or hold port/starboard buttons. Pointer cancellation releases steering. No acceleration button is needed.

Unlock courses in order, earn medals for clean complete-gate runs and speed, record personal best times. Daily seed offsets gates without altering the course list.

Current v3 profile; incompatible earlier drafts reset. Race bounds, counters and course records are checked on load. Storage failures leave the current session playable and display a notice. Clearing browser/app storage removes local progress; there is no account or cloud save.

## Implementation

Three.js perspective makes approaching gates readable. Fixed-step independent rules drive velocity, seam acceleration, collisions and time; renderer state is disposable.

Capped DPR, optional lower resolution, reusable scene geometry and no postprocessing. RAF and audio stop while paused. Low sawtooth current drone and short hull/gate signals. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-countercurrent**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-countercurrent --production-branch main
npm run deploy -- --project-name ten-worlds-countercurrent --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
