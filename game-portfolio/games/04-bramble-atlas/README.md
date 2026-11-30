# Bramble Atlas

Spend light on attacks, guard, travel, weakening, poison, thorns and healing. Build through card rewards and route choices. Ordinary encounters can be defeated or bypassed with travel; four mandatory guardians require distinct counters.

**Content:** 30 distinct cards, three asymmetric starter decks, twelve encounters per run, four biomes and four guardian rule sets.

## Run independently

Requires Node 22.18+ and npm. No parent package or other game is required.

```sh
cd game-portfolio/games/04-bramble-atlas
npm ci
npm run dev -- --port 4313
```

Open `http://localhost:4313`. For the installable/offline production build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview -- --port 4313
```

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Svelte additionally uses `svelte-check` for template/type validation. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

The Root Tyrant resists attacks until you build guard; the Glass Stag reflects attacks until weakened; the Thorn Choir is poison-immune; the Night Heron evades attacks until you travel during that turn. Every full run encounters all four. Keeper, Wayfarer and Herbalist start with different decks; all are available from the beginning. Seeded runs change draws, rewards and enemy order.

Tap an affordable card, inspect visible enemy intent and the guardian rule, end a turn, choose a reward and choose a route. The hand scrolls within its own area. Health, light, travel and encounter progress remain visible.

v4 profile preserves prior settings and records while resetting incompatible active expeditions. Saved card identities and phases are validated.

## Implementation

React expresses the hand, reward and route phases. A pure seeded rules module handles card effects and state transitions; no React state is authoritative outside that reducer flow.

DOM rendering changes only on action; illustrations and card transitions are small, local assets. Gentle sine woodland arpeggios, leaf taps and reward tones. Music and effects have independent switches; reduced motion defaults to the system preference. Assets and sound are local/original; there are no analytics, accounts or runtime CDNs.

`src/` contains the game-specific model and views. `src/platform.ts` is a locally owned persistence/audio/PWA helper, not a shared runtime import. `public/` contains the manifest, icons and hosting headers. `scripts/finalize.mjs` emits the content-hashed, integrity-checked service worker into `dist/sw.js` during build.

## Cloudflare Pages

The independent project is **ten-worlds-bramble-atlas**, production branch `main`, output directory `dist`. Create that Pages project once, then deploy a validated build:

```sh
npx wrangler pages project create ten-worlds-bramble-atlas --production-branch main
npm run deploy -- --project-name ten-worlds-bramble-atlas --branch main
```

Authenticate Wrangler locally or supply `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The repository workflow uses GitHub Secrets and validates only affected games. No Cloudflare dashboard Git integration is needed. No live deployment has been performed in this workspace.

For iPhone installation, open the deployed HTTPS URL in Safari and use Share → Add to Home Screen. Actual installed iPhone behavior remains a physical-device verification step.

Design: [GAME-DESIGN.md](GAME-DESIGN.md). Visuals: [ART-DIRECTION.md](ART-DIRECTION.md). Provenance: [ASSET-LICENSES.md](ASSET-LICENSES.md).
