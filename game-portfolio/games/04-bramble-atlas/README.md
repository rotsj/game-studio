# Bramble Atlas

Press a living field journal through twelve woodland trails. Spend light on attacks, guard, travel, weakening, poison, thorns and healing; then braid Trail, Thorn and Seed cards into decisive Blooms.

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

`lint` uses TypeScript's strict unused-symbol checks; it is not ESLint. Service workers register only in production builds.

## Browser checks

```sh
npx playwright install chromium webkit
npm run test:e2e
```

Local Chromium tests use installed Google Chrome; CI uses Playwright Chromium. Set `CI=1` to use downloaded Chromium locally. Tests run portrait touch viewports and produce screenshots, a JSON report and timing measurements in `evidence/`. See [TEST-REPORT.md](TEST-REPORT.md) for actual evidence and limitations.

## Play and progress

Play three different card families in one turn to make a Bloom: +4 damage, +3 guard and +1 light. Repeating a family resets the weave, so sequence matters. The opening hand shows one of each family and uses a pulse plus a ghost hand to demonstrate the first action; it contains no text tutorial.

Press and hold a card to preview its result, release inside it to play, or slide off to cancel. The board shows enemy intent, guardian rule, dusk budget, health, guard, travel, light and weave state. Keyboard focus and activation work for the same controls. A trail lasts four turns at the opening, five normally and six against guardians. Loss offers an immediate retry with the same entry cards and a fresh 32 spirit; score and Bloom totals return to the encounter checkpoint.

The Root Tyrant requires guard before full strikes land; the Glass Stag wants weakening; the Thorn Choir ignores poison; and the Night Heron requires travel that turn. Keeper, Wayfarer and Herbalist remain distinct starter folios. A full volume contains all four guardians.

v5 profiles preserve valid prior records and settings while retiring incompatible active expeditions. Saves include local progress, settings and records; card identities, phases and encounter bounds are validated.

## Implementation

React expresses the hand, reward and route phases. A pure seeded rules module handles card effects and state transitions; no React state is authoritative outside that reducer flow.

DOM rendering changes only on action. The forest-ink, parchment and copper artwork is original local SVG geometry. Web Audio synthesizes local plucked card and Bloom cues after the first pointer interaction, with each successive card in a chain rising by one semitone. Music, effects and reduced motion have independent controls; there are no analytics, accounts or runtime CDNs.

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
